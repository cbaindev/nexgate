using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Npgsql;
using static Nexgate.Test.Api.SpacesApiTests;

namespace Nexgate.Test.Api;

/// <summary>Padrón global de personas (spec person-registry y los escenarios modificados de subjects).</summary>
public class PeopleApiTests
{
    private static async Task<JsonElement> Json(HttpResponseMessage response) =>
        JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;

    private static async Task<JsonElement> CreatedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await Json(response);
    }

    private static Task<HttpResponseMessage> RegisterAsync(HttpClient client, Guid site, object body) =>
        client.PostAsJsonAsync($"/api/v1/sites/{site}/subjects", body);

    private static async Task<long> CountAsync(string sql, params (string Name, object Value)[] parameters) =>
        await CountAsync(null, sql, parameters);

    private static async Task<long> CountAsync(Guid? organization, string sql, params (string Name, object Value)[] parameters)
    {
        await using var connection = await (await TestDatabase.GetAsync()).OpenAsAppAsync(organization);
        await using var command = new NpgsqlCommand(sql, connection);
        foreach (var (name, value) in parameters)
        {
            command.Parameters.AddWithValue(name, value);
        }

        return Convert.ToInt64(await command.ExecuteScalarAsync());
    }

    /// <summary>Persona vinculada al sujeto. El vínculo tiene RLS forzado: se lee con la organización fijada.</summary>
    private static async Task<Guid> PersonOfAsync(Guid organization, Guid subjectId)
    {
        await using var connection = await (await TestDatabase.GetAsync()).OpenAsAppAsync(organization);
        await using var command = new NpgsqlCommand("SELECT person_id FROM people.subject_link WHERE subject_id = @s", connection);
        command.Parameters.AddWithValue("s", subjectId);
        return (Guid)(await command.ExecuteScalarAsync())!;
    }

    // --- Ficha y validación ---

    [Fact]
    public async Task A_subject_is_registered_with_the_full_record_of_its_person()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var dni = PersonData.NewDni();

        var subject = await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject(dni: dni)));
        var record = await Json(await admin.GetAsync($"/api/v1/subjects/{subject.GetProperty("id").GetGuid()}/person"));

        Assert.Equal(("dni", "AR", dni, "Pérez Gómez", "Ana María"),
            (record.GetProperty("documentType").GetString(), record.GetProperty("issuingCountry").GetString(),
                record.GetProperty("documentNumber").GetString(), record.GetProperty("lastNames").GetString(),
                record.GetProperty("firstNames").GetString()));
        Assert.Equal(("1985-04-12", "F", "AR", "+54 351 555-0101", "ana.perez@ejemplo.test"),
            (record.GetProperty("birthDate").GetString(), record.GetProperty("sex").GetString(), record.GetProperty("nationality").GetString(),
                record.GetProperty("phone").GetString(), record.GetProperty("email").GetString()));
        var address = record.GetProperty("address");
        Assert.Equal(("Av. Colón", "1234", "5", "B", "Córdoba", "Córdoba", "5000", "AR"),
            (address.GetProperty("street").GetString(), address.GetProperty("number").GetString(), address.GetProperty("floor").GetString(),
                address.GetProperty("apartment").GetString(), address.GetProperty("city").GetString(), address.GetProperty("province").GetString(),
                address.GetProperty("postalCode").GetString(), address.GetProperty("country").GetString()));
    }

    [Fact]
    public async Task An_invalid_record_lists_every_invalid_field_without_creating_anything()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var future = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(2).ToString("yyyy-MM-dd");

        var response = await RegisterAsync(admin, site, new
        {
            person = new
            {
                documentType = "dni",
                issuingCountry = "AR",
                documentNumber = "30A12345",
                lastNames = "  ",
                firstNames = "Ana",
                birthDate = future,
                sex = "Z",
                nationality = "QQ",
                phone = "+54 351 555-0101",
                email = "no-es-un-correo",
                address = new { street = "Colón", number = "1", city = "Córdoba", province = "Córdoba", country = "AR" }
            }
        });
        var otherType = await RegisterAsync(admin, site, new
        {
            person = new { documentType = "libreta", issuingCountry = "AR", documentNumber = "1234567" }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await Json(response)).GetProperty("errors").EnumerateObject().Select(p => p.Name).Order().ToArray();
        Assert.Equal(["Person.BirthDate", "Person.DocumentNumber", "Person.Email", "Person.LastNames", "Person.Nationality", "Person.Sex"], errors);
        var body = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("30A12345", body);
        Assert.DoesNotContain("no-es-un-correo", body);
        Assert.Equal(HttpStatusCode.BadRequest, otherType.StatusCode);
        Assert.True((await Json(otherType)).GetProperty("errors").TryGetProperty("Person.DocumentType", out _));
        Assert.Empty((await Json(await admin.GetAsync($"/api/v1/sites/{site}/subjects"))).EnumerateArray());
    }

    [Theory]
    [InlineData("passport", "AAB123456")]
    [InlineData("foreign_id", "X1234567")]
    public async Task Passports_and_foreign_documents_are_accepted(string type, string number)
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var unique = number + PersonData.NewDni()[..4];

        var subject = await CreatedAsync(await RegisterAsync(admin, site,
            new { person = PersonData.Record(dni: unique.ToLowerInvariant(), documentType: type, issuingCountry: "UY") }));

        var person = subject.GetProperty("person");
        Assert.Equal((type, "UY", unique), (person.GetProperty("documentType").GetString(), person.GetProperty("issuingCountry").GetString(),
            person.GetProperty("documentNumber").GetString()));
    }

    // --- Clave única ---

    [Fact]
    public async Task The_same_document_in_two_organizations_is_one_person_and_the_number_is_normalized()
    {
        using var factory = new NexgateFactory();
        var organizationA = await factory.CreateOrganizationAsync();
        var organizationB = await factory.CreateOrganizationAsync();
        using var a = factory.CreateClientFor(organizationA);
        using var b = factory.CreateClientFor(organizationB);
        var siteA = await SiteAsync(a);
        var siteB = await SiteAsync(b);
        var dni = PersonData.NewDni();
        var dotted = $"{dni[..2]}.{dni[2..5]}.{dni[5..]}";

        var first = await CreatedAsync(await RegisterAsync(a, siteA, PersonData.Subject(dni: dotted)));
        var second = await CreatedAsync(await RegisterAsync(b, siteB, PersonData.Subject(dni: dni, firstNames: "Ana")));

        var personA = await PersonOfAsync(organizationA, first.GetProperty("id").GetGuid());
        Assert.Equal(personA, await PersonOfAsync(organizationB, second.GetProperty("id").GetGuid()));
        Assert.Equal(dni, first.GetProperty("person").GetProperty("documentNumber").GetString());
        // El alta de B actualizó la ficha con lo enviado, y A lo ve.
        var seenByA = await Json(await a.GetAsync($"/api/v1/subjects/{first.GetProperty("id").GetGuid()}/person"));
        Assert.Equal("Ana", seenByA.GetProperty("firstNames").GetString());
    }

    [Fact]
    public async Task The_same_number_with_another_type_or_country_is_another_person()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var dni = PersonData.NewDni();

        var asDni = await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject(dni: dni)));
        var asPassport = await CreatedAsync(await RegisterAsync(admin, site, new { person = PersonData.Record(dni, documentType: "passport") }));
        var otherCountry = await CreatedAsync(await RegisterAsync(admin, site, new { person = PersonData.Record(dni, issuingCountry: "PY") }));

        var people = new[] { asDni, asPassport, otherCountry }.Select(s => PersonOfAsync(organization, s.GetProperty("id").GetGuid()));
        Assert.Equal(3, (await Task.WhenAll(people)).Distinct().Count());
    }

    [Fact]
    public async Task The_same_person_twice_in_a_site_is_rejected()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var otherSite = await SiteAsync(admin, "Otro");
        var dni = PersonData.NewDni();
        await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject(dni: dni)));

        var again = await RegisterAsync(admin, site, PersonData.Subject("Otra vez", dni));
        var elsewhere = await RegisterAsync(admin, otherSite, PersonData.Subject(dni: dni));

        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);
        Assert.Equal("person_already_in_site", (await Json(again)).GetProperty("code").GetString());
        Assert.Single((await Json(await admin.GetAsync($"/api/v1/sites/{site}/subjects"))).EnumerateArray());
        Assert.Equal(HttpStatusCode.Created, elsewhere.StatusCode);
    }

    // --- Búsqueda ---

    [Fact]
    public async Task A_person_is_looked_up_by_document_and_the_lookup_is_audited()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var guard = await factory.CreateUserAsync(organization, "guard");
        using var guardClient = factory.CreateClientWithToken(guard.Tokens.AccessToken);
        var otherOrganization = await factory.CreateOrganizationAsync();
        using var other = factory.CreateClientFor(otherOrganization);
        var dni = PersonData.NewDni();
        var subject = await CreatedAsync(await RegisterAsync(other, await SiteAsync(other), PersonData.Subject(dni: dni)));
        var person = await PersonOfAsync(otherOrganization, subject.GetProperty("id").GetGuid());

        var found = await admin.PostAsJsonAsync("/api/v1/people/lookup", new { documentType = "DNI", issuingCountry = "ar", documentNumber = dni });
        var unknown = await admin.PostAsJsonAsync("/api/v1/people/lookup", new { documentType = "dni", issuingCountry = "AR", documentNumber = "1000001" });
        var denied = await guardClient.PostAsJsonAsync("/api/v1/people/lookup", new { documentType = "dni", issuingCountry = "AR", documentNumber = dni });

        Assert.Equal(HttpStatusCode.OK, found.StatusCode);
        var body = await Json(found);
        Assert.Equal("Pérez Gómez", body.GetProperty("lastNames").GetString());
        Assert.DoesNotContain("organization", await found.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, denied.StatusCode);
        Assert.Equal(1, await CountAsync(
            "SELECT count(*) FROM people.audit WHERE person_id = @p AND operation = 'lookup' AND organization_id = @o AND user_id = @u",
            ("p", person), ("o", organization), ("u", factory.Administrator(organization).UserId)));
    }

    [Fact]
    public async Task Too_many_lookups_are_rejected()
    {
        using var factory = new NexgateFactory { LookupPermits = 2 };
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var key = new { documentType = "dni", issuingCountry = "AR", documentNumber = "1000002" };

        await admin.PostAsJsonAsync("/api/v1/people/lookup", key);
        await admin.PostAsJsonAsync("/api/v1/people/lookup", key);
        var third = await admin.PostAsJsonAsync("/api/v1/people/lookup", key);

        Assert.Equal(HttpStatusCode.TooManyRequests, third.StatusCode);
        Assert.Equal("too_many_requests", (await Json(third)).GetProperty("code").GetString());
    }

    // --- Lectura, resumen y corrección ---

    [Fact]
    public async Task The_guard_sees_only_the_name_and_document()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var subject = await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject()));
        var guard = await factory.CreateUserAsync(organization, "guard", "site", site);
        using var guardClient = factory.CreateClientWithToken(guard.Tokens.AccessToken);

        var list = await guardClient.GetAsync($"/api/v1/sites/{site}/subjects");
        var record = await guardClient.GetAsync($"/api/v1/subjects/{subject.GetProperty("id").GetGuid()}/person");

        var text = await list.Content.ReadAsStringAsync();
        var person = (await Json(list))[0].GetProperty("person");
        Assert.Equal(["documentNumber", "documentType", "firstNames", "issuingCountry", "lastNames"],
            person.EnumerateObject().Select(p => p.Name).Order().ToArray());
        foreach (var hidden in new[] { "1985-04-12", "555-0101", "ejemplo.test", "Colón", "birthDate", "nationality" })
        {
            Assert.DoesNotContain(hidden, text);
        }

        Assert.Equal(HttpStatusCode.Forbidden, record.StatusCode);
    }

    [Fact]
    public async Task A_correction_applies_in_every_organization_and_is_audited_without_values()
    {
        using var factory = new NexgateFactory();
        var organizationA = await factory.CreateOrganizationAsync();
        using var a = factory.CreateClientFor(organizationA);
        using var b = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var dni = PersonData.NewDni();
        var inA = (await CreatedAsync(await RegisterAsync(a, await SiteAsync(a), PersonData.Subject(dni: dni)))).GetProperty("id").GetGuid();
        var inB = (await CreatedAsync(await RegisterAsync(b, await SiteAsync(b), PersonData.Subject(dni: dni)))).GetProperty("id").GetGuid();

        var corrected = await a.PutAsJsonAsync($"/api/v1/subjects/{inA}/person", PersonData.Record(dni, phone: "+54 9 351 600-0000"));
        var seenByB = await Json(await b.GetAsync($"/api/v1/subjects/{inB}/person"));

        Assert.Equal(HttpStatusCode.OK, corrected.StatusCode);
        Assert.Equal("+54 9 351 600-0000", seenByB.GetProperty("phone").GetString());
        Assert.Equal(1, await CountAsync(
            "SELECT count(*) FROM people.audit WHERE person_id = @p AND operation = 'correct' AND organization_id = @o AND fields = 'Phone'",
            ("p", await PersonOfAsync(organizationA, inA)), ("o", organizationA)));
        Assert.True(await CountAsync("SELECT count(*) FROM people.audit WHERE person_id = @p AND operation = 'read'", ("p", await PersonOfAsync(organizationA, inA))) >= 1);
    }

    [Fact]
    public async Task Changing_the_document_to_another_persons_key_is_rejected()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var taken = PersonData.NewDni();
        await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject(dni: taken, lastNames: "Otro")));
        var own = PersonData.NewDni();
        var subject = (await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject(dni: own)))).GetProperty("id").GetGuid();

        var response = await admin.PutAsJsonAsync($"/api/v1/subjects/{subject}/person", PersonData.Record(taken));
        var record = await Json(await admin.GetAsync($"/api/v1/subjects/{subject}/person"));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("person_document_in_use", (await Json(response)).GetProperty("code").GetString());
        Assert.Equal(own, record.GetProperty("documentNumber").GetString());
    }

    [Fact]
    public async Task A_person_without_a_subject_in_the_organization_is_not_found()
    {
        using var factory = new NexgateFactory();
        using var other = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var foreign = (await CreatedAsync(await RegisterAsync(other, await SiteAsync(other), PersonData.Subject()))).GetProperty("id").GetGuid();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());

        var read = await admin.GetAsync($"/api/v1/subjects/{foreign}/person");
        var correct = await admin.PutAsJsonAsync($"/api/v1/subjects/{foreign}/person", PersonData.Record());
        var missing = await admin.GetAsync($"/api/v1/subjects/{Guid.NewGuid()}/person");

        Assert.Equal(HttpStatusCode.NotFound, read.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, correct.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
    }

    [Fact]
    public async Task A_subject_from_before_the_registry_is_incomplete_until_its_record_is_completed()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var legacy = Guid.NewGuid();
        await using (var connection = await (await TestDatabase.GetAsync()).OpenAsAppAsync(organization))
        {
            await using var insert = new NpgsqlCommand(
                "INSERT INTO occupancy.subject (id, organization_id, site_id, kind, alias, created_by, created_at, updated_at) " +
                "VALUES (@id, @org, @site, 'anonymous', 'Delivery', @id, now(), now())", connection);
            insert.Parameters.AddWithValue("id", legacy);
            insert.Parameters.AddWithValue("org", organization);
            insert.Parameters.AddWithValue("site", site);
            await insert.ExecuteNonQueryAsync();
        }

        await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject(lastNames: "Zárate")));
        var before = await Json(await admin.GetAsync($"/api/v1/sites/{site}/subjects"));
        var noRecord = await admin.GetAsync($"/api/v1/subjects/{legacy}/person");
        var completed = await admin.PutAsJsonAsync($"/api/v1/subjects/{legacy}/person", PersonData.Record(lastNames: "Acosta"));
        var after = await Json(await admin.GetAsync($"/api/v1/subjects/{legacy}"));

        Assert.Equal(2, before.GetArrayLength());
        Assert.Equal(("Delivery", false), (before[1].GetProperty("alias").GetString(), before[1].GetProperty("recordComplete").GetBoolean()));
        Assert.Equal(JsonValueKind.Null, before[1].GetProperty("person").ValueKind);
        Assert.Equal(HttpStatusCode.NotFound, noRecord.StatusCode);
        Assert.Equal(HttpStatusCode.OK, completed.StatusCode);
        Assert.True(after.GetProperty("recordComplete").GetBoolean());
        Assert.Equal("Acosta", after.GetProperty("person").GetProperty("lastNames").GetString());
    }

    [Fact]
    public async Task Deleting_a_subject_keeps_its_person()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var dni = PersonData.NewDni();
        var subject = (await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject(dni: dni)))).GetProperty("id").GetGuid();
        var person = await PersonOfAsync(organization, subject);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/v1/subjects/{subject}")).StatusCode);

        Assert.Equal(1, await CountAsync("SELECT count(*) FROM people.person WHERE id = @p", ("p", person)));
        Assert.Equal(0, await CountAsync(organization, "SELECT count(*) FROM people.subject_link WHERE subject_id = @s", ("s", subject)));
        Assert.Equal(HttpStatusCode.OK,
            (await admin.PostAsJsonAsync("/api/v1/people/lookup", new { documentType = "dni", issuingCountry = "AR", documentNumber = dni })).StatusCode);
    }

    [Fact]
    public async Task Registering_requires_managing_people_of_the_site()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var site = await SiteAsync(admin);
        var guard = await factory.CreateUserAsync(organization, "guard", "site", site);
        using var guardClient = factory.CreateClientWithToken(guard.Tokens.AccessToken);
        var subject = (await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject()))).GetProperty("id").GetGuid();

        Assert.Equal(HttpStatusCode.Forbidden, (await RegisterAsync(guardClient, site, PersonData.Subject())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await guardClient.PutAsJsonAsync($"/api/v1/subjects/{subject}/person", PersonData.Record())).StatusCode);
    }

    // --- Protección de los datos ---

    [Fact]
    public async Task The_registry_tables_hold_no_personal_data_in_clear_text()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var dni = PersonData.NewDni();
        var subject = (await CreatedAsync(await RegisterAsync(admin, await SiteAsync(admin), PersonData.Subject(dni: dni, lastNames: "Quiroga Lmíster"))))
            .GetProperty("id").GetGuid();
        var person = await PersonOfAsync(organization, subject);

        var dump = new StringBuilder();
        await using (var connection = await (await TestDatabase.GetAsync()).OpenAsAppAsync(organization))
        {
            foreach (var sql in new[]
                     {
                         "SELECT row_to_json(p)::text FROM people.person p WHERE id = @p",
                         "SELECT coalesce(string_agg(row_to_json(a)::text, ' '), '') FROM people.audit a WHERE person_id = @p",
                         "SELECT encode(record, 'escape') FROM people.person WHERE id = @p",
                         "SELECT row_to_json(s)::text FROM occupancy.subject s WHERE id = @s",
                         "SELECT row_to_json(l)::text FROM people.subject_link l WHERE subject_id = @s"
                     })
            {
                await using var command = new NpgsqlCommand(sql, connection);
                command.Parameters.AddWithValue("p", person);
                command.Parameters.AddWithValue("s", subject);
                dump.Append(await command.ExecuteScalarAsync()).Append('\n');
            }
        }

        var text = dump.ToString();
        Assert.Contains(subject.ToString(), text);
        foreach (var value in new[] { dni, "Quiroga", "Ana María", "1985-04-12", "555-0101", "ejemplo.test", "Colón", "5000" })
        {
            Assert.DoesNotContain(value, text);
        }
    }

    [Fact]
    public async Task Registrations_lookups_reads_and_corrections_leave_no_personal_data_in_the_logs()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var site = await SiteAsync(admin);
        var dni = PersonData.NewDni();

        var subject = (await CreatedAsync(await RegisterAsync(admin, site, PersonData.Subject(dni: dni, lastNames: "Ibarguren")))).GetProperty("id").GetGuid();
        await admin.PostAsJsonAsync("/api/v1/people/lookup", new { documentType = "dni", issuingCountry = "AR", documentNumber = dni });
        await admin.GetAsync($"/api/v1/subjects/{subject}/person");
        await admin.PutAsJsonAsync($"/api/v1/subjects/{subject}/person", PersonData.Record(dni, lastNames: "Ibarguren", phone: "+54 11 4444-9999"));
        await RegisterAsync(admin, site, new { person = PersonData.Record("12A45", lastNames: "Ibarguren") });

        var text = string.Join("\n", factory.Logs.Entries.Select(e => e.AllText));
        Assert.NotEmpty(factory.Logs.Entries);
        foreach (var value in new[] { dni, "Ibarguren", "Ana María", "1985-04-12", "555-0101", "4444-9999", "ejemplo.test", "Colón", "12A45" })
        {
            Assert.DoesNotContain(value, text);
        }
    }
}
