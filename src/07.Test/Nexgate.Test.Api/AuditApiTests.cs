using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Nexgate.Service.Audit;
using Nexgate.Service.Audit.Contracts;
using Npgsql;
using static Nexgate.Test.Api.SpacesApiTests;

namespace Nexgate.Test.Api;

/// <summary>Escenarios de las capacidades <c>audit-log</c> y <c>system-log</c> (D-53).</summary>
public class AuditApiTests
{
    private static async Task<List<JsonElement>> OperationsAsync(HttpClient client, string query = "")
    {
        var response = await client.GetAsync($"/api/v1/audit/operations{query}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return [.. (await Json(response)).GetProperty("items").EnumerateArray()];
    }

    private static JsonElement Field(JsonElement entry, string name) =>
        entry.GetProperty("changes").EnumerateArray().SelectMany(c => c.GetProperty("fields").EnumerateArray())
            .Single(f => f.GetProperty("name").GetString() == name);

    // --- Entradas de operaciones ---

    [Fact]
    public async Task Renaming_a_space_records_who_what_and_the_values_before_and_after()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var space = await SpaceAsync(admin, site, await RootAsync(admin, site), "floor", "Piso 1");

        using var request = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/spaces/{space}")
        {
            Content = JsonContent.Create(new { name = "Primer piso", type = "floor", isCommon = false })
        };
        request.Headers.Add("X-Correlation-Id", "renombrar-piso-1");
        var renamed = await admin.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, renamed.StatusCode);

        var entry = Assert.Single(await OperationsAsync(admin, $"?entityType=space&action=update"));
        Assert.Equal(factory.Administrator(organization).UserId, entry.GetProperty("userId").GetGuid());
        Assert.Equal(space.ToString(), entry.GetProperty("entityId").GetString());
        Assert.Equal(site, entry.GetProperty("siteId").GetGuid());
        Assert.Equal("Primer piso", entry.GetProperty("entityName").GetString());
        Assert.Equal(200, entry.GetProperty("result").GetInt32());
        Assert.Equal("renombrar-piso-1", entry.GetProperty("correlationId").GetString());
        var name = Field(entry, "name");
        Assert.Equal("Piso 1", name.GetProperty("before").GetString());
        Assert.Equal("Primer piso", name.GetProperty("after").GetString());
        Assert.False(name.GetProperty("personal").GetBoolean());
    }

    [Fact]
    public async Task A_rejected_operation_is_recorded_with_its_result_and_no_changes()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);

        var rejected = await PostSpaceAsync(admin, site, new { name = "", type = "floor" });
        Assert.Equal(HttpStatusCode.BadRequest, rejected.StatusCode);

        var entry = Assert.Single(await OperationsAsync(admin, "?action=create&entityType=space"),
            e => e.GetProperty("result").GetInt32() == 400);
        Assert.Equal(site, entry.GetProperty("siteId").GetGuid());
        Assert.Empty(entry.GetProperty("changes").EnumerateArray());
    }

    [Fact]
    public async Task Reads_are_not_recorded()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        await admin.GetAsync($"/api/v1/sites/{site}/spaces");

        var entries = await OperationsAsync(admin);
        Assert.DoesNotContain(entries, e => e.GetProperty("action").GetString() is "list" or "get");
        Assert.Contains(entries, e => e.GetProperty("entityType").GetString() == "site" && e.GetProperty("action").GetString() == "create");
    }

    [Fact]
    public async Task Session_operations_are_recorded_without_the_email()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        var member = await factory.CreateUserAsync(organization, "resident");

        var failed = await factory.PostSignInAsync(member.Email, "otra-contraseña-mala");
        Assert.Equal(HttpStatusCode.Unauthorized, failed.StatusCode);
        var tokens = await factory.SignInAsync(member.Email, organizationId: organization);
        using var anonymous = factory.CreateClient();
        Assert.Equal(HttpStatusCode.NoContent,
            (await anonymous.PostAsJsonAsync("/api/v1/auth/logout", new { refreshToken = tokens.RefreshToken })).StatusCode);

        using var admin = factory.CreateClientFor(organization);
        var entries = await OperationsAsync(admin, $"?userId={member.UserId}&entityType=session");
        var actions = entries.Select(e => e.GetProperty("action").GetString()).ToList();
        Assert.Contains("sign_in_failed", actions);
        Assert.Contains("sign_in", actions);
        Assert.Contains("sign_out", actions);
        Assert.Equal(401, entries.Single(e => e.GetProperty("action").GetString() == "sign_in_failed").GetProperty("result").GetInt32());
        Assert.All(entries, e => Assert.DoesNotContain(member.Email, e.GetRawText(), StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Personal_fields_are_recorded_by_name_only()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var email = NexgateFactory.NewEmail("invitada");

        await factory.InviteAsync(organization, email, "resident");

        var entry = Assert.Single(await OperationsAsync(admin, "?entityType=invitation"));
        var field = Field(entry, "normalizedEmail");
        Assert.True(field.GetProperty("personal").GetBoolean());
        Assert.Equal(JsonValueKind.Null, field.GetProperty("before").ValueKind);
        Assert.Equal(JsonValueKind.Null, field.GetProperty("after").ValueKind);
        Assert.DoesNotContain(email, entry.GetRawText(), StringComparison.OrdinalIgnoreCase);
        Assert.Contains(entry.GetProperty("changes")[0].GetProperty("fields").EnumerateArray(),
            f => f.GetProperty("name").GetString() == "role" && f.GetProperty("after").GetString() == "resident");
    }

    // --- Lectura ---

    [Fact]
    public async Task Without_audit_read_a_member_only_sees_their_own_operations()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        await SiteAsync(admin);
        var member = await factory.CreateUserAsync(organization, "resident");
        using var memberClient = factory.CreateClientWithToken(member.Tokens.AccessToken);

        var response = await memberClient.GetAsync($"/api/v1/audit/operations?userId={factory.Administrator(organization).UserId}");
        var page = await Json(response);
        Assert.True(page.GetProperty("ownOnly").GetBoolean());
        Assert.All(page.GetProperty("items").EnumerateArray(), e => Assert.Equal(member.UserId, e.GetProperty("userId").GetGuid()));
        Assert.Contains(page.GetProperty("items").EnumerateArray(), e => e.GetProperty("action").GetString() == "sign_in");

        var all = await Json(await admin.GetAsync("/api/v1/audit/operations"));
        Assert.False(all.GetProperty("ownOnly").GetBoolean());
        Assert.Contains(all.GetProperty("items").EnumerateArray(), e => e.GetProperty("userId").GetGuid() == member.UserId);
    }

    [Fact]
    public async Task Operations_are_paged_from_the_most_recent()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        for (var i = 0; i < 3; i++)
        {
            await SiteAsync(admin, $"Edificio {i}");
        }

        var first = await Json(await admin.GetAsync("/api/v1/audit/operations?entityType=site&limit=2"));
        var cursor = first.GetProperty("nextCursor").GetString();
        Assert.NotNull(cursor);
        var second = await Json(await admin.GetAsync($"/api/v1/audit/operations?entityType=site&limit=2&cursor={cursor}"));

        var names = first.GetProperty("items").EnumerateArray().Concat(second.GetProperty("items").EnumerateArray())
            .Select(e => e.GetProperty("entityName").GetString()).ToList();
        Assert.Equal(["Edificio 2", "Edificio 1", "Edificio 0"], names);
        Assert.Equal(JsonValueKind.Null, second.GetProperty("nextCursor").ValueKind);
    }

    [Fact]
    public async Task Dates_with_any_offset_filter_the_period()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        await SiteAsync(admin, "Con zona");
        var from = Uri.EscapeDataString(DateTimeOffset.UtcNow.AddHours(-1).ToOffset(TimeSpan.FromHours(-3)).ToString("O"));

        Assert.Contains(await OperationsAsync(admin, $"?from={from}"), e => e.GetProperty("entityName").GetString() == "Con zona");
        using var operatorClient = await factory.CreateOperatorClientAsync();
        Assert.Equal(HttpStatusCode.OK, (await operatorClient.GetAsync($"/api/v1/platform/system-log?from={from}")).StatusCode);
    }

    [Fact]
    public async Task Organizations_do_not_see_each_others_operations()
    {
        using var factory = new NexgateFactory();
        var a = await factory.CreateOrganizationAsync("A");
        var b = await factory.CreateOrganizationAsync("B");
        using var adminA = factory.CreateClientFor(a);
        using var adminB = factory.CreateClientFor(b);
        await SiteAsync(adminA, "Solo de A");

        Assert.DoesNotContain(await OperationsAsync(adminB), e => e.GetProperty("entityName").GetString() == "Solo de A");
    }

    // --- Inmutabilidad y retención ---

    [Fact]
    public async Task The_application_role_cannot_change_or_delete_entries()
    {
        var db = await TestDatabase.GetAsync();
        using var factory = new NexgateFactory(db);
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        await SiteAsync(admin);

        await using var connection = await db.OpenAsAppAsync(organization);
        foreach (var sql in new[]
                 {
                     "UPDATE audit.operation_entry SET action = 'x'", "DELETE FROM audit.operation_entry",
                     "UPDATE audit.system_entry SET message = 'x'", "DELETE FROM audit.system_entry"
                 })
        {
            await using var command = new NpgsqlCommand(sql, connection);
            var error = await Assert.ThrowsAsync<PostgresException>(() => command.ExecuteNonQueryAsync());
            Assert.Equal(PostgresErrorCodes.InsufficientPrivilege, error.SqlState);
        }
    }

    [Fact]
    public async Task Retention_is_365_days_by_default_and_accepts_30_to_3650()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);

        Assert.Equal(365, (await Json(await admin.GetAsync("/api/v1/audit/retention"))).GetProperty("operationDays").GetInt32());
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync("/api/v1/audit/retention", new { operationDays = 29 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync("/api/v1/audit/retention", new { operationDays = 3651 })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync("/api/v1/audit/retention", new { operationDays = 90 })).StatusCode);
        Assert.Equal(90, (await Json(await admin.GetAsync("/api/v1/audit/retention"))).GetProperty("operationDays").GetInt32());

        var member = await factory.CreateUserAsync(organization, "resident");
        using var memberClient = factory.CreateClientWithToken(member.Tokens.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await memberClient.GetAsync("/api/v1/audit/retention")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await memberClient.PutAsJsonAsync("/api/v1/audit/retention", new { operationDays = 60 })).StatusCode);
    }

    [Fact]
    public async Task The_purge_removes_only_what_is_past_each_organizations_retention()
    {
        var db = await TestDatabase.GetAsync();
        using var factory = new NexgateFactory(db);
        var shortLived = await factory.CreateOrganizationAsync("Corta");
        var regular = await factory.CreateOrganizationAsync("Normal");
        using var shortAdmin = factory.CreateClientFor(shortLived);
        await shortAdmin.PutAsJsonAsync("/api/v1/audit/retention", new { operationDays = 30 });

        var old = DateTimeOffset.UtcNow.AddDays(-60);
        foreach (var organization in new[] { shortLived, regular })
        {
            await db.ExecuteAsOwnerAsync("""
                INSERT INTO audit.operation_entry (id, organization_id, at, entity_type, action, result, changes)
                VALUES (gen_random_uuid(), @org, @at, 'site', 'purge_probe', 200, '[]')
                """, ["audit.operation_entry"], ("org", organization), ("at", old));
        }

        await db.ExecuteAsOwnerAsync("""
            INSERT INTO audit.system_entry (id, at, level, process, category, message)
            VALUES (gen_random_uuid(), @at, 'warning', 'api', 'Prueba', 'purge_probe')
            """, ["audit.system_entry"], ("at", DateTimeOffset.UtcNow.AddDays(-31)));

        await using (var scope = factory.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<IAuditPurge>().PurgeAsync(CancellationToken.None);
        }

        Assert.Empty(await OperationsAsync(shortAdmin, "?action=purge_probe"));
        Assert.Single(await OperationsAsync(factory.CreateClientFor(regular), "?action=purge_probe"));
        using var operatorClient = await factory.CreateOperatorClientAsync();
        var system = await Json(await operatorClient.GetAsync("/api/v1/platform/system-log?limit=200"));
        Assert.DoesNotContain(system.GetProperty("items").EnumerateArray(), e => e.GetProperty("message").GetString() == "purge_probe");
    }

    // --- Log de sistema ---

    [Fact]
    public async Task An_unhandled_error_reaches_the_system_log_with_its_reference_code()
    {
        using var factory = new NexgateFactory();
        using var client = factory.CreateClient();
        var correlation = $"falla-{Guid.NewGuid():N}";
        using var request = new HttpRequestMessage(HttpMethod.Get, TestEndpoints.Fail);
        request.Headers.Add("X-Correlation-Id", correlation);
        Assert.Equal(HttpStatusCode.InternalServerError, (await client.SendAsync(request)).StatusCode);

        await factory.Services.GetRequiredService<SystemLogWriter>().FlushAsync(CancellationToken.None);

        using var operatorClient = await factory.CreateOperatorClientAsync();
        var page = await Json(await operatorClient.GetAsync($"/api/v1/platform/system-log?correlationId={correlation}"));
        var entry = Assert.Single(page.GetProperty("items").EnumerateArray(),
            e => e.GetProperty("category").GetString()!.Contains("GlobalExceptionHandler"));
        Assert.Equal("error", entry.GetProperty("level").GetString());
        Assert.Equal("api", entry.GetProperty("process").GetString());
        Assert.Contains("InvalidOperationException", entry.GetProperty("exception").GetString());
    }

    [Fact]
    public async Task Only_platform_operators_read_the_system_log()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());

        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync("/api/v1/platform/system-log")).StatusCode);

        var db = await TestDatabase.GetAsync();
        await using var connection = await db.OpenAsAppAsync();
        await using var command = new NpgsqlCommand("SELECT count(*) FROM audit.system_entry", connection);
        Assert.Equal(0L, (long)(await command.ExecuteScalarAsync())!);
    }

    [Fact]
    public void Retention_limits_match_the_specification()
    {
        Assert.Equal(30, AuditRetentionLimits.MinDays);
        Assert.Equal(3650, AuditRetentionLimits.MaxDays);
        Assert.Equal(365, AuditRetentionLimits.DefaultOperationDays);
        Assert.Equal(30, AuditRetentionLimits.DefaultSystemDays);
    }
}
