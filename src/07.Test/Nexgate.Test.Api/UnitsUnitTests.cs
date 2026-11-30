using Nexgate.Domain.Occupancy;

namespace Nexgate.Test.Api;

/// <summary>Reglas del grupo (add-occupancy-model), sin base de datos.</summary>
public class UnitsUnitTests
{
    private static readonly DateTimeOffset Now = new(2030, 1, 1, 0, 0, 0, TimeSpan.Zero);
    private static readonly Guid Site = Guid.NewGuid();
    private static readonly Guid Holder = Guid.NewGuid();

    private static Unit NewUnit() => Unit.Create(Site, "Familia García", UnitKind.Household, Holder, Now);

    [Fact]
    public void Access_is_every_member_by_every_space_with_the_intersection_of_validities()
    {
        var unit = NewUnit();
        var member = Guid.NewGuid();
        var unitSpace = Guid.NewGuid();
        var parking = Guid.NewGuid();
        unit.AddMember(member, MembershipRole.Member, null, Now.AddDays(20), Now);
        unit.Occupy(unitSpace, null, Now.AddDays(30), Now);
        unit.Occupy(parking, Now.AddDays(25), null, Now);

        var access = unit.Access();

        Assert.Equal(3, access.Count);
        Assert.Contains(new UnitAccess(member, unitSpace, null, Now.AddDays(20)), access);
        Assert.Contains(new UnitAccess(Holder, parking, Now.AddDays(25), null), access);
        Assert.DoesNotContain(access, a => a.SubjectId == member && a.SpaceId == parking);
    }

    [Fact]
    public void A_delegation_ends_with_the_membership_and_does_not_give_the_full_view()
    {
        var unit = NewUnit();
        var member = Guid.NewGuid();
        unit.AddMember(member, MembershipRole.Member, null, Now.AddDays(10), Now);
        unit.Delegate(member, Holder, null, null, Now);

        Assert.Contains(member, unit.Managers(Now.AddDays(5)));
        Assert.DoesNotContain(member, unit.Managers(Now.AddDays(11)));
        Assert.DoesNotContain(member, unit.FullViewers());
        Assert.True(unit.CanSeeAll(Holder));
    }

    [Fact]
    public void Only_the_holder_or_the_co_holder_delegate()
    {
        var unit = NewUnit();
        var a = Guid.NewGuid();
        var b = Guid.NewGuid();
        unit.AddMember(a, MembershipRole.Member, null, null, Now);
        unit.AddMember(b, MembershipRole.Member, null, null, Now);

        Assert.Equal("GrantedBy", Assert.Throws<DomainValidationException>(() => unit.Delegate(b, a, null, null, Now)).Field);
    }

    [Fact]
    public void Transferring_the_holder_keeps_exactly_one_holder()
    {
        var unit = NewUnit();
        var next = unit.AddMember(Guid.NewGuid(), MembershipRole.CoHolder, null, null, Now);

        unit.TransferHolder(next.Id, Now);

        Assert.Single(unit.Members, m => m.Role == MembershipRole.Holder);
        Assert.Equal(next.SubjectId, unit.Holder.SubjectId);
        Assert.Null(unit.CoHolder);
        Assert.Equal(MembershipRole.Member, unit.Members.Single(m => m.SubjectId == Holder).Role);
    }
}
