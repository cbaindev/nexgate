using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using static Nexgate.Test.Api.SpacesApiTests;

namespace Nexgate.Test.Api;

/// <summary>
/// Métodos de ingreso (add-entry-methods, D-40): el documento automático de cada persona, su suspensión, la política v2 y
/// el documento tipeado que pide el PIN.
/// </summary>
public class EntryMethodsTests
{
    private sealed record Setup(Guid Site, Guid Gate, Guid Subject, string Dni);

    /// <summary>Propiedad con un portón y una persona con permiso en él (sin horario).</summary>
    private static async Task<Setup> SetupAsync(HttpClient admin)
    {
        var site = await SiteAsync(admin);
        var gate = await AccessPointApiTests.PointAsync(admin, site, "Portón", await RootAsync(admin, site), "gate");
        var dni = PersonData.NewDni();
        var subject = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/subjects", PersonData.Subject("Ana", dni)));
        await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/grants",
            new { subjectId = subject, targetType = "access_point", targetId = gate, effect = "allow" }));
        return new Setup(site, gate, subject, dni);
    }

    private static async Task<Guid> IdOf(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await Json(response)).GetProperty("id").GetGuid();
    }

    private static async Task<List<JsonElement>> CredentialsOf(HttpClient admin, Setup s) =>
        (await Json(await admin.GetAsync($"/api/v1/sites/{s.Site}/credentials?subjectId={s.Subject}"))).EnumerateArray().ToList();

    private static async Task<JsonElement> DocumentOf(HttpClient admin, Setup s) =>
        Assert.Single(await CredentialsOf(admin, s), c => c.GetProperty("type").GetString() == "document");

    private static async Task<(string Decision, string Reason)> SimulateAsync(HttpClient admin, Guid gate, object body)
    {
        var response = await admin.PostAsJsonAsync($"/api/v1/access-points/{gate}/simulations", body);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await Json(response);
        return (json.GetProperty("decision").GetString()!, json.GetProperty("reason").GetString()!);
    }

    [Fact]
    public async Task Registering_a_person_creates_the_automatic_document_method_without_its_value()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var s = await SetupAsync(admin);

        var document = await DocumentOf(admin, s);
        var listed = await admin.GetStringAsync($"/api/v1/sites/{s.Site}/credentials?subjectId={s.Subject}");

        Assert.Equal(("registry", false), (document.GetProperty("origin").GetString(), document.GetProperty("suspended").GetBoolean()));
        Assert.DoesNotContain(s.Dni, listed);
        Assert.DoesNotContain(factory.Logs.Entries, e => e.AllText.Contains(s.Dni));
    }

    [Fact]
    public async Task A_scanned_document_opens_alone_and_a_typed_one_needs_the_pin_of_its_person()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var s = await SetupAsync(admin);
        await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{s.Site}/credentials", new { subjectId = s.Subject, type = "pin", value = "4321" }));
        var other = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{s.Site}/subjects", PersonData.Subject("Otro")));
        await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{s.Site}/credentials", new { subjectId = other, type = "pin", value = "9999" }));
        var formatted = $"{s.Dni[..2]}.{s.Dni[2..5]}.{s.Dni[5..]}";

        Assert.Equal(("allow", "allowed"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = formatted, presentation = "scanned", documentType = "dni", issuingCountry = "AR" }));
        Assert.Equal(("allow", "allowed"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = s.Dni, presentation = "typed", pin = "4321" }));
        Assert.Equal(("deny", "pin_required"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = s.Dni, presentation = "typed" }));
        Assert.Equal(("deny", "pin_required"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = s.Dni, presentation = "typed", pin = "9999" }));
        Assert.Equal(("deny", "credential_invalid"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = "11111111", presentation = "scanned" }));
        Assert.DoesNotContain(factory.Logs.Entries, e => e.AllText.Contains(s.Dni) || e.AllText.Contains("4321"));
    }

    [Fact]
    public async Task A_typed_document_of_a_person_without_pin_is_denied()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var s = await SetupAsync(admin);

        Assert.Equal(("deny", "pin_required"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = s.Dni, presentation = "typed", pin = "4321" }));
    }

    [Fact]
    public async Task The_policy_is_v2_and_the_document_lists_only_the_pin_of_its_subject()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var s = await SetupAsync(admin);
        await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{s.Site}/credentials", new { subjectId = s.Subject, type = "pin", value = "4321" }));
        var other = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{s.Site}/subjects", PersonData.Subject("Otro")));
        await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{s.Site}/credentials", new { subjectId = other, type = "pin", value = "9999" }));

        var policy = await Json(await admin.GetAsync($"/api/v1/access-points/{s.Gate}/policy"));
        var credentials = policy.GetProperty("credentials").EnumerateArray().ToList();

        Assert.Equal(2, policy.GetProperty("format").GetInt32());
        // Dos documentos (uno por persona) y dos PIN.
        Assert.Equal(2, credentials.Count(c => c.GetProperty("document").GetBoolean()));
        Assert.All(credentials.Where(c => c.GetProperty("document").GetBoolean()),
            c => Assert.Single(c.GetProperty("pins").EnumerateArray()));
        var pinsOfDocuments = credentials.Where(c => c.GetProperty("document").GetBoolean())
            .Select(c => c.GetProperty("pins")[0].GetInt32()).ToList();
        Assert.Equal(2, pinsOfDocuments.Distinct().Count());
    }

    [Fact]
    public async Task Correcting_the_document_recomputes_the_method_and_keeps_its_suspension()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var s = await SetupAsync(admin);
        var document = (await DocumentOf(admin, s)).GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/v1/credentials/{document}/suspension", new { suspended = true })).StatusCode);
        var newDni = PersonData.NewDni();

        var corrected = await admin.PutAsJsonAsync($"/api/v1/subjects/{s.Subject}/person", PersonData.Record(newDni));

        Assert.Equal(HttpStatusCode.OK, corrected.StatusCode);
        var after = await DocumentOf(admin, s);
        Assert.True(after.GetProperty("suspended").GetBoolean());
        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/v1/credentials/{document}/suspension", new { suspended = false })).StatusCode);
        Assert.Equal(("allow", "allowed"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = newDni, presentation = "scanned" }));
        Assert.Equal(("deny", "credential_invalid"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = s.Dni, presentation = "scanned" }));
    }

    [Fact]
    public async Task A_suspended_document_is_denied_and_the_other_methods_keep_working()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var s = await SetupAsync(admin);
        await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{s.Site}/credentials", new { subjectId = s.Subject, type = "card", value = "00A1B2C3" }));
        var document = (await DocumentOf(admin, s)).GetProperty("id").GetGuid();

        var suspended = await Json(await admin.PutAsJsonAsync($"/api/v1/credentials/{document}/suspension", new { suspended = true }));

        Assert.True(suspended.GetProperty("suspended").GetBoolean());
        Assert.Equal(("deny", "credential_invalid"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = s.Dni, presentation = "scanned" }));
        Assert.Equal(("allow", "allowed"), await SimulateAsync(admin, s.Gate, new { credentialType = "card", credentialValue = "00A1B2C3" }));
    }

    [Fact]
    public async Task The_document_is_not_created_changed_or_deleted_by_hand()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var s = await SetupAsync(admin);
        var document = (await DocumentOf(admin, s)).GetProperty("id").GetGuid();

        var create = await admin.PostAsJsonAsync($"/api/v1/sites/{s.Site}/credentials", new { subjectId = s.Subject, type = "document", value = s.Dni });
        var update = await admin.PutAsJsonAsync($"/api/v1/credentials/{document}", new { validUntil = DateTimeOffset.UtcNow.AddDays(1) });
        var delete = await admin.DeleteAsync($"/api/v1/credentials/{document}");

        Assert.All([create, update, delete], r => Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode));
        Assert.Single(await CredentialsOf(admin, s));
    }

    [Fact]
    public async Task Deleting_the_subject_removes_its_document_and_the_document_does_not_block_it()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var subject = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/subjects", PersonData.Subject("Ana")));

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/v1/subjects/{subject}")).StatusCode);

        Assert.Empty((await Json(await admin.GetAsync($"/api/v1/sites/{site}/credentials"))).EnumerateArray());
    }

    [Fact]
    public async Task The_migrate_repair_creates_missing_documents_and_is_idempotent()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var s = await SetupAsync(admin);
        var document = (await DocumentOf(admin, s)).GetProperty("id").GetGuid();
        var db = await TestDatabase.GetAsync();
        await using (var connection = await db.OpenAsAppAsync(organization))
        await using (var delete = new Npgsql.NpgsqlCommand("DELETE FROM access.credential WHERE id = @id", connection))
        {
            delete.Parameters.AddWithValue("id", document);
            Assert.Equal(1, await delete.ExecuteNonQueryAsync());
        }

        await Microsoft.Extensions.DependencyInjection.ActivatorUtilities
            .CreateInstance<Nexgate.Api.Rest.Commands.DocumentCredentialRepair>(factory.Services).RunAsync();
        var repaired = await DocumentOf(admin, s);
        await Microsoft.Extensions.DependencyInjection.ActivatorUtilities
            .CreateInstance<Nexgate.Api.Rest.Commands.DocumentCredentialRepair>(factory.Services).RunAsync();

        Assert.Equal(repaired.GetProperty("id").GetGuid(), (await DocumentOf(admin, s)).GetProperty("id").GetGuid());
        Assert.Equal(("allow", "allowed"), await SimulateAsync(admin, s.Gate,
            new { credentialType = "document", credentialValue = s.Dni, presentation = "scanned" }));
        Assert.DoesNotContain(factory.Logs.Entries, e => e.AllText.Contains(s.Dni));
    }
}
