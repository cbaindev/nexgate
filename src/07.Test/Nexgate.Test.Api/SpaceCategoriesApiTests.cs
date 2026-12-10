using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using static Nexgate.Test.Api.SpacesApiTests;

namespace Nexgate.Test.Api;

/// <summary>Categorías del árbol por organización (cambio categorize-space-tree-order, D-50).</summary>
public class SpaceCategoriesApiTests
{
    private static async Task<List<JsonElement>> ListAsync(HttpClient client) =>
        (await Json(await client.GetAsync("/api/v1/space-categories"))).EnumerateArray().ToList();

    [Fact]
    public async Task A_new_organization_gets_the_default_categories()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        await SiteAsync(admin);

        var list = await ListAsync(admin);

        Assert.Equal(["Acceso", "Circulación", "Sector", "Nivel", "Común", "Unidad"], list.Select(c => c.GetProperty("name").GetString()));
        Assert.Equal([1, 2, 3, 4, 5, 6], list.Select(c => c.GetProperty("weight").GetInt32()));
        Assert.Equal(["access", "circulation", "sector", "level", "common", "unit"],
            list.Select(c => c.GetProperty("defaultKey").GetString()));
        Assert.All(list, c => Assert.Equal(0, c.GetProperty("usageCount").GetInt32()));
    }

    [Fact]
    public async Task The_default_category_of_a_type_survives_a_rename()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var sector = (await CategoriesAsync(admin))["Sector"];
        await admin.PutAsJsonAsync($"/api/v1/space-categories/{sector}", new { name = "Sectores", weight = 3 });

        var carPark = await Json(await PostSpaceAsync(admin, site, new { name = "Estacionamiento", type = "car_park", parentId = root }));
        var list = await ListAsync(admin);

        Assert.Equal(sector, carPark.GetProperty("categoryId").GetGuid());
        Assert.Equal(1, list.Single(c => c.GetProperty("id").GetGuid() == sector).GetProperty("usageCount").GetInt32());
    }

    [Fact]
    public async Task Each_organization_sees_only_its_categories()
    {
        using var factory = new NexgateFactory();
        using var other = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        await SiteAsync(other, "Ajeno");
        var foreign = await Json(await other.PostAsJsonAsync("/api/v1/space-categories", new { name = "Ajena", weight = 9 }));
        var foreignId = foreign.GetProperty("id").GetGuid();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        await SiteAsync(admin);

        var list = await ListAsync(admin);
        var update = await admin.PutAsJsonAsync($"/api/v1/space-categories/{foreignId}", new { name = "Mía", weight = 1 });
        var missing = await admin.PutAsJsonAsync($"/api/v1/space-categories/{Guid.NewGuid()}", new { name = "Mía", weight = 1 });
        var delete = await admin.DeleteAsync($"/api/v1/space-categories/{foreignId}");

        Assert.Equal(6, list.Count);
        Assert.DoesNotContain(list, c => c.GetProperty("id").GetGuid() == foreignId);
        Assert.Equal(HttpStatusCode.NotFound, update.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);
        Assert.Equal("Ajena", (await ListAsync(other)).Single(c => c.GetProperty("id").GetGuid() == foreignId).GetProperty("name").GetString());
    }

    [Fact]
    public async Task A_category_is_created_renamed_and_deleted()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        await SiteAsync(admin);

        var created = await admin.PostAsJsonAsync("/api/v1/space-categories", new { name = " Servicios ", weight = 7 });
        var body = await Json(created);
        var id = body.GetProperty("id").GetGuid();
        var updated = await admin.PutAsJsonAsync($"/api/v1/space-categories/{id}", new { name = "Servicios generales", weight = 8 });
        var afterUpdate = await ListAsync(admin);
        var deleted = await admin.DeleteAsync($"/api/v1/space-categories/{id}");

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.Equal(("Servicios", 7, JsonValueKind.Null), (body.GetProperty("name").GetString(), body.GetProperty("weight").GetInt32(),
            body.GetProperty("defaultKey").ValueKind));
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        Assert.Equal("Servicios generales", afterUpdate.Last().GetProperty("name").GetString());
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(6, (await ListAsync(admin)).Count);
    }

    [Fact]
    public async Task Duplicate_names_and_invalid_values_are_rejected()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        await SiteAsync(admin);
        var unit = (await CategoriesAsync(admin))["Unidad"];

        var duplicate = await admin.PostAsJsonAsync("/api/v1/space-categories", new { name = "acceso", weight = 7 });
        var renamed = await admin.PutAsJsonAsync($"/api/v1/space-categories/{unit}", new { name = "NIVEL", weight = 6 });
        var invalid = new[]
        {
            await admin.PostAsJsonAsync("/api/v1/space-categories", new { name = "", weight = 7 }),
            await admin.PostAsJsonAsync("/api/v1/space-categories", new { name = new string('x', 61), weight = 7 }),
            await admin.PostAsJsonAsync("/api/v1/space-categories", new { name = "Servicios", weight = 0 }),
            await admin.PutAsJsonAsync($"/api/v1/space-categories/{unit}", new { name = "Unidad", weight = 100 })
        };

        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);
        Assert.Equal("space_category_name_conflict", (await Json(duplicate)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Conflict, renamed.StatusCode);
        Assert.All(invalid, r => Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode));
        Assert.Equal(["Acceso", "Circulación", "Sector", "Nivel", "Común", "Unidad"],
            (await ListAsync(admin)).Select(c => c.GetProperty("name").GetString()));
    }

    [Fact]
    public async Task Default_categories_and_categories_in_use_are_not_deleted()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var services = (await Json(await admin.PostAsJsonAsync("/api/v1/space-categories", new { name = "Servicios", weight = 7 })))
            .GetProperty("id").GetGuid();
        await PostSpaceAsync(admin, site, new { name = "Sala de máquinas", type = "zone", parentId = root, categoryId = services });

        var inUse = await admin.DeleteAsync($"/api/v1/space-categories/{services}");
        var byDefault = await admin.DeleteAsync($"/api/v1/space-categories/{(await CategoriesAsync(admin))["Acceso"]}");

        Assert.Equal(HttpStatusCode.Conflict, inUse.StatusCode);
        Assert.Equal("space_category_in_use", (await Json(inUse)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Conflict, byDefault.StatusCode);
        Assert.Equal("space_category_default", (await Json(byDefault)).GetProperty("code").GetString());
        Assert.Equal(7, (await ListAsync(admin)).Count);
    }

    [Fact]
    public async Task A_site_administrator_reads_the_categories_but_does_not_manage_them()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var siteAdmin = await factory.CreateUserAsync(organization, "administrator", "site", site);
        using var client = factory.CreateClientWithToken(siteAdmin.Tokens.AccessToken);
        var unit = (await CategoriesAsync(admin))["Unidad"];

        var list = await client.GetAsync("/api/v1/space-categories");
        var create = await client.PostAsJsonAsync("/api/v1/space-categories", new { name = "Servicios", weight = 7 });
        var update = await client.PutAsJsonAsync($"/api/v1/space-categories/{unit}", new { name = "Unidad", weight = 2 });
        var delete = await client.DeleteAsync($"/api/v1/space-categories/{unit}");

        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, create.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, update.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
    }
}
