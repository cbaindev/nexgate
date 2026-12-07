using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using static Nexgate.Test.Api.SpacesApiTests;

namespace Nexgate.Test.Api;

/// <summary>Reservas de espacios comunes (add-common-space-reservations y refine-reservation-requests, D-43, D-44 y D-46).</summary>
public class ReservationsApiTests
{
    private sealed record Building(Guid Site, Guid Root, Guid Sum, Guid SumDoor, Guid Group, Guid Holder, Guid Member, Guid Guest, Guid Outsider);

    // La propiedad está en Córdoba (UTC-3). Una franja de dos horas en tres días, desde las 18: futura para el reloj real de la API.
    private static readonly TimeSpan SiteOffset = TimeSpan.FromHours(-3);
    private static readonly DateOnly Day = DateOnly.FromDateTime(DateTime.UtcNow.Add(SiteOffset)).AddDays(3);
    private static readonly DateTimeOffset Start = At(Day, 18);
    private static readonly DateTimeOffset End = Start.AddHours(2);

    private static DateTimeOffset At(DateOnly day, int hour) => new(day.ToDateTime(new TimeOnly(hour, 0)), SiteOffset);

    /// <summary>Configuración de reserva: por omisión, por horas, como mucho 8 y todo el día.</summary>
    private static object Rules(string scope, string unit = "hours", int max = 8, string? opensAt = "00:00", string? closesAt = "00:00") =>
        new { required = true, scope, unit, maxQuantity = max, opensAt, closesAt };

    private static async Task<Building> BuildingAsync(HttpClient admin, string scope = "guests")
    {
        var site = await SiteAsync(admin);
        var root = await RootAsync(admin, site);
        var sum = await SpaceAsync(admin, site, root, "common_area", "SUM", isCommon: true);
        var door = await AccessPointApiTests.PointAsync(admin, site, "Puerta SUM", sum);
        var holder = await SubjectAsync(admin, site, "García");
        var member = await SubjectAsync(admin, site, "López");
        var guest = await SubjectAsync(admin, site, "Ruiz");
        var outsider = await SubjectAsync(admin, site, "Pérez");
        var unit5B = await SpaceAsync(admin, site, root, "unit", "5B");
        var group = (await Json(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/groups", new { holderSubjectId = holder, spaceId = unit5B })))
            .GetProperty("id").GetGuid();
        await admin.PostAsJsonAsync($"/api/v1/groups/{group}/members", new { subjectId = member });
        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/v1/spaces/{sum}/reservation", Rules(scope))).StatusCode);
        foreach (var (subject, card) in new[] { (holder, "CARD-GARCIA"), (member, "CARD-LOPEZ"), (guest, "CARD-RUIZ"), (outsider, "CARD-PEREZ") })
        {
            await admin.PostAsJsonAsync($"/api/v1/sites/{site}/credentials", new { subjectId = subject, type = "card", value = card });
        }

        return new Building(site, root, sum, door, group, holder, member, guest, outsider);
    }

    private static async Task<Guid> SubjectAsync(HttpClient admin, Guid site, string lastNames) =>
        (await Json(await admin.PostAsJsonAsync($"/api/v1/sites/{site}/subjects", PersonData.Subject(lastNames: lastNames)))).GetProperty("id").GetGuid();

    private static Task<HttpResponseMessage> RequestAsync(HttpClient admin, Building b, int? startHour = 18, int quantity = 2,
        DateOnly? date = null, Guid? requestedBy = null, Guid? unitId = null, Guid? space = null) =>
        admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/reservations",
            new { spaceId = space ?? b.Sum, requestedBy = requestedBy ?? b.Holder, unitId, date = date ?? Day, startHour, quantity });

    private static async Task<Guid> ReservationAsync(HttpClient admin, Building b, int startHour = 18, int quantity = 2)
    {
        var response = await RequestAsync(admin, b, startHour, quantity);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await Json(response)).GetProperty("id").GetGuid();
    }

    private static Task<HttpResponseMessage> PostAsync(HttpClient admin, Guid reservation, string action, object? body = null) =>
        admin.PostAsJsonAsync($"/api/v1/reservations/{reservation}/{action}", body ?? new { });

    private static async Task<(string Decision, string Reason)> SimulateAsync(HttpClient admin, Guid door, string card, DateTimeOffset at)
    {
        var json = await Json(await admin.PostAsJsonAsync($"/api/v1/access-points/{door}/simulations",
            new { credentialType = "card", credentialValue = card, at }));
        return (json.GetProperty("decision").GetString()!, json.GetProperty("reason").GetString()!);
    }

    private static async Task<List<JsonElement>> GrantsOf(HttpClient admin, Guid site, Guid subject) =>
        (await Json(await admin.GetAsync($"/api/v1/sites/{site}/grants?subjectId={subject}"))).EnumerateArray().ToList();

    [Fact]
    public async Task A_common_space_is_configured_to_require_a_reservation_and_a_non_common_one_is_rejected()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin, "everyone");
        var floor = await SpaceAsync(admin, b.Site, b.Root, "floor", "Piso 1");

        var space = await Json(await admin.GetAsync($"/api/v1/spaces/{b.Sum}"));
        var notCommon = await admin.PutAsJsonAsync($"/api/v1/spaces/{floor}/reservation", Rules("guests"));
        var badScope = await admin.PutAsJsonAsync($"/api/v1/spaces/{b.Sum}/reservation", Rules("nobody"));

        Assert.Equal((true, "everyone"), (space.GetProperty("reservationRequired").GetBoolean(), space.GetProperty("reservationScope").GetString()));
        Assert.Equal(HttpStatusCode.BadRequest, notCommon.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, badScope.StatusCode);
    }

    [Fact]
    public async Task A_reservation_is_requested_pending_and_only_in_a_space_that_requires_it()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var pool = await SpaceAsync(admin, b.Site, b.Root, "common_area", "Pileta", isCommon: true);

        var created = await Json(await RequestAsync(admin, b));
        var noReservation = await RequestAsync(admin, b, space: pool);
        var notMember = await RequestAsync(admin, b, requestedBy: b.Outsider);
        var tooLong = await RequestAsync(admin, b, quantity: 9);
        var past = await RequestAsync(admin, b, date: Day.AddDays(-5));

        Assert.Equal(("pending", b.Holder, b.Group), (created.GetProperty("status").GetString(), created.GetProperty("requestedBy").GetGuid(),
            created.GetProperty("unitId").GetGuid()));
        Assert.Equal((Start, End), (created.GetProperty("startsAt").GetDateTimeOffset(), created.GetProperty("endsAt").GetDateTimeOffset()));
        Assert.Equal(HttpStatusCode.BadRequest, noReservation.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, notMember.StatusCode);
        Assert.Equal("requester_without_unit", (await Json(notMember)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, tooLong.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, past.StatusCode);
        Assert.Single((await Json(await admin.GetAsync($"/api/v1/sites/{b.Site}/reservations?spaceId={b.Sum}"))).EnumerateArray());
    }

    [Fact]
    public async Task An_approved_reservation_gives_its_guests_access_only_during_the_slot()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var reservation = await ReservationAsync(admin, b);
        await PostAsync(admin, reservation, "guests", new { subjectId = b.Guest });

        Assert.Equal(("deny", "no_permission"), await SimulateAsync(admin, b.SumDoor, "CARD-RUIZ", Start.AddMinutes(30)));

        var approved = await Json(await PostAsync(admin, reservation, "approval"));

        Assert.Equal("approved", approved.GetProperty("status").GetString());
        Assert.Equal(("allow", "allowed"), await SimulateAsync(admin, b.SumDoor, "CARD-RUIZ", Start.AddMinutes(30)));
        Assert.Equal("deny", (await SimulateAsync(admin, b.SumDoor, "CARD-RUIZ", End.AddMinutes(30))).Decision);
        Assert.Equal("deny", (await SimulateAsync(admin, b.SumDoor, "CARD-LOPEZ", Start.AddMinutes(30))).Decision);
        var grant = Assert.Single(await GrantsOf(admin, b.Site, b.Guest));
        Assert.Equal("reservation", grant.GetProperty("origin").GetString());
    }

    [Fact]
    public async Task With_scope_everyone_the_members_of_the_group_enter_too()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin, "everyone");
        var reservation = await ReservationAsync(admin, b);
        await PostAsync(admin, reservation, "approval");

        Assert.Equal(("allow", "allowed"), await SimulateAsync(admin, b.SumDoor, "CARD-LOPEZ", Start.AddMinutes(30)));
        Assert.Equal(("allow", "allowed"), await SimulateAsync(admin, b.SumDoor, "CARD-GARCIA", Start.AddMinutes(30)));
        Assert.Equal("deny", (await SimulateAsync(admin, b.SumDoor, "CARD-PEREZ", Start.AddMinutes(30))).Decision);
    }

    [Fact]
    public async Task Approving_a_reservation_that_overlaps_another_approved_one_is_a_conflict()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var first = await ReservationAsync(admin, b);
        var second = await ReservationAsync(admin, b, 19, 2);
        var after = await ReservationAsync(admin, b, 20, 1);
        await PostAsync(admin, first, "approval");

        var overlap = await PostAsync(admin, second, "approval");
        var adjacent = await PostAsync(admin, after, "approval");

        Assert.Equal(HttpStatusCode.Conflict, overlap.StatusCode);
        Assert.Equal("reservation_overlap", (await Json(overlap)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.OK, adjacent.StatusCode);
    }

    [Fact]
    public async Task Rejecting_keeps_the_note_and_an_invalid_transition_is_a_conflict()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var reservation = await ReservationAsync(admin, b);

        var rejected = await Json(await PostAsync(admin, reservation, "rejection", new { note = "El SUM está en obra" }));
        var approve = await PostAsync(admin, reservation, "approval");

        Assert.Equal(("rejected", "El SUM está en obra"), (rejected.GetProperty("status").GetString(), rejected.GetProperty("decisionNote").GetString()));
        Assert.Equal(HttpStatusCode.Conflict, approve.StatusCode);
        Assert.Equal("reservation_state", (await Json(approve)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task Cancelling_or_removing_the_guest_takes_the_access_away()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var reservation = await ReservationAsync(admin, b);
        await PostAsync(admin, reservation, "guests", new { subjectId = b.Guest });
        await PostAsync(admin, reservation, "guests", new { subjectId = b.Outsider });
        await PostAsync(admin, reservation, "approval");

        var duplicate = await PostAsync(admin, reservation, "guests", new { subjectId = b.Guest });
        Assert.Equal(HttpStatusCode.OK, (await admin.DeleteAsync($"/api/v1/reservations/{reservation}/guests/{b.Outsider}")).StatusCode);

        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);
        Assert.Empty(await GrantsOf(admin, b.Site, b.Outsider));
        Assert.Single(await GrantsOf(admin, b.Site, b.Guest));

        var cancelled = await Json(await PostAsync(admin, reservation, "cancellation"));

        Assert.Equal("cancelled", cancelled.GetProperty("status").GetString());
        Assert.Empty(await GrantsOf(admin, b.Site, b.Guest));
        Assert.Equal("deny", (await SimulateAsync(admin, b.SumDoor, "CARD-RUIZ", Start.AddMinutes(30))).Decision);
    }

    [Fact]
    public async Task A_reservation_grant_is_not_deleted_by_hand()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var reservation = await ReservationAsync(admin, b);
        await PostAsync(admin, reservation, "guests", new { subjectId = b.Guest });
        await PostAsync(admin, reservation, "approval");

        var grant = Assert.Single(await GrantsOf(admin, b.Site, b.Guest)).GetProperty("id").GetGuid();
        var delete = await admin.DeleteAsync($"/api/v1/grants/{grant}");

        Assert.Equal(HttpStatusCode.BadRequest, delete.StatusCode);
        Assert.Single(await GrantsOf(admin, b.Site, b.Guest));
    }

    [Fact]
    public async Task Manual_allow_grants_follow_the_scope_and_a_deny_is_always_accepted()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);

        var toOutsider = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/grants", new { subjectId = b.Outsider, targetType = "space", targetId = b.Sum, effect = "allow" });
        var toDoor = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/grants", new { subjectId = b.Outsider, targetType = "access_point", targetId = b.SumDoor, effect = "allow" });
        var toMember = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/grants", new { subjectId = b.Member, targetType = "space", targetId = b.Sum, effect = "allow" });
        var deny = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/grants", new { subjectId = b.Outsider, targetType = "space", targetId = b.Sum, effect = "deny" });
        await admin.PutAsJsonAsync($"/api/v1/spaces/{b.Sum}/reservation", Rules("everyone"));
        var everyone = await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/grants", new { subjectId = b.Holder, targetType = "space", targetId = b.Sum, effect = "allow" });

        Assert.Equal(HttpStatusCode.BadRequest, toOutsider.StatusCode);
        Assert.Equal("reservation_required", (await Json(toOutsider)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, toDoor.StatusCode);
        Assert.Equal(HttpStatusCode.Created, toMember.StatusCode);
        Assert.Equal(HttpStatusCode.Created, deny.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, everyone.StatusCode);
        // Con alcance everyone, el permiso manual previo del integrante deja de abrir la puerta.
        Assert.Equal("deny", (await SimulateAsync(admin, b.SumDoor, "CARD-LOPEZ", Start.AddMinutes(30))).Decision);
    }

    [Fact]
    public async Task A_grant_that_existed_before_the_space_required_reservation_no_longer_opens_its_door()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        await admin.PutAsJsonAsync($"/api/v1/spaces/{b.Sum}/reservation", new { required = false });
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/grants",
            new { subjectId = b.Outsider, targetType = "space", targetId = b.Sum, effect = "allow" })).StatusCode);
        Assert.Equal("allow", (await SimulateAsync(admin, b.SumDoor, "CARD-PEREZ", Start)).Decision);

        await admin.PutAsJsonAsync($"/api/v1/spaces/{b.Sum}/reservation", Rules("guests"));

        Assert.Equal("deny", (await SimulateAsync(admin, b.SumDoor, "CARD-PEREZ", Start)).Decision);
    }

    [Fact]
    public async Task Groups_and_spaces_with_reservations_are_kept_in_use()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        await ReservationAsync(admin, b);

        Assert.Equal(HttpStatusCode.Conflict, (await admin.DeleteAsync($"/api/v1/groups/{b.Group}")).StatusCode);
        var occupancy = (await Json(await admin.GetAsync($"/api/v1/groups/{b.Group}"))).GetProperty("occupancies")[0].GetProperty("id").GetGuid();
        var lastSpace = await admin.DeleteAsync($"/api/v1/groups/{b.Group}/occupancies/{occupancy}");
        Assert.Equal(HttpStatusCode.Conflict, lastSpace.StatusCode);
        Assert.Equal("unit_in_use", (await Json(lastSpace)).GetProperty("code").GetString());
        await admin.DeleteAsync($"/api/v1/access-points/{b.SumDoor}");
        Assert.Equal(HttpStatusCode.Conflict, (await admin.DeleteAsync($"/api/v1/spaces/{b.Sum}")).StatusCode);
    }

    [Fact]
    public async Task The_migrate_repair_republishes_the_access_of_every_approved_reservation()
    {
        using var factory = new NexgateFactory();
        var organization = await factory.CreateOrganizationAsync();
        using var admin = factory.CreateClientFor(organization);
        var b = await BuildingAsync(admin);
        var reservation = await ReservationAsync(admin, b);
        await PostAsync(admin, reservation, "guests", new { subjectId = b.Guest });
        await PostAsync(admin, reservation, "approval");
        var grant = Assert.Single(await GrantsOf(admin, b.Site, b.Guest)).GetProperty("id").GetGuid();
        var db = await TestDatabase.GetAsync();
        await using (var connection = await db.OpenAsAppAsync(organization))
        await using (var delete = new Npgsql.NpgsqlCommand("DELETE FROM access.grant WHERE id = @id", connection))
        {
            delete.Parameters.AddWithValue("id", grant);
            Assert.Equal(1, await delete.ExecuteNonQueryAsync());
        }

        await Microsoft.Extensions.DependencyInjection.ActivatorUtilities
            .CreateInstance<Nexgate.Api.Rest.Commands.ReservationAccessRepair>(factory.Services).RunAsync();

        Assert.Single(await GrantsOf(admin, b.Site, b.Guest));
    }

    [Fact]
    public async Task The_space_rules_set_the_slot_by_hours_within_its_schedule()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);

        var set = await admin.PutAsJsonAsync($"/api/v1/spaces/{b.Sum}/reservation", Rules("guests", "hours", 8, "10:00", "02:00"));
        var space = await Json(set);
        var created = await Json(await RequestAsync(admin, b, 20, 6));
        var outside = await RequestAsync(admin, b, 23, 4);
        var beforeOpening = await RequestAsync(admin, b, 9, 1);
        var aboveMax = await RequestAsync(admin, b, 10, 9);

        Assert.Equal(HttpStatusCode.OK, set.StatusCode);
        Assert.Equal(("hours", 8, "10:00:00", "02:00:00"), (space.GetProperty("reservationUnit").GetString(), space.GetProperty("reservationMax").GetInt32(),
            space.GetProperty("reservationOpensAt").GetString(), space.GetProperty("reservationClosesAt").GetString()));
        Assert.Equal((At(Day, 20), At(Day.AddDays(1), 2)),
            (created.GetProperty("startsAt").GetDateTimeOffset(), created.GetProperty("endsAt").GetDateTimeOffset()));
        Assert.Equal(HttpStatusCode.BadRequest, outside.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, beforeOpening.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, aboveMax.StatusCode);
    }

    [Fact]
    public async Task By_days_the_reservation_goes_from_midnight_to_midnight()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var quincho = await SpaceAsync(admin, b.Site, b.Root, "common_area", "Quincho", isCommon: true);
        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/v1/spaces/{quincho}/reservation",
            Rules("guests", "days", 2, null, null))).StatusCode);

        var created = await Json(await RequestAsync(admin, b, null, 2, space: quincho));
        var tooLong = await RequestAsync(admin, b, null, 3, space: quincho);

        Assert.Equal((At(Day, 0), At(Day.AddDays(2), 0)),
            (created.GetProperty("startsAt").GetDateTimeOffset(), created.GetProperty("endsAt").GetDateTimeOffset()));
        Assert.Equal(HttpStatusCode.BadRequest, tooLong.StatusCode);
    }

    [Fact]
    public async Task Invalid_time_rules_are_rejected_and_nothing_changes()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);

        var thirtyHours = await admin.PutAsJsonAsync($"/api/v1/spaces/{b.Sum}/reservation", Rules("guests", "hours", 30));
        var withoutEnd = await admin.PutAsJsonAsync($"/api/v1/spaces/{b.Sum}/reservation", Rules("guests", "hours", 8, "10:00", null));
        var withoutUnit = await admin.PutAsJsonAsync($"/api/v1/spaces/{b.Sum}/reservation", new { required = true, scope = "guests" });
        var space = await Json(await admin.GetAsync($"/api/v1/spaces/{b.Sum}"));

        Assert.Equal(HttpStatusCode.BadRequest, thirtyHours.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, withoutEnd.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, withoutUnit.StatusCode);
        Assert.Equal(8, space.GetProperty("reservationMax").GetInt32());
    }

    [Fact]
    public async Task A_person_in_several_groups_chooses_one_of_them()
    {
        using var factory = new NexgateFactory();
        using var admin = factory.CreateClientFor(await factory.CreateOrganizationAsync());
        var b = await BuildingAsync(admin);
        var officeSpace = await SpaceAsync(admin, b.Site, b.Root, "unit", "Oficina 1");
        var office = (await Json(await admin.PostAsJsonAsync($"/api/v1/sites/{b.Site}/groups",
            new { holderSubjectId = b.Member, spaceId = officeSpace }))).GetProperty("id").GetGuid();

        var withoutChoice = await RequestAsync(admin, b, requestedBy: b.Member);
        var chosen = await Json(await RequestAsync(admin, b, requestedBy: b.Member, unitId: office));
        var notTheirs = await RequestAsync(admin, b, requestedBy: b.Holder, unitId: office);

        Assert.Equal(HttpStatusCode.BadRequest, withoutChoice.StatusCode);
        Assert.Equal("unit_required", (await Json(withoutChoice)).GetProperty("code").GetString());
        Assert.Equal(office, chosen.GetProperty("unitId").GetGuid());
        Assert.Equal(HttpStatusCode.BadRequest, notTheirs.StatusCode);
    }
}
