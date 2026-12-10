using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Nexgate.Service.Spaces.Contracts;
using static Nexgate.Test.Api.SpacesApiTests;

namespace Nexgate.Test.Api;

/// <summary>Borrado de un espacio con su contenido y su vista previa (cascade-space-deletion, D-52).</summary>
public class SpaceDeletionTests
{
    /// <summary>Raíz con el Estacionamiento (portón, 1er subsuelo, Cochera 1) y un mecánico con permiso a la Cochera 1.</summary>
    private sealed record CarPark(Guid Site, Guid Root, Guid Parking, Guid Gate, Guid Basement, Guid Parking1, Guid Mechanic, Guid Grant);

    private static async Task<CarPark> CarParkAsync(HttpClient admin)
    {
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var parking = await SpaceAsync(admin, site, root, "parking", "Estacionamiento");
        var gate = await AccessPointApiTests.PointAsync(admin, site, "Portón del estacionamiento", parking, "gate", root);
        var basement = await SpaceAsync(admin, site, parking, "floor", "1er subsuelo");
        var parking1 = await SpaceAsync(admin, site, basement, "parking", "Cochera 1");
        var mechanic = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/subjects", PersonData.Subject("Mecánico")));
        var grant = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/grants",
            new { subjectId = mechanic, targetType = "space", targetId = parking1, effect = "allow" }));
        return new CarPark(site, root, parking, gate, basement, parking1, mechanic, grant);
    }

    private static async Task<Guid> IdOf(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await Json(response)).GetProperty("id").GetGuid();
    }

    private static Task<HttpResponseMessage> DeleteWithContentsAsync(HttpClient client, Guid space) =>
        client.DeleteAsync($"/api/v1/spaces/{space}?withContents=true");

    private static async Task<List<JsonElement>> GrantsOfAsync(HttpClient admin, Guid site, Guid subject) =>
        [.. (await Json(await admin.GetAsync($"/api/v1/sites/{site}/grants?subjectId={subject}"))).EnumerateArray()];

    private static async Task AssertKeptAsync(HttpClient admin, CarPark c)
    {
        foreach (var space in new[] { c.Parking, c.Basement, c.Parking1 })
        {
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/spaces/{space}")).StatusCode);
        }

        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/access-points/{c.Gate}")).StatusCode);
        Assert.Single(await GrantsOfAsync(admin, c.Site, c.Mechanic));
    }

    [Fact]
    public async Task The_preview_of_the_car_park_counts_its_contents_and_deletes_nothing()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var c = await CarParkAsync(admin);

        var response = await admin.GetAsync($"/api/v1/spaces/{c.Parking}/deletion-preview");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var preview = await Json(response);
        Assert.Equal(3, preview.GetProperty("spaces").GetInt32());
        Assert.Equal(1, preview.GetProperty("accessPoints").GetInt32());
        Assert.Equal(1, preview.GetProperty("grants").GetInt32());
        foreach (var zero in new[] { "authorizations", "affectedOccupancies", "removedOccupancies", "reservations", "roleAssignments", "invitations", "devices" })
        {
            Assert.Equal(0, preview.GetProperty(zero).GetInt32());
        }

        await AssertKeptAsync(admin, c);
    }

    [Fact]
    public async Task An_administrator_deletes_the_car_park_with_its_contents()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var c = await CarParkAsync(admin);

        var response = await DeleteWithContentsAsync(admin, c.Parking);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        foreach (var space in new[] { c.Parking, c.Basement, c.Parking1 })
        {
            Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/spaces/{space}")).StatusCode);
        }

        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/access-points/{c.Gate}")).StatusCode);
        Assert.Empty(await GrantsOfAsync(admin, c.Site, c.Mechanic));
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/spaces/{c.Root}")).StatusCode);
    }

    [Fact]
    public async Task Without_contents_the_car_park_is_still_kept()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var c = await CarParkAsync(admin);

        var response = await admin.DeleteAsync($"/api/v1/spaces/{c.Parking}");

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("space_has_dependents", (await Json(response)).GetProperty("code").GetString());
        await AssertKeptAsync(admin, c);
    }

    [Fact]
    public async Task An_administrator_of_the_site_deletes_with_contents()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var c = await CarParkAsync(admin);
        var siteAdmin = await factory.CreateUserAsync(organization, "administrator", "site", c.Site);
        using var client = factory.CreateClientWithToken(siteAdmin.Tokens.AccessToken);

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/v1/spaces/{c.Parking}/deletion-preview")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await DeleteWithContentsAsync(client, c.Parking)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/spaces/{c.Parking1}")).StatusCode);
    }

    [Fact]
    public async Task An_administrator_scoped_to_a_space_cannot_delete_with_contents()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var c = await CarParkAsync(admin);
        var spaceAdmin = await factory.CreateUserAsync(organization, "administrator", "space", c.Site, c.Parking);
        using var client = factory.CreateClientWithToken(spaceAdmin.Tokens.AccessToken);

        var preview = await client.GetAsync($"/api/v1/spaces/{c.Basement}/deletion-preview");
        var delete = await DeleteWithContentsAsync(client, c.Basement);

        Assert.Equal(HttpStatusCode.Forbidden, preview.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
        Assert.Equal("permission_denied", (await Json(delete)).GetProperty("code").GetString());
        await AssertKeptAsync(admin, c);
    }

    [Fact]
    public async Task A_guard_cannot_delete_with_contents()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var c = await CarParkAsync(admin);
        var guard = await factory.CreateUserAsync(organization, "guard");
        using var client = factory.CreateClientWithToken(guard.Tokens.AccessToken);

        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/spaces/{c.Parking}/deletion-preview")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await DeleteWithContentsAsync(client, c.Parking)).StatusCode);
        await AssertKeptAsync(admin, c);
    }

    [Fact]
    public async Task Role_assignments_and_pending_invitations_with_those_scopes_are_deleted()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var c = await CarParkAsync(admin);
        await factory.CreateUserAsync(organization, "guard", "space", c.Site, c.Basement);
        await factory.InviteAsync(organization, "pendiente@example.com", "guard", "space", c.Site, c.Parking1);

        var preview = await Json(await admin.GetAsync($"/api/v1/spaces/{c.Parking}/deletion-preview"));
        var response = await DeleteWithContentsAsync(admin, c.Parking);

        Assert.Equal(1, preview.GetProperty("roleAssignments").GetInt32());
        Assert.Equal(1, preview.GetProperty("invitations").GetInt32());
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/spaces/{c.Parking}")).StatusCode);
    }

    [Fact]
    public async Task The_root_cannot_be_deleted_with_contents()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var c = await CarParkAsync(admin);

        var preview = await admin.GetAsync($"/api/v1/spaces/{c.Root}/deletion-preview");
        var delete = await DeleteWithContentsAsync(admin, c.Root);

        Assert.Equal(HttpStatusCode.Conflict, delete.StatusCode);
        Assert.Equal("space_root_managed", (await Json(delete)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Conflict, preview.StatusCode);
        await AssertKeptAsync(admin, c);
    }

    [Fact]
    public async Task A_space_of_another_organization_responds_as_missing()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        using var other = factory.CreateClientFor(await factory.CreateOrganizationAsync("Otra organización"));
        var foreign = await CarParkAsync(other);

        var missing = await DeleteWithContentsAsync(admin, Guid.NewGuid());
        var delete = await DeleteWithContentsAsync(admin, foreign.Parking);
        var preview = await admin.GetAsync($"/api/v1/spaces/{foreign.Parking}/deletion-preview");

        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);
        Assert.Equal(await WithoutPerRequestFields(missing), await WithoutPerRequestFields(delete));
        Assert.Equal(HttpStatusCode.NotFound, preview.StatusCode);
        await AssertKeptAsync(other, foreign);
    }

    [Fact]
    public async Task Nothing_is_deleted_when_a_step_fails()
    {
        using var factory = new NexgateFactory
        {
            ExtraServices = s => s.AddScoped<ISpaceDeletionParticipant, FailingParticipant>()
        };
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var c = await CarParkAsync(admin);

        var response = await DeleteWithContentsAsync(admin, c.Parking);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        await AssertKeptAsync(admin, c);
    }

    [Fact]
    public async Task Devices_are_unassigned_and_kept()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var c = await CarParkAsync(admin);
        var created = await admin.PostAsJsonAsync($"/api/v1/sites/{c.Site}/devices", new { name = "Controlador del portón" });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var device = (await Json(created)).GetProperty("device").GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.OK,
            (await admin.PutAsJsonAsync($"/api/v1/devices/{device}/access-points", new { accessPointIds = new[] { c.Gate } })).StatusCode);

        var preview = await Json(await admin.GetAsync($"/api/v1/spaces/{c.Parking}/deletion-preview"));
        var response = await DeleteWithContentsAsync(admin, c.Parking);

        Assert.Equal(1, preview.GetProperty("devices").GetInt32());
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var kept = await Json(await admin.GetAsync($"/api/v1/devices/{device}"));
        Assert.Empty(kept.GetProperty("accessPointIds").EnumerateArray());
    }

    [Fact]
    public async Task An_access_point_entered_from_a_deleted_space_is_entered_from_its_parent()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var towerA = await SpaceAsync(admin, site, root, "building", "Torre A");
        var terrace = await SpaceAsync(admin, site, root, "common_area", "Terraza", isCommon: true);
        var elevator = await AccessPointApiTests.PointAsync(admin, site, "Ascensor a la terraza", terrace, "door", towerA);
        var exit = await AccessPointApiTests.PointAsync(admin, site, "Salida de la torre A", root, "door", towerA);

        var preview = await Json(await admin.GetAsync($"/api/v1/spaces/{towerA}/deletion-preview"));
        var response = await DeleteWithContentsAsync(admin, towerA);

        Assert.Equal(1, preview.GetProperty("accessPoints").GetInt32());
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var kept = await Json(await admin.GetAsync($"/api/v1/access-points/{elevator}"));
        Assert.Equal(root, kept.GetProperty("fromSpaceId").GetGuid());
        Assert.Equal(terrace, kept.GetProperty("toSpaceId").GetGuid());
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/access-points/{exit}")).StatusCode);
    }

    [Fact]
    public async Task An_occupancy_left_without_spaces_is_deleted_with_its_access()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var c = await CarParkAsync(admin);
        var holder = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{c.Site}/subjects", PersonData.Subject(lastNames: "García")));
        var group = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{c.Site}/groups", new { holderSubjectId = holder, spaceId = c.Parking1 }));
        Assert.NotEmpty(await GrantsOfAsync(admin, c.Site, holder));

        var preview = await Json(await admin.GetAsync($"/api/v1/spaces/{c.Parking}/deletion-preview"));
        var response = await DeleteWithContentsAsync(admin, c.Parking);

        Assert.Equal(1, preview.GetProperty("removedOccupancies").GetInt32());
        Assert.Equal(0, preview.GetProperty("affectedOccupancies").GetInt32());
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/groups/{group}")).StatusCode);
        Assert.Empty(await GrantsOfAsync(admin, c.Site, holder));
    }

    [Fact]
    public async Task An_occupancy_that_keeps_other_spaces_no_longer_lists_the_deleted_one()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var c = await CarParkAsync(admin);
        var unit = await SpaceAsync(admin, c.Site, c.Root, "unit", "5B");
        var holder = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{c.Site}/subjects", PersonData.Subject(lastNames: "García")));
        var group = await IdOf(await admin.PostAsJsonAsync($"/api/v1/sites/{c.Site}/groups", new { holderSubjectId = holder, spaceId = unit }));
        Assert.Equal(HttpStatusCode.OK,
            (await admin.PostAsJsonAsync($"/api/v1/groups/{group}/occupancies", new { spaceId = c.Parking1 })).StatusCode);

        var preview = await Json(await admin.GetAsync($"/api/v1/spaces/{c.Parking1}/deletion-preview"));
        var response = await DeleteWithContentsAsync(admin, c.Parking1);

        Assert.Equal(1, preview.GetProperty("affectedOccupancies").GetInt32());
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var kept = await Json(await admin.GetAsync($"/api/v1/groups/{group}"));
        Assert.Equal(unit, Assert.Single(kept.GetProperty("occupancies").EnumerateArray()).GetProperty("spaceId").GetGuid());
        var grants = await GrantsOfAsync(admin, c.Site, holder);
        Assert.All(grants, g => Assert.Equal(unit, g.GetProperty("targetId").GetGuid()));
        Assert.NotEmpty(grants);
    }

    [Fact]
    public async Task The_deletion_is_recorded_with_every_deleted_row()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var c = await CarParkAsync(admin);

        Assert.Equal(HttpStatusCode.NoContent, (await DeleteWithContentsAsync(admin, c.Parking)).StatusCode);

        var page = await Json(await admin.GetAsync("/api/v1/audit/operations?action=delete&entityType=space"));
        var entry = Assert.Single(page.GetProperty("items").EnumerateArray());
        var changes = entry.GetProperty("changes").EnumerateArray().ToList();
        Assert.Equal(3, changes.Count(ch => ch.GetProperty("entityType").GetString() == "space"));
        Assert.Contains(changes, ch => ch.GetProperty("entityType").GetString() == "access_point");
        Assert.Contains(changes, ch => ch.GetProperty("entityType").GetString() == "grant");
    }

    private sealed class FailingParticipant : ISpaceDeletionParticipant
    {
        public Task<IReadOnlyDictionary<string, int>> CountAsync(SpaceDeletionSet set, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<string, int>>(new Dictionary<string, int>());

        public Task DeleteAsync(SpaceDeletionSet set, CancellationToken cancellationToken) =>
            throw new InvalidOperationException("Falla de prueba");
    }
}
