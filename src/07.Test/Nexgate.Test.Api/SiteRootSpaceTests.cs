using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Nexgate.Service.Tenancy.Contracts;
using static Nexgate.Test.Api.SpacesApiTests;

namespace Nexgate.Test.Api;

/// <summary>
/// La raíz nace, se renombra y se elimina con su propiedad, y solo se elimina una propiedad vacía
/// (<c>organizations-and-sites</c>, cambio add-property-root-space, D-38).
/// </summary>
public class SiteRootSpaceTests
{
    private static async Task<JsonElement> SpacesOf(HttpClient client, Guid site) =>
        await Json(await client.GetAsync($"/api/v1/sites/{site}/spaces"));

    private static Task<HttpResponseMessage> RenameAsync(HttpClient client, Guid site, string name) =>
        client.PutAsJsonAsync($"/api/v1/sites/{site}", new { name, timeZone = "America/Argentina/Cordoba" });

    [Fact]
    public async Task New_site_has_its_root_space()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());

        var site = await SiteAsync(admin, "Torre Alvear");

        var root = Assert.Single((await SpacesOf(admin, site)).EnumerateArray());
        Assert.Equal(("site", "Torre Alvear", 0), (root.GetProperty("type").GetString(), root.GetProperty("name").GetString(),
            root.GetProperty("depth").GetInt32()));
        Assert.Equal(JsonValueKind.Null, root.GetProperty("parentId").ValueKind);
    }

    [Fact]
    public async Task Renaming_a_site_renames_its_root_space()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin, "Torre Alvear");
        var root = await RootAsync(admin, site);
        await SpaceAsync(admin, site, root, "building", "Torre A");

        Assert.Equal(HttpStatusCode.OK, (await RenameAsync(admin, site, "Torre Alvear I")).StatusCode);

        Assert.Equal("Torre Alvear I", (await Json(await admin.GetAsync($"/api/v1/spaces/{root}"))).GetProperty("name").GetString());
        Assert.Equal(2, (await SpacesOf(admin, site)).GetArrayLength());
    }

    [Fact]
    public async Task Rename_rejected_keeps_the_root_name()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin, "Torre Alvear");
        await SiteAsync(admin, "Torre Norte");
        var root = await RootAsync(admin, site);

        var response = await RenameAsync(admin, site, "torre norte");

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("Torre Alvear", (await Json(await admin.GetAsync($"/api/v1/spaces/{root}"))).GetProperty("name").GetString());
        Assert.Equal("Torre Alvear", (await Json(await admin.GetAsync($"/api/v1/sites/{site}"))).GetProperty("name").GetString());
    }

    [Fact]
    public async Task If_the_root_cannot_be_created_the_site_is_not_created()
    {
        using var factory = new NexgateFactory { ExtraServices = s => s.AddScoped<ISiteLifecycle, FailingLifecycle>() };
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());

        var response = await admin.PostAsJsonAsync("/api/v1/sites",
            new { name = "Torre Alvear", type = "building", timeZone = "America/Argentina/Cordoba" });

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Empty((await Json(await admin.GetAsync("/api/v1/sites"))).EnumerateArray());
    }

    [Fact]
    public async Task An_empty_site_is_deleted_with_its_root()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);

        var response = await admin.DeleteAsync($"/api/v1/sites/{site}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/sites/{site}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/spaces/{root}")).StatusCode);
    }

    [Fact]
    public async Task A_site_with_spaces_and_devices_is_kept_and_the_message_says_what_it_has()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        await SpaceAsync(admin, site, await RootAsync(admin, site), "building", "Torre A");
        Assert.Equal(HttpStatusCode.Created,
            (await admin.PostAsJsonAsync($"/api/v1/sites/{site}/devices", new { name = "Controlador" })).StatusCode);

        var response = await admin.DeleteAsync($"/api/v1/sites/{site}");
        var body = await Json(response);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("site_not_empty", body.GetProperty("code").GetString());
        Assert.Equal("La propiedad tiene espacios y dispositivos. Para eliminarla tiene que estar vacía.", body.GetProperty("title").GetString());
        Assert.Equal(2, (await SpacesOf(admin, site)).GetArrayLength());
    }

    [Theory]
    [InlineData("point")]
    [InlineData("subject")]
    [InlineData("schedule")]
    [InlineData("revoked-device")]
    [InlineData("site-role")]
    [InlineData("root-role")]
    [InlineData("site-invitation")]
    public async Task Every_module_keeps_a_site_that_is_not_empty(string content)
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);

        switch (content)
        {
            case "point":
                await AccessPointApiTests.PointAsync(admin, site, "Portón", root, "gate");
                break;
            case "subject":
                Assert.Equal(HttpStatusCode.Created,
                    (await admin.PostAsJsonAsync($"/api/v1/sites/{site}/subjects", PersonData.Subject("Titular"))).StatusCode);
                break;
            case "schedule":
                Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync($"/api/v1/sites/{site}/schedules", new
                {
                    name = "Siempre",
                    windows = new[] { new { days = new[] { "monday" }, from = "08:00", to = "17:00" } }
                })).StatusCode);
                break;
            case "revoked-device":
                var device = (await Json(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/devices", new { name = "Viejo" })))
                    .GetProperty("device").GetProperty("id").GetGuid();
                Assert.Equal(HttpStatusCode.OK, (await admin.PostAsync($"/api/v1/devices/{device}/revocation", null)).StatusCode);
                break;
            case "site-role":
                await factory.CreateUserAsync(organization, "guard", "site", site);
                break;
            case "root-role":
                await factory.CreateUserAsync(organization, "guard", "space", spaceId: root);
                break;
            case "site-invitation":
                await factory.InviteAsync(organization, NexgateFactory.NewEmail(), "guard", "site", siteId: site);
                break;
        }

        var response = await admin.DeleteAsync($"/api/v1/sites/{site}");

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("site_not_empty", (await Json(response)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/sites/{site}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/spaces/{root}")).StatusCode);
    }

    [Fact]
    public async Task Deleting_needs_organization_scope()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var siteAdmin = await factory.CreateUserAsync(organization, "administrator", "site", site);
        using var client = factory.CreateClientWithToken(siteAdmin.Tokens.AccessToken);

        var response = await client.DeleteAsync($"/api/v1/sites/{site}");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/sites/{site}")).StatusCode);
    }

    [Fact]
    public async Task A_site_of_another_organization_or_missing_responds_404()
    {
        using var factory = new NexgateFactory();
        using var other = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var foreign = await SiteAsync(other, "Ajeno");
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());

        var foreignResponse = await admin.DeleteAsync($"/api/v1/sites/{foreign}");
        var missing = await admin.DeleteAsync($"/api/v1/sites/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, foreignResponse.StatusCode);
        Assert.Equal(await WithoutPerRequestFields(missing), await WithoutPerRequestFields(foreignResponse));
        Assert.Equal(HttpStatusCode.OK, (await other.GetAsync($"/api/v1/sites/{foreign}")).StatusCode);
    }

    // --- Reparación de propiedades anteriores (migrate) ---

    private static async Task RunSqlAsync(Guid organization, string sql, Guid id, string? name = null)
    {
        var db = await TestDatabase.GetAsync();
        await using var connection = await db.OpenAsAppAsync(organization);
        await using var command = new Npgsql.NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("id", id);
        if (name is not null)
        {
            command.Parameters.AddWithValue("name", name);
        }

        Assert.Equal(1, await command.ExecuteNonQueryAsync());
    }

    private static Task<int> RepairAsync(NexgateFactory factory) =>
        Microsoft.Extensions.DependencyInjection.ActivatorUtilities
            .CreateInstance<Nexgate.Api.Rest.Commands.SiteRootRepair>(factory.Services).RunAsync();

    [Fact]
    public async Task Repair_creates_missing_roots_renames_the_others_and_is_idempotent()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var withoutRoot = await SiteAsync(admin, "Torre Sin Raíz");
        var renamed = await SiteAsync(admin, "Torre Norte");
        var renamedRoot = await RootAsync(admin, renamed);
        var tower = await SpaceAsync(admin, renamed, renamedRoot, "building", "Torre A");
        await RunSqlAsync(organization, "DELETE FROM spaces.space WHERE id = @id", await RootAsync(admin, withoutRoot));
        await RunSqlAsync(organization, "UPDATE spaces.space SET name = @name WHERE id = @id", renamedRoot, "Edificio Norte");

        Assert.True(await RepairAsync(factory) >= 2);

        var root = Assert.Single((await SpacesOf(admin, withoutRoot)).EnumerateArray());
        Assert.Equal(("site", "Torre Sin Raíz"), (root.GetProperty("type").GetString(), root.GetProperty("name").GetString()));
        Assert.Equal("Torre Norte", (await Json(await admin.GetAsync($"/api/v1/spaces/{renamedRoot}"))).GetProperty("name").GetString());
        Assert.Equal(renamedRoot, (await Json(await admin.GetAsync($"/api/v1/spaces/{tower}"))).GetProperty("parentId").GetGuid());

        // Otra corrida no cambia nada de esta organización (otras pruebas comparten la base).
        await RepairAsync(factory);
        Assert.Single((await SpacesOf(admin, withoutRoot)).EnumerateArray());
        Assert.Equal(root.GetProperty("id").GetGuid(), (await SpacesOf(admin, withoutRoot))[0].GetProperty("id").GetGuid());
        Assert.DoesNotContain(factory.Logs.Entries, e => e.AllText.Contains("Torre"));
    }

    /// <summary>Gancho que falla al crear, para verificar la compensación del alta.</summary>
    private sealed class FailingLifecycle : ISiteLifecycle
    {
        public Task SiteCreatedAsync(SiteDto site, CancellationToken cancellationToken) =>
            throw new InvalidOperationException("Falla de prueba.");

        public Task SiteRenamedAsync(SiteDto site, CancellationToken cancellationToken) => Task.CompletedTask;

        public Task SiteDeletingAsync(Guid siteId, CancellationToken cancellationToken) => Task.CompletedTask;

        public Task<bool> SiteRepairedAsync(SiteDto site, CancellationToken cancellationToken) => Task.FromResult(false);
    }
}
