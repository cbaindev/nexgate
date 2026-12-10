using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Nexgate.Common.BuildingBlocks.Audit;
using Nexgate.Common.BuildingBlocks.Security;
using Npgsql;

namespace Nexgate.Common.BuildingBlocks.Persistence;

/// <summary>
/// Una transacción para los contextos de todos los módulos (design de cascade-space-deletion, decisión 2): mientras dura,
/// cada <c>DbContext</c> de negocio del alcance usa la misma conexión y la misma transacción, así lo que escriben los
/// módulos se confirma o se revierte junto. Exige que todos los módulos estén en la misma base.
/// </summary>
public interface ISharedTransaction
{
    /// <summary>
    /// Corre <paramref name="work"/> en la transacción: la confirma si termina y la revierte (con lo anotado en el diario de
    /// cambios) si lanza una excepción, que se propaga.
    /// </summary>
    Task<T> RunAsync<T>(Func<Task<T>> work, CancellationToken cancellationToken);
}

/// <summary>Un contexto de módulo que participa de <see cref="ISharedTransaction"/>.</summary>
public sealed class SharedTransactionMember(DbContext context)
{
    public DbContext Context { get; } = context;
}

internal sealed class SharedTransaction(
    IServiceProvider services,
    IConfiguration configuration,
    RequestContext request,
    IChangeJournal journal) : ISharedTransaction
{
    public async Task<T> RunAsync<T>(Func<Task<T>> work, CancellationToken cancellationToken)
    {
        var connectionString = configuration.GetConnectionString(PersistenceExtensions.AppConnectionName)
            ?? throw new InvalidOperationException($"Falta la cadena de conexión '{PersistenceExtensions.AppConnectionName}'.");
        var members = services.GetServices<SharedTransactionMember>().Select(m => m.Context).Distinct().ToList();

        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);
        // La conexión la abre esta clase, no EF: la organización y el usuario se fijan acá, como SessionContextInterceptor.
        await using (var session = new NpgsqlCommand(SessionContextInterceptor.Sql, connection))
        {
            session.Parameters.AddWithValue("organization", request.OrganizationId?.ToString() ?? string.Empty);
            session.Parameters.AddWithValue("user", request.UserId?.ToString() ?? string.Empty);
            await session.ExecuteNonQueryAsync(cancellationToken);
        }

        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        foreach (var context in members)
        {
            context.Database.SetDbConnection(connection);
            await context.Database.UseTransactionAsync(transaction, cancellationToken);
        }

        try
        {
            var result = await work();
            await transaction.CommitAsync(cancellationToken);
            return result;
        }
        catch
        {
            await transaction.RollbackAsync(CancellationToken.None);
            journal.Clear();
            foreach (var context in members)
            {
                context.ChangeTracker.Clear();
            }

            throw;
        }
        finally
        {
            // Cada contexto vuelve a una conexión propia (cerrada): la próxima vez que la abra, EF fija la sesión de nuevo.
            foreach (var context in members)
            {
                await context.Database.UseTransactionAsync(null, CancellationToken.None);
                context.Database.SetDbConnection(new NpgsqlConnection(connectionString), contextOwnsConnection: true);
            }
        }
    }
}
