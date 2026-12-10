using Nexgate.Domain.Spaces;
using Nexgate.Service.Spaces.Contracts;

namespace Nexgate.Test.Api;

/// <summary>Reglas del árbol de espacios y de los puntos de acceso, sin base de datos.</summary>
public class SpacesUnitTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 22, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid SiteId = Guid.NewGuid();
    private static readonly Guid Access = Guid.NewGuid();
    private static readonly Guid Sector = Guid.NewGuid();
    private static readonly Guid Level = Guid.NewGuid();
    private static readonly Guid Common = Guid.NewGuid();

    /// <summary>Pesos de las categorías como los de la organización por omisión (D-50).</summary>
    private static readonly IReadOnlyDictionary<Guid, int> Weights =
        new Dictionary<Guid, int> { [Access] = 1, [Sector] = 3, [Level] = 4, [Common] = 5 };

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
        var tower = Space.Create(SiteId, root, SpaceType.Building, "Torre A", false, Now, Sector);
        var floor = Space.Create(SiteId, tower, SpaceType.Floor, "Piso 5", false, Now, Sector);

        Assert.Equal(2, floor.Depth);
        Assert.Equal(tower.Id, floor.ParentId);
        Assert.Equal([root.Id, tower.Id, floor.Id], floor.PathIds);
    }

    [Fact]
    public void Only_the_root_has_the_site_type()
    {
        var root = Root();

        Assert.Equal(SpaceType.Site, root.Type);
        var error = Assert.Throws<DomainValidationException>(() => Space.Create(SiteId, root, SpaceType.Site, "X", false, Now, Sector));
        Assert.Equal("Type", error.Field);
    }

    [Fact]
    public void A_parent_of_another_site_is_rejected()
    {
        var error = Assert.Throws<DomainValidationException>(() =>
            Space.Create(SiteId, Root(Guid.NewGuid()), SpaceType.Building, "Torre", false, Now, Sector));

        Assert.Equal("ParentId", error.Field);
    }

    [Fact]
    public void The_tree_cannot_be_deeper_than_the_limit()
    {
        var current = Root();
        for (var depth = 1; depth <= SpaceLimits.MaxDepth; depth++)
        {
            current = Space.Create(SiteId, current, SpaceType.Zone, $"Nivel {depth}", false, Now, Sector);
        }

        Assert.Equal(SpaceLimits.MaxDepth, current.Depth);
        var error = Assert.Throws<DomainValidationException>(() => Space.Create(SiteId, current, SpaceType.Zone, "Demasiado", false, Now, Sector));
        Assert.Equal("ParentId", error.Field);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void A_name_is_required(string? name)
    {
        var error = Assert.Throws<DomainValidationException>(() => Space.Create(SiteId, Root(), SpaceType.Building, name!, false, Now, Sector));
        Assert.Equal("Name", error.Field);
    }

    [Fact]
    public void Updating_keeps_the_type_rule_of_the_root()
    {
        var root = Root();
        var tower = Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now, Sector);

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
        var tower = Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now, Sector);

        root.RenameRoot(" Torre Alvear ", Now);

        Assert.Equal("Torre Alvear", root.Name);
        Assert.Throws<InvalidOperationException>(() => tower.RenameRoot("Otra", Now));
    }

    [Fact]
    public void Tree_order_puts_each_space_after_its_parent_and_siblings_by_category_weight_position_and_name()
    {
        var root = Root();
        var towerB = Space.Create(SiteId, root, SpaceType.Building, "Torre B", false, Now, Sector);
        var towerA = Space.Create(SiteId, root, SpaceType.Building, "torre a", false, Now, Sector);
        var floor2 = Space.Create(SiteId, towerA, SpaceType.Floor, "Piso 2", false, Now, Level);
        var floor1 = Space.Create(SiteId, towerA, SpaceType.Floor, "Piso 1", false, Now, Level);
        var roof = Space.Create(SiteId, towerA, SpaceType.Floor, "Azotea", false, Now, Level, position: 9);
        var pool = Space.Create(SiteId, root, SpaceType.CommonArea, "Pileta", true, Now, Common);

        var ordered = Space.InTreeOrder([floor2, pool, towerB, roof, floor1, root, towerA], Weights);

        // Torres (Sector, 3) antes que el área común (Común, 5); dentro de la categoría, primero la posición y sin
        // posición al final; a igual posición, por nombre (D-50).
        Assert.Equal([root.Id, towerA.Id, roof.Id, floor1.Id, floor2.Id, towerB.Id, pool.Id], ordered.Select(s => s.Id));
    }

    [Fact]
    public void A_new_category_weight_reorders_without_touching_the_spaces()
    {
        var root = Root();
        var tower = Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now, Sector);
        var pool = Space.Create(SiteId, root, SpaceType.CommonArea, "Pileta", true, Now, Common);
        var heavierSector = new Dictionary<Guid, int>(Weights) { [Sector] = 8 };

        Assert.Equal([root.Id, tower.Id, pool.Id], Space.InTreeOrder([pool, tower, root], Weights).Select(s => s.Id));
        Assert.Equal([root.Id, pool.Id, tower.Id], Space.InTreeOrder([pool, tower, root], heavierSector).Select(s => s.Id));
        Assert.Equal((0, 8), (root.WeightIn(heavierSector), tower.WeightIn(heavierSector)));
    }

    // --- Categorías del árbol (D-50) ---

    [Fact]
    public void Each_type_has_a_fixed_default_category()
    {
        Assert.Equal(SpaceCategoryKeys.Sector, SpaceCategoryDefaults.KeyOf(SpaceType.Building));
        Assert.Equal(SpaceCategoryKeys.Sector, SpaceCategoryDefaults.KeyOf(SpaceType.Lot));
        Assert.Equal(SpaceCategoryKeys.Sector, SpaceCategoryDefaults.KeyOf(SpaceType.CarPark));
        Assert.Equal(SpaceCategoryKeys.Sector, SpaceCategoryDefaults.KeyOf(SpaceType.Zone));
        Assert.Equal(SpaceCategoryKeys.Level, SpaceCategoryDefaults.KeyOf(SpaceType.Floor));
        Assert.Equal(SpaceCategoryKeys.Common, SpaceCategoryDefaults.KeyOf(SpaceType.CommonArea));
        Assert.Equal(SpaceCategoryKeys.Unit, SpaceCategoryDefaults.KeyOf(SpaceType.Unit));
        Assert.Equal(SpaceCategoryKeys.Unit, SpaceCategoryDefaults.KeyOf(SpaceType.Parking));
        foreach (var type in new[] { AccessPointType.Door, AccessPointType.Gate, AccessPointType.Barrier, AccessPointType.Turnstile })
        {
            Assert.Equal(SpaceCategoryKeys.Access, SpaceCategoryDefaults.KeyOf(type));
        }

        Assert.Equal(SpaceCategoryKeys.Circulation, SpaceCategoryDefaults.KeyOf(AccessPointType.Elevator));
        Assert.Throws<ArgumentOutOfRangeException>(() => SpaceCategoryDefaults.KeyOf(SpaceType.Site));
    }

    [Fact]
    public void The_default_categories_have_their_names_and_weights()
    {
        var defaults = SpaceCategoryKeys.All.Select(key => SpaceCategory.CreateDefault(key, Now)).ToList();

        Assert.Equal(["Acceso", "Circulación", "Sector", "Nivel", "Común", "Unidad"], defaults.Select(c => c.Name));
        Assert.Equal([1, 2, 3, 4, 5, 6], defaults.Select(c => c.Weight));
        Assert.All(defaults, c => Assert.True(c.IsDefault));
        Assert.False(SpaceCategory.Create("Servicios", 7, Now).IsDefault);
    }

    [Theory]
    [InlineData("", 3, "Name")]
    [InlineData("Servicios", 0, "Weight")]
    [InlineData("Servicios", 100, "Weight")]
    public void An_invalid_category_is_rejected(string name, int weight, string field)
    {
        Assert.Equal(field, Assert.Throws<DomainValidationException>(() => SpaceCategory.Create(name, weight, Now)).Field);
        Assert.Equal("Name", Assert.Throws<DomainValidationException>(() =>
            SpaceCategory.Create(new string('x', SpaceCategoryLimits.NameMaxLength + 1), 3, Now)).Field);
    }

    [Fact]
    public void The_category_is_kept_when_the_type_changes_and_the_position_is_replaced()
    {
        var root = Root();
        var space = Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now, Sector, position: 2);
        var point = AccessPoint.Create(SiteId, "Ascensor", AccessPointType.Elevator, root, null, FailMode.FailSafe, Now, Access, 3);

        space.Update("Torre", SpaceType.Unit, false, Now);
        point.Update("Ascensor", AccessPointType.Door, root, null, FailMode.FailSafe, Now);

        Assert.Equal((Sector, (int?)null), (space.CategoryId, space.SortPosition));
        Assert.Equal((Access, (int?)null), (point.CategoryId, point.SortPosition));

        space.Update("Torre", SpaceType.Unit, false, Now, Common, 4);
        Assert.Equal((Common, (int?)4), (space.CategoryId, space.SortPosition));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(100)]
    public void A_position_out_of_range_is_rejected(int position)
    {
        var root = Root();
        var space = Space.Create(SiteId, root, SpaceType.Building, "Torre", false, Now, Sector);
        var point = AccessPoint.Create(SiteId, "Puerta", AccessPointType.Door, root, null, FailMode.FailSafe, Now, Access);

        Assert.Equal("Position", Assert.Throws<DomainValidationException>(() =>
            Space.Create(SiteId, root, SpaceType.Floor, "Piso", false, Now, Level, position)).Field);
        Assert.Equal("Position", Assert.Throws<DomainValidationException>(() =>
            space.Update("Torre", SpaceType.Building, false, Now, null, position)).Field);
        Assert.Equal("Position", Assert.Throws<DomainValidationException>(() =>
            AccessPoint.Create(SiteId, "Otra", AccessPointType.Door, root, null, FailMode.FailSafe, Now, Access, position)).Field);
        Assert.Equal("Position", Assert.Throws<DomainValidationException>(() =>
            point.Update("Puerta", AccessPointType.Door, root, null, FailMode.FailSafe, Now, null, position)).Field);
        Assert.Null(space.SortPosition);
        Assert.Null(point.SortPosition);
    }

    [Fact]
    public void The_root_has_no_category_nor_position()
    {
        var root = Root();

        root.Update("Edificio", SpaceType.Site, true, Now);

        Assert.Equal("CategoryId", Assert.Throws<DomainValidationException>(() =>
            root.Update("Edificio", SpaceType.Site, false, Now, Sector)).Field);
        Assert.Equal("Position", Assert.Throws<DomainValidationException>(() =>
            root.Update("Edificio", SpaceType.Site, false, Now, null, 1)).Field);
        Assert.Null(root.CategoryId);
        Assert.Equal(0, root.WeightIn(Weights));
    }

    [Fact]
    public void An_access_point_cannot_enter_from_its_own_target()
    {
        var root = Root();

        var error = Assert.Throws<DomainValidationException>(() =>
            AccessPoint.Create(SiteId, "Portón", AccessPointType.Gate, root, root, FailMode.FailSecure, Now, Access));

        Assert.Equal("FromSpaceId", error.Field);
    }

    [Fact]
    public void An_access_point_needs_spaces_of_its_site()
    {
        var foreign = Root(Guid.NewGuid());
        var root = Root();

        Assert.Equal("ToSpaceId", Assert.Throws<DomainValidationException>(() =>
            AccessPoint.Create(SiteId, "Portón", AccessPointType.Gate, foreign, null, FailMode.FailSafe, Now, Access)).Field);
        Assert.Equal("FromSpaceId", Assert.Throws<DomainValidationException>(() =>
            AccessPoint.Create(SiteId, "Portón", AccessPointType.Gate, root, foreign, FailMode.FailSafe, Now, Access)).Field);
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

    private static Space CommonSpace() => Space.Create(SiteId, Root(), SpaceType.CommonArea, "SUM", true, Now, Sector);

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
