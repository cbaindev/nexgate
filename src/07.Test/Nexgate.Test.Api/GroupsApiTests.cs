using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using static Nexgate.Test.Api.SpacesApiTests;

namespace Nexgate.Test.Api;

/// <summary>
/// Ocupaciones (add-occupancy-model y define-occupancies-in-spaces, D-42 y D-47): nacen en un espacio, sin nombre ni tipo;
/// integrantes, espacios ocupados, permisos de ocupación y delegación.
/// </summary>
public class GroupsApiTests
{
    private sealed record Building(Guid Site, Guid Root, Guid Unit5B, Guid Door5B, Guid Parking, Guid Holder, Guid Second, Guid Third);

    private static async Task<Building> BuildingAsync(HttpClient admin)
    {
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var floor = await SpaceAsync(admin, site, root, "floor", "Piso 5");
        var unit = await SpaceAsync(admin, site, floor, "unit", "5B");
        var door = await AccessPointApiTests.PointAsync(admin, site, "Puerta 5B", unit);
        var parking = await SpaceAsync(admin, site, root, "parking", "Cochera 12");
        return new Building(site, root, unit, door, parking,
            await SubjectAsync(admin, site, "García"), await SubjectAsync(admin, site, "López"), await SubjectAsync(admin, site, "Ruiz"));
    }

    private static async Task<Guid> SubjectAsync(HttpClient admin, Guid site, string lastNames) =>
        (await Json(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/subjects", PersonData.Subject(lastNames: lastNames)))).GetProperty("id").GetGuid();

    /// <summary>Una ocupación del titular en el 5B (o en el espacio indicado).</summary>
    private static async Task<JsonElement> GroupAsync(HttpClient admin, Building b, Guid? space = null, Guid? holder = null, DateTimeOffset? validUntil = null)
    {
        var response = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/groups",
            new { holderSubjectId = holder ?? b.Holder, spaceId = space ?? b.Unit5B, validUntil });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await Json(response);
    }

    private static Guid Id(JsonElement e) => e.GetProperty("id").GetGuid();

    private static Guid MembershipOf(JsonElement group, Guid subject) =>
        group.GetProperty("members").EnumerateArray().Single(m => m.GetProperty("subjectId").GetGuid() == subject).GetProperty("id").GetGuid();

    private static async Task<List<JsonElement>> GrantsOf(HttpClient admin, Guid site, Guid subject) =>
        (await Json(await admin.GetAsync($"/api/v1/sites/{site}/grants?subjectId={subject}"))).EnumerateArray().ToList();

    private static async Task<(string Decision, string Reason)> SimulateAsync(HttpClient admin, Guid door, string value)
    {
        var json = await Json(await admin.PostAsJsonAsync($"/api/v1/access-points/{door}/simulations", new { credentialType = "card", credentialValue = value }));
        return (json.GetProperty("decision").GetString()!, json.GetProperty("reason").GetString()!);
    }

    [Fact]
    public async Task A_group_is_born_in_a_space_with_its_holder_and_without_name_or_kind()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);

        var group = await GroupAsync(admin, b);
        var second = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/groups", new { holderSubjectId = b.Holder, spaceId = b.Unit5B });
        var withoutSpace = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/groups", new { holderSubjectId = b.Holder });

        Assert.Equal(b.Holder, group.GetProperty("holderSubjectId").GetGuid());
        Assert.Equal("holder", Assert.Single(group.GetProperty("members").EnumerateArray()).GetProperty("role").GetString());
        Assert.Equal(b.Unit5B, Assert.Single(group.GetProperty("occupancies").EnumerateArray()).GetProperty("spaceId").GetGuid());
        Assert.False(group.TryGetProperty("name", out _));
        Assert.False(group.TryGetProperty("kind", out _));
        // Dos ocupaciones en el mismo espacio (propietario e inquilino), aun con el mismo titular: no hay nombre que repetir.
        Assert.Equal(HttpStatusCode.Created, second.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, withoutSpace.StatusCode);
    }

    [Fact]
    public async Task Only_spaces_of_the_site_that_are_neither_common_nor_the_root_are_occupied()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var pool = await SpaceAsync(admin, b.Site, b.Root, "common_area", "Pileta", isCommon: true);
        var otherRoot = await RootAsync(admin, await SiteAsync(admin, "Otra"));
        var group = Id(await GroupAsync(admin, b));

        var inCommon = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/groups", new { holderSubjectId = b.Holder, spaceId = pool });
        var inRoot = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/groups", new { holderSubjectId = b.Holder, spaceId = b.Root });
        var inOtherSite = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/groups", new { holderSubjectId = b.Holder, spaceId = otherRoot });
        var occupyCommon = await admin.PostAsJsonAsync($"/api/v1/groups/{group}/occupancies", new { spaceId = pool });
        var occupyParking = await admin.PostAsJsonAsync($"/api/v1/groups/{group}/occupancies", new { spaceId = b.Parking });

        Assert.All([inCommon, inRoot, inOtherSite, occupyCommon], r => Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode));
        Assert.Equal(2, (await Json(occupyParking)).GetProperty("occupancies").GetArrayLength());
    }

    [Fact]
    public async Task Removing_the_last_space_deletes_the_group_and_its_access()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var group = Id(await GroupAsync(admin, b));
        var both = await Json(await admin.PostAsJsonAsync($"/api/v1/groups/{group}/occupancies", new { spaceId = b.Parking }));
        await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = b.Second });
        Guid OccupancyOf(Guid space) =>
            both.GetProperty("occupancies").EnumerateArray().Single(o => o.GetProperty("spaceId").GetGuid() == space).GetProperty("id").GetGuid();

        var parking = await admin.DeleteAsync($"/api/v1/groups/{group}/occupancies/{OccupancyOf(b.Parking)}");
        var last = await admin.DeleteAsync($"/api/v1/groups/{group}/occupancies/{OccupancyOf(b.Unit5B)}");

        Assert.Equal(HttpStatusCode.OK, parking.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, last.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/groups/{group}")).StatusCode);
        Assert.Empty(await GrantsOf(admin, b.Site, b.Second));
        Assert.Empty(await GrantsOf(admin, b.Site, b.Holder));
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/v1/subjects/{b.Second}")).StatusCode);
    }

    [Fact]
    public async Task Members_of_a_group_that_occupies_a_unit_get_access_to_it_and_lose_it_when_they_leave()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var group = Id(await GroupAsync(admin, b));
        await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/credentials", new { subjectId = b.Second, type = "card", value = "CARD-LOPEZ" });

        var withMember = await Json(await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = b.Second }));

        var grant = Assert.Single(await GrantsOf(admin, b.Site, b.Second));
        Assert.Equal(("occupancy", b.Unit5B, "allow"), (grant.GetProperty("origin").GetString(), grant.GetProperty("targetId").GetGuid(),
            grant.GetProperty("effect").GetString()));
        Assert.Equal(("allow", "allowed"), await SimulateAsync(admin, b.Door5B, "CARD-LOPEZ"));
        Assert.Single(await GrantsOf(admin, b.Site, b.Holder));

        var removed = await admin.DeleteAsync($"/api/v1/groups/{group}/members/{MembershipOf(withMember, b.Second)}");

        Assert.Equal(HttpStatusCode.OK, removed.StatusCode);
        Assert.Empty(await GrantsOf(admin, b.Site, b.Second));
        Assert.Equal(("deny", "no_permission"), await SimulateAsync(admin, b.Door5B, "CARD-LOPEZ"));
    }

    [Fact]
    public async Task The_occupancy_grant_is_valid_for_the_intersection_and_is_not_deleted_by_hand()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var day20 = new DateTimeOffset(2030, 1, 20, 0, 0, 0, TimeSpan.Zero);
        var day30 = new DateTimeOffset(2030, 1, 30, 0, 0, 0, TimeSpan.Zero);
        var group = Id(await GroupAsync(admin, b, validUntil: day30));
        await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = b.Second, validUntil = day20 });

        var grant = Assert.Single(await GrantsOf(admin, b.Site, b.Second));
        var delete = await admin.DeleteAsync($"/api/v1/grants/{grant.GetProperty("id").GetGuid()}");

        Assert.Equal(day20, grant.GetProperty("validUntil").GetDateTimeOffset());
        Assert.Equal(HttpStatusCode.BadRequest, delete.StatusCode);
        Assert.Single(await GrantsOf(admin, b.Site, b.Second));
    }

    [Fact]
    public async Task A_manual_deny_still_wins_over_the_occupancy_grant()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        await GroupAsync(admin, b);
        await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/credentials", new { subjectId = b.Holder, type = "card", value = "CARD-GARCIA" });
        await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/grants", new { subjectId = b.Holder, targetType = "space", targetId = b.Unit5B, effect = "deny" });

        Assert.Equal(("deny", "explicit_deny"), await SimulateAsync(admin, b.Door5B, "CARD-GARCIA"));
    }

    [Fact]
    public async Task Roles_keep_one_holder_and_at_most_one_co_holder()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var group = Id(await GroupAsync(admin, b));
        await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = b.Second, role = "co_holder" });

        var secondCo = await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = b.Third, role = "co_holder" });
        var withThird = await Json(await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = b.Third }));
        var removeHolder = await admin.DeleteAsync($"/api/v1/groups/{group}/members/{MembershipOf(withThird, b.Holder)}");
        var transferred = await Json(await admin.PutAsync($"/api/v1/groups/{group}/holder?membershipId={MembershipOf(withThird, b.Third)}", null));

        Assert.Equal(HttpStatusCode.Conflict, secondCo.StatusCode);
        Assert.Equal("co_holder_taken", (await Json(secondCo)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Conflict, removeHolder.StatusCode);
        Assert.Equal(b.Third, transferred.GetProperty("holderSubjectId").GetGuid());
        var roles = transferred.GetProperty("members").EnumerateArray()
            .ToDictionary(m => m.GetProperty("subjectId").GetGuid(), m => m.GetProperty("role").GetString());
        Assert.Equal(("member", "co_holder", "holder"), (roles[b.Holder], roles[b.Second], roles[b.Third]));
    }

    [Fact]
    public async Task Delegates_manage_but_only_holder_and_co_holder_see_the_whole_group()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var group = Id(await GroupAsync(admin, b));
        await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = b.Second, role = "co_holder" });
        await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = b.Third });

        var toHolder = await admin.PostAsJsonAsync($"/api/v1/groups/{group}/delegations", new { subjectId = b.Second, grantedBy = b.Holder });
        var delegated = await Json(await admin.PostAsJsonAsync($"/api/v1/groups/{group}/delegations", new { subjectId = b.Third, grantedBy = b.Holder }));
        var managers = await Json(await admin.GetAsync($"/api/v1/groups/{group}/managers"));

        Assert.Equal(HttpStatusCode.BadRequest, toHolder.StatusCode);
        Assert.Equal([b.Holder, b.Second, b.Third], managers.GetProperty("managers").EnumerateArray().Select(m => m.GetGuid()).Order());
        Assert.Equal([b.Holder, b.Second], managers.GetProperty("fullViewers").EnumerateArray().Select(m => m.GetGuid()).Order());

        var delegation = Id(delegated.GetProperty("delegations")[0]);
        Assert.Equal(HttpStatusCode.OK, (await admin.DeleteAsync($"/api/v1/groups/{group}/delegations/{delegation}")).StatusCode);
        var after = await Json(await admin.GetAsync($"/api/v1/groups/{group}/managers"));
        Assert.DoesNotContain(b.Third, after.GetProperty("managers").EnumerateArray().Select(m => m.GetGuid()));
    }

    [Fact]
    public async Task The_permissions_of_the_whole_group_list_every_member_with_the_origin()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var group = Id(await GroupAsync(admin, b));
        var pool = await SpaceAsync(admin, b.Site, b.Root, "common_area", "Pileta", isCommon: true);
        await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = b.Second });
        await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/grants", new { subjectId = b.Second, targetType = "space", targetId = pool, effect = "allow" });
        await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/grants", new { subjectId = b.Third, targetType = "space", targetId = pool, effect = "allow" });

        var list = (await Json(await admin.GetAsync($"/api/v1/groups/{group}/grants"))).EnumerateArray().ToList();

        Assert.Equal(3, list.Count);
        Assert.DoesNotContain(list, g => g.GetProperty("subjectId").GetGuid() == b.Third);
        Assert.Contains(list, g => g.GetProperty("subjectId").GetGuid() == b.Second && g.GetProperty("grant").GetProperty("origin").GetString() == "manual");
        Assert.Equal(2, list.Count(g => g.GetProperty("grant").GetProperty("origin").GetString() == "occupancy"));
    }

    [Fact]
    public async Task Groups_keep_their_subjects_spaces_and_site_in_use()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var group = Id(await GroupAsync(admin, b));
        await admin.DeleteAsync($"/api/v1/access-points/{b.Door5B}");

        var subject = await admin.DeleteAsync($"/api/v1/subjects/{b.Holder}");
        var space = await admin.DeleteAsync($"/api/v1/spaces/{b.Unit5B}");
        var site = await admin.DeleteAsync($"/api/v1/sites/{b.Site}");
        var occupiedGroup = await admin.DeleteAsync($"/api/v1/groups/{group}");

        Assert.All([subject, space, site, occupiedGroup], r => Assert.Equal(HttpStatusCode.Conflict, r.StatusCode));
        Assert.Contains("ocupaciones", (await Json(site)).GetProperty("title").GetString());
    }

    [Fact]
    public async Task Subjects_and_spaces_of_another_site_are_rejected_and_other_organizations_do_not_see_the_group()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var group = Id(await GroupAsync(admin, b));
        var otherSite = await SiteAsync(admin, "Otra");
        var stranger = await SubjectAsync(admin, otherSite, "Ajeno");
        using var other = factory.CreateClientFor(await factory.CreateOrganizationAsync());

        var member = await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = stranger });
        var space = await admin.PostAsJsonAsync($"/api/v1/groups/{group}/occupancies", new { spaceId = await RootAsync(admin, otherSite) });

        Assert.Equal(HttpStatusCode.BadRequest, member.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, space.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/v1/groups/{group}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/v1/groups/{Guid.NewGuid()}")).StatusCode);
    }

    [Fact]
    public async Task The_record_of_a_person_lists_its_groups_with_the_role()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var home = Id(await GroupAsync(admin, b));
        var office = Id(await GroupAsync(admin, b, space: b.Parking, holder: b.Second));
        await admin.PostAsJsonAsync($"/api/v1/groups/{office}/members", new { subjectId = b.Holder });

        var groups = (await Json(await admin.GetAsync($"/api/v1/subjects/{b.Holder}/groups"))).EnumerateArray()
            .ToDictionary(g => g.GetProperty("unitId").GetGuid());

        Assert.Equal(("holder", "member"), (groups[home].GetProperty("role").GetString(), groups[office].GetProperty("role").GetString()));
        Assert.Equal((b.Holder, b.Second), (groups[home].GetProperty("holderSubjectId").GetGuid(), groups[office].GetProperty("holderSubjectId").GetGuid()));
        Assert.Equal(b.Parking, Assert.Single(groups[office].GetProperty("spaceIds").EnumerateArray()).GetGuid());
    }

    [Fact]
    public async Task The_migrate_repair_republishes_the_access_of_every_group()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var b = await BuildingAsync(admin);
        await GroupAsync(admin, b);
        var grant = Assert.Single(await GrantsOf(admin, b.Site, b.Holder)).GetProperty("id").GetGuid();
        var db = await TestDatabase.GetAsync();
        await using (var connection = await db.OpenAsAppAsync(organization))
        await using (var delete = new Npgsql.NpgsqlCommand("DELETE FROM access.grant WHERE id = @id", connection))
        {
            delete.Parameters.AddWithValue("id", grant);
            Assert.Equal(1, await delete.ExecuteNonQueryAsync());
        }

        await Microsoft.Extensions.DependencyInjection.ActivatorUtilities
            .CreateInstance<Nexgate.Api.Rest.Commands.GroupAccessRepair>(factory.Services).RunAsync();

        Assert.Single(await GrantsOf(admin, b.Site, b.Holder));
    }
}
