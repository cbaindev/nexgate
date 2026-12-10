using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Nexgate.Service.Audit;
using Nexgate.Service.Audit.Contracts;
using static Nexgate.Test.Api.SpacesApiTests;

namespace Nexgate.Test.Api;

/// <summary>Escenarios de <c>audit-log</c> y <c>system-log</c> que dependen de otros módulos (D-53).</summary>
public class AuditScenarioTests
{
    private static async Task<List<JsonElement>> OperationsAsync(HttpClient client, string query) =>
        [.. (await Json(await client.GetAsync($"/api/v1/audit/operations{query}"))).GetProperty("items").EnumerateArray()];

    private static IEnumerable<JsonElement> Fields(JsonElement entry) =>
        entry.GetProperty("changes").EnumerateArray().SelectMany(c => c.GetProperty("fields").EnumerateArray());

    private static async Task<Guid> IdOf(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await Json(response)).GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task A_rejected_deletion_is_recorded_as_a_conflict_and_the_space_is_kept()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var tower = await SpaceAsync(admin, site, await RootAsync(admin, site), "building", "Torre");
        await SpaceAsync(admin, site, tower, "floor", "Piso 1");

        Assert.Equal(HttpStatusCode.Conflict, (await admin.DeleteAsync($"/api/v1/spaces/{tower}")).StatusCode);

        var entry = Assert.Single(await OperationsAsync(admin, "?action=delete&entityType=space"));
        Assert.Equal(409, entry.GetProperty("result").GetInt32());
        Assert.Equal(tower.ToString(), entry.GetProperty("entityId").GetString());
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/spaces/{tower}")).StatusCode);
    }

    [Fact]
    public async Task Changing_a_schedule_records_the_end_before_and_after()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        object Body(string to) => new
        {
            name = "Oficina",
            windows = new[] { new { days = new[] { "monday" }, from = "08:00", to } }
        };
        var schedule = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/schedules", Body("17:00")));

        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/v1/schedules/{schedule}", Body("18:00"))).StatusCode);

        var entry = Assert.Single(await OperationsAsync(admin, "?action=update&entityType=schedule"));
        var windows = Assert.Single(Fields(entry), f => f.GetProperty("name").GetString() == "windows");
        Assert.Equal("monday 08:00-17:00", windows.GetProperty("before").GetString());
        Assert.Equal("monday 08:00-18:00", windows.GetProperty("after").GetString());
    }

    [Fact]
    public async Task A_new_credential_records_its_type_and_never_its_value()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var subject = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/subjects", PersonData.Subject("Visita")));

        await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/credentials", new { subjectId = subject, type = "card", value = "00C0FFEE" }));

        var entry = Assert.Single(await OperationsAsync(admin, "?action=create&entityType=credential"));
        var fields = Fields(entry).ToList();
        Assert.Contains(fields, f => f.GetProperty("name").GetString() == "type" && f.GetProperty("after").GetString() == "card");
        var hash = Assert.Single(fields, f => f.GetProperty("name").GetString() == "valueHash");
        Assert.True(hash.GetProperty("personal").GetBoolean());
        Assert.Equal(JsonValueKind.Null, hash.GetProperty("after").ValueKind);
        Assert.DoesNotContain("00C0FFEE", entry.GetRawText(), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Correcting_a_person_records_only_the_names_of_the_fields()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var dni = PersonData.NewDni();
        var subject = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/subjects", PersonData.Subject("Ana", dni)));

        var corrected = await admin.PutAsJsonAsync($"/api/v1/subjects/{subject}/person", PersonData.Record(dni, phone: "+54 9 351 600-0000"));
        Assert.Equal(HttpStatusCode.OK, corrected.StatusCode);

        var entry = Assert.Single(await OperationsAsync(admin, "?action=save&entityType=subject_person"));
        var fields = Fields(entry).ToList();
        var phone = Assert.Single(fields, f => f.GetProperty("name").GetString() == "phone");
        Assert.True(phone.GetProperty("personal").GetBoolean());
        Assert.All(fields, f => Assert.Equal(JsonValueKind.Null, f.GetProperty("after").ValueKind));
        var text = entry.GetRawText();
        Assert.DoesNotContain("600-0000", text);
        Assert.DoesNotContain("555-0101", text);
        Assert.DoesNotContain(dni, text);
    }

    [Fact]
    public async Task Switching_the_active_organization_is_recorded()
    {
        using var factory = new NexgateFactory();
        var (user, a, b) = await AuthenticationTests.UserInTwoOrganizationsAsync(factory);
        var tokens = await factory.SignInAsync(user.Email, organizationId: a);
        using var anonymous = factory.CreateClient();

        var switched = await anonymous.PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken = tokens.RefreshToken, organizationId = b });
        Assert.Equal(HttpStatusCode.OK, switched.StatusCode);

        using var adminB = factory.CreateClientFor(b);
        var entry = Assert.Single(await OperationsAsync(adminB, $"?userId={user.UserId}&action=switch_organization"));
        Assert.Equal("session", entry.GetProperty("entityType").GetString());
    }

    [Fact]
    public async Task An_unexpected_error_of_a_member_is_logged_with_its_organization()
    {
        using var factory = new NexgateFactory
        {
            ExtraServices = s => s.Replace(ServiceDescriptor.Scoped<IAuditRetentionService, FailingRetention>())
        };
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);

        var response = await admin.GetAsync("/api/v1/audit/retention");
        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        var correlation = Assert.Single(response.Headers.GetValues("X-Correlation-Id"));
        await factory.Services.GetRequiredService<SystemLogWriter>().FlushAsync(CancellationToken.None);

        using var operatorClient = await factory.CreateOperatorClientAsync();
        var page = await Json(await operatorClient.GetAsync($"/api/v1/platform/system-log?correlationId={correlation}"));
        var entry = Assert.Single(page.GetProperty("items").EnumerateArray(),
            e => e.GetProperty("category").GetString()!.Contains("GlobalExceptionHandler"));
        Assert.Equal(organization, entry.GetProperty("organizationId").GetGuid());
    }

    [Fact]
    public async Task Information_messages_are_not_stored()
    {
        using var factory = new NexgateFactory();
        var marker = $"informativo-{Guid.NewGuid():N}";
        factory.Services.GetRequiredService<ILoggerFactory>().CreateLogger("Prueba").LogInformation("{Marker}", marker);
        factory.Services.GetRequiredService<ILoggerFactory>().CreateLogger("Prueba").LogWarning("{Marker}", marker + "-w");
        await factory.Services.GetRequiredService<SystemLogWriter>().FlushAsync(CancellationToken.None);

        using var operatorClient = await factory.CreateOperatorClientAsync();
        var messages = (await Json(await operatorClient.GetAsync("/api/v1/platform/system-log?limit=200"))).GetProperty("items")
            .EnumerateArray().Select(e => e.GetProperty("message").GetString()).ToList();
        Assert.Contains(marker + "-w", messages);
        Assert.DoesNotContain(marker, messages);
    }

    private sealed class FailingRetention : IAuditRetentionService
    {
        public Task<AuditRetentionDto> GetAsync(CancellationToken cancellationToken) =>
            throw new InvalidOperationException("Falla de prueba");

        public Task<AuditRetentionResult> SetAsync(int operationDays, CancellationToken cancellationToken) =>
            throw new InvalidOperationException("Falla de prueba");
    }
}
