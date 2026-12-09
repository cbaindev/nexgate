using Nexgate.Domain.Spaces;
using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Test.Api;

/// <summary>Reglas del árbol de espacios y de los puntos de acceso, sin base de datos.</summary>
public class SpacesUnitTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 22, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid SiteId = Guid.NewGuid();

    private static Space Root(Guid? site = null) => Space.CreateRoot(site ?? SiteId, "Edificio", Now);

    [Fact]
    public void The_root_has_depth_zero_and_its_own_label_as_path()
    {
        var root = Root();

        Assert.True(root.IsRoot);
        Assert.Equal(0, root.Depth);
        Assert.Equal(Space.Label(root.Id), root.Path);
        Assert.Equal([root.Id], root.PathIds);
    }

    [Fact]
    public void A_child_extends_the_path_of_its_parent()
    {
        var root = Root();
        var tower = Space.Create(SiteId, root, SpaceType.Building, "Torre A", false, Now);
        var floor = Space.Create(SiteId, tower, SpaceType.Floor, "Piso 5", false, Now);

        Assert.Equal(2, floor.Depth);
        Assert.Equal(tower.Id, floor.ParentId);
        Assert.Equal([root.Id, tower.Id, floor.Id], floor.PathIds);
    }

    [Fact]
    public void Only_the_root_has_the_site_type()
    {
        var root = Root();

        Assert.Equal(SpaceType.Site, root.Type);
        var error = Assert.Throws<DomainValidationException>(() => Space.Create(SiteId, root, SpaceType.Site, "X", false, Now));
        Assert.Equal("Type", error.Field);
    }

    [Fact]
    public void A_parent_of_another_site_is_rejected()
    {
        var error = Assert.Throws<DomainValidationException>(() =>
            Space.Create(SiteId, Root(Guid.NewGuid()), SpaceType.Building, "Torre", false, Now));

        Assert.Equal("ParentId", error.Field);
    }

    [Fact]
    public void The_tree_cannot_be_deeper_than_the_limit()
    {
        var current = Root();
        for (var depth = 1; depth <= SpaceLimits.MaxDepth; depth++)
        {
            current = Space.Create(SiteId, current, SpaceType.Zone, $"Nivel {depth}", false, Now);
        }

        Assert.Equal(SpaceLimits.MaxDepth, current.Depth);
        var error = Assert.Throws<DomainValidationException>(() => Space.Create(SiteId, current, SpaceType.Zone, "Demasiado", false, Now));
        Assert.Equal("ParentId", error.Field);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void A_name_is_required(string? name)
    {
        var error = Assert.Throws<DomainValidationException>(() => Space.Create(SiteId, Root(), SpaceType.Building, name!, false, Now));
        Assert.Equal("Name", error.Field);
    }

    [Fact]
    public void Updating_keeps_the_type_rule_of_the_root()
    {
        var root = Root();
        var tower = Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now);

        Assert.Equal("Type", Assert.Throws<DomainValidationException>(() => root.Update("Edificio", SpaceType.Building, false, Now)).Field);
        Assert.Equal("Name", Assert.Throws<DomainValidationException>(() => root.Update("Otro nombre", SpaceType.Site, false, Now)).Field);

        root.Update(" Edificio ", SpaceType.Site, true, Now);
        Assert.Equal(("Edificio", true), (root.Name, root.IsCommon));
        Assert.Equal("Type", Assert.Throws<DomainValidationException>(() => tower.Update("Torre", SpaceType.Site, false, Now)).Field);

        tower.Update(" Torre Norte ", SpaceType.Zone, true, Now);
        Assert.Equal(("Torre Norte", SpaceType.Zone, true), (tower.Name, tower.Type, tower.IsCommon));
    }

    [Fact]
    public void The_root_takes_the_name_of_its_site_and_only_the_root_does()
    {
        var root = Root();
        var tower = Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now);

        root.RenameRoot(" Torre Alvear ", Now);

        Assert.Equal("Torre Alvear", root.Name);
        Assert.Throws<InvalidOperationException>(() => tower.RenameRoot("Otra", Now));
    }

    [Fact]
    public void Tree_order_puts_each_space_after_its_parent_and_siblings_by_weight_and_name()
    {
        var root = Root();
        var towerB = Space.Create(SiteId, root, SpaceType.Building, "Torre B", false, Now);
        var towerA = Space.Create(SiteId, root, SpaceType.Building, "torre a", false, Now);
        var floor2 = Space.Create(SiteId, towerA, SpaceType.Floor, "Piso 2", false, Now);
        var floor1 = Space.Create(SiteId, towerA, SpaceType.Floor, "Piso 1", false, Now);
        var pool = Space.Create(SiteId, root, SpaceType.CommonArea, "Pileta", true, Now);

        var ordered = Space.InTreeOrder([floor2, pool, towerB, floor1, root, towerA]);

        // Torres (3) antes que el área común (5), D-49; a igual peso, por nombre.
        Assert.Equal([root.Id, towerA.Id, floor1.Id, floor2.Id, towerB.Id, pool.Id], ordered.Select(s => s.Id));
    }

    // --- Peso (D-49) ---

    [Fact]
    public void Weights_default_to_the_type_and_the_root_weighs_zero()
    {
        var root = Root();

        Assert.Equal(0, root.SortWeight);
        Assert.Equal(3, Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now).SortWeight);
        Assert.Equal(3, Space.Create(SiteId, root, SpaceType.Lot, "Lote", false, Now).SortWeight);
        Assert.Equal(4, Space.Create(SiteId, root, SpaceType.Floor, "Piso", false, Now).SortWeight);
        Assert.Equal(4, Space.Create(SiteId, root, SpaceType.Parking, "Cochera", false, Now).SortWeight);
        Assert.Equal(5, Space.Create(SiteId, root, SpaceType.Unit, "5B", false, Now).SortWeight);
        Assert.Equal(5, Space.Create(SiteId, root, SpaceType.CommonArea, "SUM", true, Now).SortWeight);
        Assert.Equal(6, Space.Create(SiteId, root, SpaceType.Zone, "Zona", false, Now).SortWeight);
        foreach (var type in new[] { AccessPointType.Door, AccessPointType.Gate, AccessPointType.Barrier, AccessPointType.Turnstile })
        {
            Assert.Equal(1, AccessPoint.Create(SiteId, "P", type, root, null, FailMode.FailSecure, Now).SortWeight);
        }

        Assert.Equal(2, AccessPoint.Create(SiteId, "A", AccessPointType.Elevator, root, null, FailMode.FailSafe, Now).SortWeight);
    }

    [Fact]
    public void An_explicit_weight_is_kept_when_the_type_changes()
    {
        var root = Root();
        var space = Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now, weight: 7);
        var point = AccessPoint.Create(SiteId, "Ascensor", AccessPointType.Elevator, root, null, FailMode.FailSafe, Now, weight: 9);

        space.Update("Torre", SpaceType.Zone, false, Now);
        point.Update("Ascensor", AccessPointType.Door, root, null, FailMode.FailSafe, Now);

        Assert.Equal(7, space.SortWeight);
        Assert.Equal(9, point.SortWeight);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(100)]
    public void A_weight_out_of_range_is_rejected(int weight)
    {
        var root = Root();
        var space = Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now);
        var point = AccessPoint.Create(SiteId, "Puerta", AccessPointType.Door, root, null, FailMode.FailSafe, Now);

        Assert.Equal("Weight", Assert.Throws<DomainValidationException>(() =>
            Space.Create(SiteId, root, SpaceType.Floor, "Piso", false, Now, weight)).Field);
        Assert.Equal("Weight", Assert.Throws<DomainValidationException>(() => space.Update("Torre", SpaceType.Building, false, Now, weight)).Field);
        Assert.Equal("Weight", Assert.Throws<DomainValidationException>(() =>
            AccessPoint.Create(SiteId, "Otra", AccessPointType.Door, root, null, FailMode.FailSafe, Now, weight)).Field);
        Assert.Equal("Weight", Assert.Throws<DomainValidationException>(() =>
            point.Update("Puerta", AccessPointType.Door, root, null, FailMode.FailSafe, Now, weight)).Field);
        Assert.Equal(3, space.SortWeight);
        Assert.Equal(1, point.SortWeight);
    }

    [Fact]
    public void The_root_weight_cannot_change()
    {
        var root = Root();

        root.Update("Edificio", SpaceType.Site, true, Now, 0);
        var error = Assert.Throws<DomainValidationException>(() => root.Update("Edificio", SpaceType.Site, false, Now, 1));

        Assert.Equal("Weight", error.Field);
        Assert.Equal(0, root.SortWeight);
    }

    [Fact]
    public void An_access_point_cannot_enter_from_its_own_target()
    {
        var root = Root();

        var error = Assert.Throws<DomainValidationException>(() =>
            AccessPoint.Create(SiteId, "Portón", AccessPointType.Gate, root, root, FailMode.FailSecure, Now));

        Assert.Equal("FromSpaceId", error.Field);
    }

    [Fact]
    public void An_access_point_needs_spaces_of_its_site()
    {
        var foreign = Root(Guid.NewGuid());
        var root = Root();

        Assert.Equal("ToSpaceId", Assert.Throws<DomainValidationException>(() =>
            AccessPoint.Create(SiteId, "Portón", AccessPointType.Gate, foreign, null, FailMode.FailSafe, Now)).Field);
        Assert.Equal("FromSpaceId", Assert.Throws<DomainValidationException>(() =>
            AccessPoint.Create(SiteId, "Portón", AccessPointType.Gate, root, foreign, FailMode.FailSafe, Now)).Field);
    }

    [Fact]
    public void Public_names_round_trip()
    {
        foreach (var name in SpaceTypeNames.All)
        {
            Assert.True(SpaceNames.TryParseSpaceType(name, out var type));
            Assert.Equal(name, SpaceNames.ToName(type));
        }

        foreach (var name in AccessPointTypeNames.All)
        {
            Assert.True(SpaceNames.TryParseAccessPointType(name, out var type));
            Assert.Equal(name, SpaceNames.ToName(type));
        }

        foreach (var name in FailModeNames.All)
        {
            Assert.True(SpaceNames.TryParseFailMode(name, out var mode));
            Assert.Equal(name, SpaceNames.ToName(mode));
        }

        Assert.False(SpaceNames.TryParseFailMode(null, out _));
    }

    private static Space CommonSpace() => Space.Create(SiteId, Root(), SpaceType.CommonArea, "SUM", true, Now);

    [Fact]
    public void The_time_rules_of_a_reservation_keep_their_limits()
    {
        var sum = CommonSpace();
        sum.SetReservation(true, "guests", "hours", 8, new TimeOnly(10, 0), new TimeOnly(2, 0), Now);

        Assert.Equal(("hours", 8, new TimeOnly(10, 0), new TimeOnly(2, 0)),
            (sum.ReservationUnit, sum.ReservationMax, sum.ReservationOpensAt!.Value, sum.ReservationClosesAt!.Value));
        Assert.Equal("MaxQuantity", Assert.Throws<DomainValidationException>(() =>
            sum.SetReservation(true, "guests", "hours", 25, new TimeOnly(10, 0), new TimeOnly(2, 0), Now)).Field);
        Assert.Equal("MaxQuantity", Assert.Throws<DomainValidationException>(() =>
            sum.SetReservation(true, "guests", "days", 31, null, null, Now)).Field);
        Assert.Equal("MaxQuantity", Assert.Throws<DomainValidationException>(() =>
            sum.SetReservation(true, "guests", "hours", 0, new TimeOnly(10, 0), new TimeOnly(2, 0), Now)).Field);
        Assert.Equal("ClosesAt", Assert.Throws<DomainValidationException>(() =>
            sum.SetReservation(true, "guests", "hours", 8, new TimeOnly(10, 0), null, Now)).Field);
        Assert.Equal("OpensAt", Assert.Throws<DomainValidationException>(() =>
            sum.SetReservation(true, "guests", "hours", 8, new TimeOnly(10, 30), new TimeOnly(2, 0), Now)).Field);
        Assert.Equal("OpensAt", Assert.Throws<DomainValidationException>(() =>
            sum.SetReservation(true, "guests", "days", 2, new TimeOnly(10, 0), new TimeOnly(2, 0), Now)).Field);
        Assert.Equal("Unit", Assert.Throws<DomainValidationException>(() =>
            sum.SetReservation(true, "guests", null, 8, null, null, Now)).Field);
        // Lo rechazado no cambia nada.
        Assert.Equal(8, sum.ReservationMax);
    }

    [Fact]
    public void Days_have_no_schedule_and_clearing_the_reservation_clears_its_rules()
    {
        var quincho = CommonSpace();
        quincho.SetReservation(true, "everyone", "days", 2, null, null, Now);

        Assert.Equal(("days", 2), (quincho.ReservationUnit, quincho.ReservationMax!.Value));
        Assert.Null(quincho.ReservationOpensAt);

        quincho.SetReservation(false, null, null, null, null, null, Now);

        Assert.False(quincho.ReservationRequired);
        Assert.Null(quincho.ReservationUnit);
        Assert.Null(quincho.ReservationMax);

        quincho.SetReservation(true, "guests", "hours", 24, TimeOnly.MinValue, TimeOnly.MinValue, Now);
        quincho.Update("Quincho", SpaceType.CommonArea, isCommon: false, Now);

        Assert.Null(quincho.ReservationUnit);
        Assert.Null(quincho.ReservationOpensAt);
    }
}
