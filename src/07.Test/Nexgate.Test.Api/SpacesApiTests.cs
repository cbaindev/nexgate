using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Nexgate.Test.Api;

/// <summary>Escenarios de la capacidad <c>space-tree</c>.</summary>
public class SpacesApiTests
{
    internal static async Task<JsonElement> Json(HttpResponseMessage response) => await response.Content.ReadFromJsonAsync<JsonElement>();

    internal static async Task<string> WithoutPerRequestFields(HttpResponseMessage response)
    {
        var json = JsonNode.Parse(await response.Content.ReadAsStringAsync())!.AsObject();
        json.Remove("correlationId");
        json.Remove("traceId");
        return json.ToJsonString();
    }

    internal static async Task<Guid> SiteAsync(HttpClient admin, string name = "Edificio") =>
        (await TenancyApiTests.CreateSiteAsync(admin, name)).GetProperty("id").GetGuid();

    internal static Task<HttpResponseMessage> PostSpaceAsync(HttpClient client, Guid siteId, object body) =>
        client.PostAsJsonAsync($"/api/v1/sites/{siteId}/spaces", body);

    internal static async Task<Guid> SpaceAsync(HttpClient client, Guid siteId, Guid? parentId, string type, string name, bool isCommon = false)
    {
        var response = await PostSpaceAsync(client, siteId, new { name, type, parentId, isCommon });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await Json(response)).GetProperty("id").GetGuid();
    }

    /// <summary>La raíz que nace con la propiedad (D-38): es el primer espacio de la lista.</summary>
    internal static async Task<Guid> RootAsync(HttpClient client, Guid siteId)
    {
        var spaces = await Json(await client.GetAsync($"/api/v1/sites/{siteId}/spaces"));
        var root = Assert.Single(spaces.EnumerateArray(), s => s.GetProperty("parentId").ValueKind == JsonValueKind.Null);
        return root.GetProperty("id").GetGuid();
    }

    // --- Alta ---

    [Fact]
    public async Task Root_space_is_created()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin, "Edificio Centro");

        var spaces = (await Json(await admin.GetAsync($"/api/v1/sites/{site}/spaces"))).EnumerateArray().ToList();

        var root = Assert.Single(spaces);
        Assert.Equal(site, root.GetProperty("siteId").GetGuid());
        Assert.Equal(JsonValueKind.Null, root.GetProperty("parentId").ValueKind);
        Assert.Equal("site", root.GetProperty("type").GetString());
        Assert.Equal("Edificio Centro", root.GetProperty("name").GetString());
        Assert.False(root.GetProperty("isCommon").GetBoolean());
        Assert.Equal(0, root.GetProperty("depth").GetInt32());
    }

    [Fact]
    public async Task Child_space_has_its_parent_and_depth()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);

        var response = await PostSpaceAsync(admin, site, new { name = "Torre A", type = "building", parentId = root });
        var body = await Json(response);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(root, body.GetProperty("parentId").GetGuid());
        Assert.Equal(1, body.GetProperty("depth").GetInt32());
    }

    [Fact]
    public async Task A_space_without_a_parent_is_rejected_for_any_type()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);

        foreach (var type in new[] { "site", "building" })
        {
            var response = await PostSpaceAsync(admin, site, new { name = "Otra raíz", type });

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.True((await Json(response)).GetProperty("errors").TryGetProperty("ParentId", out _));
        }

        Assert.Single((await Json(await admin.GetAsync($"/api/v1/sites/{site}/spaces"))).EnumerateArray());
    }


    [Fact]
    public async Task The_site_type_is_only_for_the_root()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);

        var childSite = await PostSpaceAsync(admin, site, new { name = "Sub", type = "site", parentId = root });

        Assert.Equal(HttpStatusCode.BadRequest, childSite.StatusCode);
        Assert.True((await Json(childSite)).GetProperty("errors").TryGetProperty("Type", out _));
    }

    [Fact]
    public async Task Parent_of_another_site_another_organization_or_missing_responds_the_same()
    {
        using var factory = new NexgateFactory();
        using var other = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var foreignRoot = await RootAsync(other, await SiteAsync(other, "Ajeno"));
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin, "Norte");
        await RootAsync(admin, site);
        var otherSiteRoot = await RootAsync(admin, await SiteAsync(admin, "Sur"));

        var responses = new[]
        {
            await PostSpaceAsync(admin, site, new { name = "Torre", type = "building", parentId = otherSiteRoot }),
            await PostSpaceAsync(admin, site, new { name = "Torre", type = "building", parentId = foreignRoot }),
            await PostSpaceAsync(admin, site, new { name = "Torre", type = "building", parentId = Guid.NewGuid() })
        };

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode));
        var bodies = await Task.WhenAll(responses.Select(WithoutPerRequestFields));
        Assert.Single(bodies.Distinct());
        Assert.True((await Json(responses[0])).GetProperty("errors").TryGetProperty("ParentId", out _));
    }

    [Fact]
    public async Task Sibling_names_are_unique_ignoring_case_on_create_and_rename()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        await SpaceAsync(admin, site, root, "building", "Torre A");
        var towerB = await SpaceAsync(admin, site, root, "building", "Torre B");

        var duplicate = await PostSpaceAsync(admin, site, new { name = "TORRE a", type = "building", parentId = root });
        var rename = await admin.PutAsJsonAsync($"/api/v1/spaces/{towerB}", new { name = "torre A", type = "building" });

        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);
        Assert.Equal("space_name_conflict", (await Json(duplicate)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Conflict, rename.StatusCode);
        Assert.Equal("space_name_conflict", (await Json(rename)).GetProperty("code").GetString());
        Assert.Equal("Torre B", (await Json(await admin.GetAsync($"/api/v1/spaces/{towerB}"))).GetProperty("name").GetString());
    }

    [Fact]
    public async Task The_same_name_is_allowed_under_different_parents()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var towerA = await SpaceAsync(admin, site, root, "building", "Torre A");
        var towerB = await SpaceAsync(admin, site, root, "building", "Torre B");

        await SpaceAsync(admin, site, towerA, "floor", "Piso 1");
        await SpaceAsync(admin, site, towerB, "floor", "Piso 1");
    }

    [Fact]
    public async Task A_tree_deeper_than_the_limit_is_rejected()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var current = await RootAsync(admin, site);
        for (var depth = 1; depth <= 10; depth++)
        {
            current = await SpaceAsync(admin, site, current, "zone", $"Nivel {depth}");
        }

        var response = await PostSpaceAsync(admin, site, new { name = "Nivel 11", type = "zone", parentId = current });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True((await Json(response)).GetProperty("errors").TryGetProperty("ParentId", out _));
    }

    [Fact]
    public async Task Invalid_name_and_type_are_listed()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);

        var response = await PostSpaceAsync(admin, site, new { name = new string('x', 201), type = "castillo" });
        var errors = (await Json(response)).GetProperty("errors");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True(errors.TryGetProperty("Name", out _));
        Assert.True(errors.TryGetProperty("Type", out _));
    }

    [Fact]
    public async Task Site_of_another_organization_or_missing_responds_404()
    {
        using var factory = new NexgateFactory();
        using var other = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var foreignSite = await SiteAsync(other, "Ajeno");
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());

        var foreign = await PostSpaceAsync(admin, foreignSite, new { name = "Raíz", type = "site" });
        var missing = await PostSpaceAsync(admin, Guid.NewGuid(), new { name = "Raíz", type = "site" });
        var foreignList = await admin.GetAsync($"/api/v1/sites/{foreignSite}/spaces");

        Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);
        Assert.Equal(await WithoutPerRequestFields(missing), await WithoutPerRequestFields(foreign));
        Assert.Equal(HttpStatusCode.NotFound, foreignList.StatusCode);
        // Sus dueños siguen viendo solo la raíz: nada se creó.
        Assert.Single((await Json(await other.GetAsync($"/api/v1/sites/{foreignSite}/spaces"))).EnumerateArray());
    }

    // --- Listado y consulta ---

    [Fact]
    public async Task Spaces_are_listed_in_tree_order()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var towerB = await SpaceAsync(admin, site, root, "building", "Torre B");
        var towerA = await SpaceAsync(admin, site, root, "building", "torre a");
        var floor2 = await SpaceAsync(admin, site, towerA, "floor", "Piso 2");
        var floor1 = await SpaceAsync(admin, site, towerA, "floor", "Piso 1");

        var list = (await Json(await admin.GetAsync($"/api/v1/sites/{site}/spaces"))).EnumerateArray().ToList();

        Assert.Equal([root, towerA, floor1, floor2, towerB], list.Select(s => s.GetProperty("id").GetGuid()));
        Assert.Equal([0, 1, 2, 2, 1], list.Select(s => s.GetProperty("depth").GetInt32()));
        Assert.Equal([0, 3, 4, 4, 3], list.Select(s => s.GetProperty("weight").GetInt32()));
    }

    // --- Categoría y posición (D-50) ---

    /// <summary>Categorías de la organización por nombre.</summary>
    public static async Task<Dictionary<string, Guid>> CategoriesAsync(HttpClient client) =>
        (await Json(await client.GetAsync("/api/v1/space-categories"))).EnumerateArray()
        .ToDictionary(c => c.GetProperty("name").GetString()!, c => c.GetProperty("id").GetGuid());

    [Fact]
    public async Task Siblings_are_ordered_by_weight_and_then_by_name()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var building = await SpaceAsync(admin, site, root, "building", "Torre");
        var floor2 = await SpaceAsync(admin, site, building, "floor", "Piso 2");
        var terrace = await SpaceAsync(admin, site, building, "common_area", "Terraza");
        var floor1 = await SpaceAsync(admin, site, building, "floor", "Piso 1");
        var categories = await CategoriesAsync(admin);

        var before = (await Json(await admin.GetAsync($"/api/v1/sites/{site}/spaces"))).EnumerateArray().ToList();
        await admin.PutAsJsonAsync($"/api/v1/space-categories/{categories["Común"]}", new { name = "Común", weight = 2 });
        var after = (await Json(await admin.GetAsync($"/api/v1/sites/{site}/spaces"))).EnumerateArray().ToList();

        // Nivel (4) antes que Común (5); con Común en 2, la terraza pasa adelante sin modificar los espacios.
        Assert.Equal([root, building, floor1, floor2, terrace], before.Select(s => s.GetProperty("id").GetGuid()));
        Assert.Equal([root, building, terrace, floor1, floor2], after.Select(s => s.GetProperty("id").GetGuid()));
        Assert.Equal(2, after.Single(s => s.GetProperty("id").GetGuid() == terrace).GetProperty("weight").GetInt32());
    }

    [Fact]
    public async Task The_position_orders_inside_the_category()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var carPark = await SpaceAsync(admin, site, root, "car_park", "Estacionamiento");
        var roof = await SpaceAsync(admin, site, carPark, "floor", "Azotea");
        var second = await Json(await PostSpaceAsync(admin, site,
            new { name = "Segundo subsuelo", type = "floor", parentId = carPark, position = 2 }));
        var first = await Json(await PostSpaceAsync(admin, site,
            new { name = "Primer subsuelo", type = "floor", parentId = carPark, position = 1 }));
        var parking = await SpaceAsync(admin, site, first.GetProperty("id").GetGuid(), "parking", "Cochera 1");

        var list = (await Json(await admin.GetAsync($"/api/v1/sites/{site}/spaces"))).EnumerateArray().ToList();

        Assert.Equal([root, carPark, first.GetProperty("id").GetGuid(), parking, second.GetProperty("id").GetGuid(), roof],
            list.Select(s => s.GetProperty("id").GetGuid()));
        Assert.Equal(1, first.GetProperty("position").GetInt32());
        Assert.Equal("car_park", list[1].GetProperty("type").GetString());
    }

    [Fact]
    public async Task The_category_is_the_default_of_the_type_explicit_or_kept_and_the_position_is_replaced()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var categories = await CategoriesAsync(admin);

        var floor = await Json(await PostSpaceAsync(admin, site, new { name = "Piso", type = "floor", parentId = root }));
        var explicitOne = await Json(await PostSpaceAsync(admin, site,
            new { name = "Torre", type = "building", parentId = root, categoryId = categories["Acceso"], position = 2 }));
        var id = explicitOne.GetProperty("id").GetGuid();
        var retyped = await Json(await admin.PutAsJsonAsync($"/api/v1/spaces/{id}", new { name = "Torre", type = "unit" }));

        Assert.Equal((categories["Nivel"], 4), (floor.GetProperty("categoryId").GetGuid(), floor.GetProperty("weight").GetInt32()));
        Assert.Equal(JsonValueKind.Null, floor.GetProperty("position").ValueKind);
        Assert.Equal((categories["Acceso"], 1, 2), (explicitOne.GetProperty("categoryId").GetGuid(),
            explicitOne.GetProperty("weight").GetInt32(), explicitOne.GetProperty("position").GetInt32()));
        Assert.Equal(categories["Acceso"], retyped.GetProperty("categoryId").GetGuid());
        Assert.Equal(JsonValueKind.Null, retyped.GetProperty("position").ValueKind);
    }

    [Fact]
    public async Task An_invalid_category_or_position_is_rejected()
    {
        using var factory = new NexgateFactory();
        using var other = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        await SiteAsync(other, "Ajeno");
        var foreignCategory = (await CategoriesAsync(other))["Sector"];
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var space = await SpaceAsync(admin, site, root, "building", "Torre");
        var sector = (await CategoriesAsync(admin))["Sector"];

        var foreign = await PostSpaceAsync(admin, site, new { name = "Piso", type = "floor", parentId = root, categoryId = foreignCategory });
        var missing = await PostSpaceAsync(admin, site, new { name = "Piso", type = "floor", parentId = root, categoryId = Guid.NewGuid() });
        var positions = new[]
        {
            await PostSpaceAsync(admin, site, new { name = "Piso", type = "floor", parentId = root, position = 0 }),
            await admin.PutAsJsonAsync($"/api/v1/spaces/{space}", new { name = "Torre", type = "building", position = 100 })
        };
        var rootCategory = await admin.PutAsJsonAsync($"/api/v1/spaces/{root}", new { name = "Edificio", type = "site", categoryId = sector });
        var rootPosition = await admin.PutAsJsonAsync($"/api/v1/spaces/{root}", new { name = "Edificio", type = "site", position = 1 });

        Assert.Equal(HttpStatusCode.BadRequest, foreign.StatusCode);
        var foreignErrors = (await Json(foreign)).GetProperty("errors");
        Assert.Equal((await Json(missing)).GetProperty("errors").ToString(), foreignErrors.ToString());
        Assert.True(foreignErrors.TryGetProperty("CategoryId", out _));
        foreach (var response in positions.Append(rootPosition))
        {
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.True((await Json(response)).GetProperty("errors").TryGetProperty("Position", out _));
        }

        Assert.Equal(HttpStatusCode.BadRequest, rootCategory.StatusCode);
        Assert.True((await Json(rootCategory)).GetProperty("errors").TryGetProperty("CategoryId", out _));
        var list = (await Json(await admin.GetAsync($"/api/v1/sites/{site}/spaces"))).EnumerateArray().ToList();
        Assert.Equal([0, 3], list.Select(s => s.GetProperty("weight").GetInt32()));
    }

    [Fact]
    public async Task A_new_site_lists_only_its_root()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);

        var response = await admin.GetAsync($"/api/v1/sites/{site}/spaces");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("site", Assert.Single((await Json(response)).EnumerateArray()).GetProperty("type").GetString());
    }

    [Fact]
    public async Task A_space_of_another_organization_responds_like_a_missing_one()
    {
        using var factory = new NexgateFactory();
        using var other = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var foreignRoot = await RootAsync(other, await SiteAsync(other));
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var own = await RootAsync(admin, await SiteAsync(admin));

        var ownResponse = await admin.GetAsync($"/api/v1/spaces/{own}");
        var foreign = await admin.GetAsync($"/api/v1/spaces/{foreignRoot}");
        var missing = await admin.GetAsync($"/api/v1/spaces/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.OK, ownResponse.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);
        Assert.Equal(await WithoutPerRequestFields(missing), await WithoutPerRequestFields(foreign));
        foreach (var write in new[]
                 {
                     await admin.PutAsJsonAsync($"/api/v1/spaces/{foreignRoot}", new { name = "Pisado", type = "site" }),
                     await admin.DeleteAsync($"/api/v1/spaces/{foreignRoot}")
                 })
        {
            Assert.Equal(HttpStatusCode.NotFound, write.StatusCode);
        }

        Assert.Equal("Edificio", (await Json(await other.GetAsync($"/api/v1/spaces/{foreignRoot}"))).GetProperty("name").GetString());
    }

    // --- Modificación y eliminación ---

    [Fact]
    public async Task A_space_is_renamed_and_marked_common()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var area = await SpaceAsync(admin, site, root, "zone", "Planta baja");

        var response = await admin.PutAsJsonAsync($"/api/v1/spaces/{area}", new { name = "SUM", type = "common_area", isCommon = true });
        var body = await Json(response);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(("SUM", "common_area", true, root),
            (body.GetProperty("name").GetString(), body.GetProperty("type").GetString(), body.GetProperty("isCommon").GetBoolean(),
                body.GetProperty("parentId").GetGuid()));
    }

    [Fact]
    public async Task The_type_rule_of_the_root_holds_on_update()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var tower = await SpaceAsync(admin, site, root, "building", "Torre");

        var rootToBuilding = await admin.PutAsJsonAsync($"/api/v1/spaces/{root}", new { name = "Edificio", type = "building" });
        var towerToSite = await admin.PutAsJsonAsync($"/api/v1/spaces/{tower}", new { name = "Torre", type = "site" });

        Assert.Equal(HttpStatusCode.BadRequest, rootToBuilding.StatusCode);
        Assert.True((await Json(rootToBuilding)).GetProperty("errors").TryGetProperty("Type", out _));
        Assert.Equal(HttpStatusCode.BadRequest, towerToSite.StatusCode);
        Assert.True((await Json(towerToSite)).GetProperty("errors").TryGetProperty("Type", out _));
    }

    [Fact]
    public async Task The_root_keeps_the_name_of_its_site_and_only_its_common_flag_changes()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin, "Torre Alvear");
        var root = await RootAsync(admin, site);

        var rename = await admin.PutAsJsonAsync($"/api/v1/spaces/{root}", new { name = "Otro nombre", type = "site" });
        var common = await admin.PutAsJsonAsync($"/api/v1/spaces/{root}", new { name = "Torre Alvear", type = "site", isCommon = true });

        Assert.Equal(HttpStatusCode.BadRequest, rename.StatusCode);
        Assert.Contains("propiedad", (await Json(rename)).GetProperty("errors").GetProperty("Name")[0].GetString());
        Assert.Equal(HttpStatusCode.OK, common.StatusCode);
        var body = await Json(await admin.GetAsync($"/api/v1/spaces/{root}"));
        Assert.Equal(("Torre Alvear", true), (body.GetProperty("name").GetString(), body.GetProperty("isCommon").GetBoolean()));
    }

    [Fact]
    public async Task The_root_is_not_deleted_from_spaces()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);

        var response = await admin.DeleteAsync($"/api/v1/spaces/{root}");

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("space_root_managed", (await Json(response)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/spaces/{root}")).StatusCode);
    }

    [Fact]
    public async Task A_leaf_space_is_deleted()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var tower = await SpaceAsync(admin, site, root, "building", "Torre");

        var response = await admin.DeleteAsync($"/api/v1/spaces/{tower}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/api/v1/spaces/{tower}")).StatusCode);
    }

    [Fact]
    public async Task A_space_with_children_or_access_points_is_kept()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var tower = await SpaceAsync(admin, site, root, "building", "Torre");
        await SpaceAsync(admin, site, tower, "floor", "Piso 1");
        var pool = await SpaceAsync(admin, site, root, "common_area", "Pileta", isCommon: true);
        await AccessPointApiTests.PointAsync(admin, site, "Puerta de la pileta", pool);

        var withChildren = await admin.DeleteAsync($"/api/v1/spaces/{tower}");
        var withPoint = await admin.DeleteAsync($"/api/v1/spaces/{pool}");

        Assert.Equal(HttpStatusCode.Conflict, withChildren.StatusCode);
        Assert.Equal("space_has_dependents", (await Json(withChildren)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Conflict, withPoint.StatusCode);
        Assert.Equal("space_has_dependents", (await Json(withPoint)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/spaces/{tower}")).StatusCode);
    }

    // --- Permisos y alcance por sitio ---

    [Fact]
    public async Task Reading_spaces_without_permission_responds_403()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var resident = await factory.CreateUserAsync(organization, "resident");
        using var client = factory.CreateClientWithToken(resident.Tokens.AccessToken);

        var response = await client.GetAsync($"/api/v1/sites/{site}/spaces");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("permission_denied", (await Json(response)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task A_site_scoped_guard_reads_only_its_site_and_cannot_manage_it()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var siteA = await SiteAsync(admin, "A");
        var siteB = await SiteAsync(admin, "B");
        var rootA = await RootAsync(admin, siteA);
        var rootB = await RootAsync(admin, siteB);
        var guard = await factory.CreateUserAsync(organization, "guard", "site", siteA);
        using var client = factory.CreateClientWithToken(guard.Tokens.AccessToken);

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/v1/sites/{siteA}/spaces")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/v1/spaces/{rootA}")).StatusCode);

        var listB = await client.GetAsync($"/api/v1/sites/{siteB}/spaces");
        var getB = await client.GetAsync($"/api/v1/spaces/{rootB}");
        var missing = await client.GetAsync($"/api/v1/spaces/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, listB.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, getB.StatusCode);
        Assert.Equal(await WithoutPerRequestFields(missing), await WithoutPerRequestFields(getB));

        // Ve el sitio A pero no lo gestiona: 403 (y nada cambia).
        var create = await PostSpaceAsync(client, siteA, new { name = "Torre", type = "building", parentId = rootA });
        var update = await client.PutAsJsonAsync($"/api/v1/spaces/{rootA}", new { name = "Pisado", type = "site" });
        var delete = await client.DeleteAsync($"/api/v1/spaces/{rootA}");
        Assert.All([create, update, delete], r => Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode));
        Assert.Single((await Json(await admin.GetAsync($"/api/v1/sites/{siteA}/spaces"))).EnumerateArray());
        Assert.Equal("A", (await Json(await admin.GetAsync($"/api/v1/spaces/{rootA}"))).GetProperty("name").GetString());
    }

    [Fact]
    public async Task Anonymous_callers_are_rejected()
    {
        using var factory = new NexgateFactory();
        using var anonymous = factory.CreateClient();

        var response = await anonymous.GetAsync($"/api/v1/sites/{Guid.NewGuid()}/spaces");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
