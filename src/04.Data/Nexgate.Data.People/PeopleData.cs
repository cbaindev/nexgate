using Nexgate.Common.BuildingBlocks.Audit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Nexgate.Common.BuildingBlocks.Persistence;
using Nexgate.Common.BuildingBlocks.Tenancy;
using Nexgate.Domain.People;

namespace Nexgate.Data.People;

/// <summary>
/// Schema <c>people</c> (design de add-people-registry, decisión 1): el padrón global <c>person</c> (sin RLS), el vínculo
/// <c>subject_link</c> (RLS estándar) y la auditoría <c>audit</c> (sin RLS, nunca expuesta). Solo el módulo People lo usa.
/// </summary>
public sealed class PeopleDbContext(DbContextOptions<PeopleDbContext> options, ICurrentOrganization currentOrganization)
    : NexgateDbContext(options, currentOrganization)
{
    public const string Schema = "people";

    public DbSet<Person> People => Set<Person>();

    public DbSet<SubjectLink> SubjectLinks => Set<SubjectLink>();

    public DbSet<PersonAudit> Audit => Set<PersonAudit>();

    protected override void ConfigureModel(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);

        modelBuilder.Entity<Person>(person =>
        {
            person.ToTable("person");
            // La ficha va cifrada: los nombres de los campos cambiados los anota PersonRegistry en el diario.
            person.IsNotAudited();
            person.HasKey(p => p.Id);
            person.Property(p => p.Id).HasColumnName("id").ValueGeneratedNever();
            person.Property(p => p.KeyHash).HasColumnName("key_hash").IsRequired();
            person.Property(p => p.DocumentType).HasColumnName("document_type").HasMaxLength(20).IsRequired();
            person.Property(p => p.IssuingCountry).HasColumnName("issuing_country").HasMaxLength(2).IsRequired();
            person.Property(p => p.Record).HasColumnName("record").IsRequired();
            person.Property(p => p.KeyVersion).HasColumnName("key_version");
            person.Property(p => p.CreatedAt).HasColumnName("created_at");
            person.Property(p => p.UpdatedAt).HasColumnName("updated_at");
            person.HasIndex(p => p.KeyHash).IsUnique().HasDatabaseName("ux_person_key_hash");
        });

        modelBuilder.Entity<SubjectLink>(link =>
        {
            link.ToTable("subject_link");
            link.HasKey(l => l.SubjectId);
            link.Property(l => l.SubjectId).HasColumnName("subject_id").ValueGeneratedNever();
            link.Property(l => l.PersonId).HasColumnName("person_id");
            link.IsTenantOwned();
            link.Property(l => l.SiteId).HasColumnName("site_id");
            link.Property(l => l.CreatedAt).HasColumnName("created_at");
            link.HasOne<Person>().WithMany().HasForeignKey(l => l.PersonId).OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("fk_subject_link_person");
            link.HasIndex(l => l.OrganizationId).HasDatabaseName("ix_subject_link_organization_id");
            // Una persona tiene a lo sumo un sujeto por sitio.
            link.HasIndex(l => new { l.SiteId, l.PersonId }).IsUnique().HasDatabaseName("ux_subject_link_site_person");
        });

        modelBuilder.Entity<PersonAudit>(audit =>
        {
            audit.ToTable("audit");
            audit.IsNotAudited();
            audit.HasKey(a => a.Id);
            audit.Property(a => a.Id).HasColumnName("id").ValueGeneratedNever();
            audit.Property(a => a.PersonId).HasColumnName("person_id");
            audit.Property(a => a.UserId).HasColumnName("user_id");
            audit.Property(a => a.OrganizationId).HasColumnName("organization_id");
            audit.Property(a => a.Operation).HasColumnName("operation").HasMaxLength(20).IsRequired();
            audit.Property(a => a.Fields).HasColumnName("fields").HasMaxLength(500);
            audit.Property(a => a.At).HasColumnName("at");
            audit.HasIndex(a => a.PersonId).HasDatabaseName("ix_audit_person_id");
        });
    }
}

/// <summary>Persistencia del padrón. El vínculo pasa por RLS; la persona y la auditoría no.</summary>
public interface IPeopleStore
{
    Task<Person?> FindByKeyHashAsync(byte[] keyHash, CancellationToken cancellationToken);

    Task<Person?> FindAsync(Guid personId, CancellationToken cancellationToken);

    Task<SubjectLink?> FindLinkAsync(Guid subjectId, CancellationToken cancellationToken);

    Task<bool> HasLinkInSiteAsync(Guid siteId, Guid personId, CancellationToken cancellationToken);

    /// <summary>Vínculos de la persona en la organización activa.</summary>
    Task<IReadOnlyList<SubjectLink>> LinksOfPersonAsync(Guid personId, CancellationToken cancellationToken);

    /// <summary>Todos los vínculos de la organización activa con su persona.</summary>
    Task<IReadOnlyList<(SubjectLink Link, Person Person)>> AllLinksWithPeopleAsync(CancellationToken cancellationToken);

    /// <summary>Vínculos de la organización activa con su persona.</summary>
    Task<IReadOnlyList<(SubjectLink Link, Person Person)>> LinksWithPeopleAsync(IReadOnlyCollection<Guid> subjectIds, CancellationToken cancellationToken);

    void Add(Person person);

    void Add(SubjectLink link);

    void Add(PersonAudit audit);

    void Remove(SubjectLink link);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}

internal sealed class PeopleStore(PeopleDbContext db) : IPeopleStore
{
    public Task<Person?> FindByKeyHashAsync(byte[] keyHash, CancellationToken cancellationToken) =>
        db.People.SingleOrDefaultAsync(p => p.KeyHash == keyHash, cancellationToken);

    public Task<Person?> FindAsync(Guid personId, CancellationToken cancellationToken) =>
        db.People.SingleOrDefaultAsync(p => p.Id == personId, cancellationToken);

    public Task<SubjectLink?> FindLinkAsync(Guid subjectId, CancellationToken cancellationToken) =>
        db.SubjectLinks.SingleOrDefaultAsync(l => l.SubjectId == subjectId, cancellationToken);

    public Task<bool> HasLinkInSiteAsync(Guid siteId, Guid personId, CancellationToken cancellationToken) =>
        db.SubjectLinks.AnyAsync(l => l.SiteId == siteId && l.PersonId == personId, cancellationToken);

    public async Task<IReadOnlyList<SubjectLink>> LinksOfPersonAsync(Guid personId, CancellationToken cancellationToken) =>
        await db.SubjectLinks.AsNoTracking().Where(l => l.PersonId == personId).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<(SubjectLink Link, Person Person)>> AllLinksWithPeopleAsync(CancellationToken cancellationToken)
    {
        var rows = await (from link in db.SubjectLinks.AsNoTracking()
                          join person in db.People.AsNoTracking() on link.PersonId equals person.Id
                          select new { link, person }).ToListAsync(cancellationToken);
        return rows.Select(r => (r.link, r.person)).ToList();
    }

    public async Task<IReadOnlyList<(SubjectLink Link, Person Person)>> LinksWithPeopleAsync(
        IReadOnlyCollection<Guid> subjectIds, CancellationToken cancellationToken)
    {
        if (subjectIds.Count == 0)
        {
            return [];
        }

        var rows = await (from link in db.SubjectLinks.AsNoTracking()
                          join person in db.People.AsNoTracking() on link.PersonId equals person.Id
                          where subjectIds.Contains(link.SubjectId)
                          select new { link, person }).ToListAsync(cancellationToken);
        return rows.Select(r => (r.link, r.person)).ToList();
    }

    public void Add(Person person) => db.People.Add(person);

    public void Add(SubjectLink link) => db.SubjectLinks.Add(link);

    public void Add(PersonAudit audit) => db.Audit.Add(audit);

    public void Remove(SubjectLink link) => db.SubjectLinks.Remove(link);

    public Task SaveChangesAsync(CancellationToken cancellationToken) => db.SaveChangesAsync(cancellationToken);
}

public static class PeopleDataServiceCollectionExtensions
{
    /// <summary>Persistencia de People (schema <c>people</c>). La registra <c>AddPeopleService</c>.</summary>
    public static IServiceCollection AddPeopleData(this IServiceCollection services)
    {
        services.AddModuleDbContext<PeopleDbContext>(PeopleDbContext.Schema);
        services.AddScoped<IPeopleStore, PeopleStore>();
        return services;
    }
}
