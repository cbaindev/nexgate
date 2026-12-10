using Nexgate.Common.BuildingBlocks.Audit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Nexgate.Common.BuildingBlocks.Persistence;
using Nexgate.Common.BuildingBlocks.Tenancy;
using Nexgate.Domain.Occupancy;
using Nexgate.Service.Occupancy.Contracts;

namespace Nexgate.Data.Occupancy;

/// <summary>Schema <c>occupancy</c>: sujetos y grupos con sus integrantes, ocupaciones y delegaciones (add-occupancy-model).</summary>
public sealed class OccupancyDbContext(DbContextOptions<OccupancyDbContext> options, ICurrentOrganization currentOrganization)
    : NexgateDbContext(options, currentOrganization)
{
    public const string Schema = "occupancy";

    public const string MembershipIndex = "ux_membership_unit_subject";
    public const string OccupancyIndex = "ux_occupancy_unit_space";

    public DbSet<Subject> Subjects => Set<Subject>();

    public DbSet<Unit> Units => Set<Unit>();

    public DbSet<Membership> Memberships => Set<Membership>();

    public DbSet<UnitOccupancy> Occupancies => Set<UnitOccupancy>();

    public DbSet<Delegation> Delegations => Set<Delegation>();

    public DbSet<Reservation> Reservations => Set<Reservation>();

    public DbSet<ReservationGuest> ReservationGuests => Set<ReservationGuest>();

    protected override void ConfigureModel(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);

        modelBuilder.Entity<Subject>(subject =>
        {
            subject.ToTable("subject");
            subject.HasKey(s => s.Id);
            subject.Property(s => s.Id).HasColumnName("id").ValueGeneratedNever();
            subject.IsTenantOwned();
            subject.Property(s => s.SiteId).HasColumnName("site_id");
            subject.Property(s => s.Kind).HasColumnName("kind")
                .HasConversion(k => SubjectKinds.ToName(k), k => ParseKind(k))
                .HasMaxLength(20).IsRequired();
            subject.Property(s => s.Alias).HasColumnName("alias").HasMaxLength(SubjectLimits.AliasMaxLength).IsRequired().IsPersonalData();
            subject.Property(s => s.CreatedBy).HasColumnName("created_by");
            subject.Property(s => s.CreatedAt).HasColumnName("created_at");
            subject.Property(s => s.UpdatedAt).HasColumnName("updated_at");
            subject.HasIndex(s => s.OrganizationId).HasDatabaseName("ix_subject_organization_id");
            subject.HasIndex(s => s.SiteId).HasDatabaseName("ix_subject_site_id");
        });

        modelBuilder.Entity<Unit>(unit =>
        {
            unit.ToTable("unit");
            unit.HasKey(u => u.Id);
            unit.Property(u => u.Id).HasColumnName("id").ValueGeneratedNever();
            unit.IsTenantOwned();
            unit.Property(u => u.SiteId).HasColumnName("site_id");
            unit.Property(u => u.CreatedAt).HasColumnName("created_at");
            unit.Ignore(u => u.Holder);
            unit.Ignore(u => u.CoHolder);
            unit.HasIndex(u => u.OrganizationId).HasDatabaseName("ix_unit_organization_id");
            unit.HasMany(u => u.Members).WithOne().HasForeignKey(m => m.UnitId).OnDelete(DeleteBehavior.Cascade);
            unit.HasMany(u => u.Occupancies).WithOne().HasForeignKey(o => o.UnitId).OnDelete(DeleteBehavior.Cascade);
            unit.HasMany(u => u.Delegations).WithOne().HasForeignKey(d => d.UnitId).OnDelete(DeleteBehavior.Cascade);
            unit.Navigation(u => u.Members).HasField("_members").UsePropertyAccessMode(PropertyAccessMode.Field);
            unit.Navigation(u => u.Occupancies).HasField("_occupancies").UsePropertyAccessMode(PropertyAccessMode.Field);
            unit.Navigation(u => u.Delegations).HasField("_delegations").UsePropertyAccessMode(PropertyAccessMode.Field);
        });

        modelBuilder.Entity<Membership>(membership =>
        {
            membership.ToTable("membership");
            membership.HasKey(m => m.Id);
            membership.Property(m => m.Id).HasColumnName("id").ValueGeneratedNever();
            membership.IsTenantOwned();
            membership.Property(m => m.UnitId).HasColumnName("unit_id");
            membership.Property(m => m.SubjectId).HasColumnName("subject_id");
            membership.Property(m => m.Role).HasColumnName("role")
                .HasConversion(r => UnitNames.ToName(r), r => ParseRole(r)).HasMaxLength(20).IsRequired();
            membership.Property(m => m.ValidFrom).HasColumnName("valid_from");
            membership.Property(m => m.ValidUntil).HasColumnName("valid_until");
            membership.Property(m => m.CreatedAt).HasColumnName("created_at");
            membership.HasIndex(m => m.OrganizationId).HasDatabaseName("ix_membership_organization_id");
            membership.HasIndex(m => m.SubjectId).HasDatabaseName("ix_membership_subject_id");
            membership.HasIndex(m => new { m.UnitId, m.SubjectId }).IsUnique().HasDatabaseName(MembershipIndex);
        });

        modelBuilder.Entity<UnitOccupancy>(occupancy =>
        {
            occupancy.ToTable("occupancy");
            occupancy.HasKey(o => o.Id);
            occupancy.Property(o => o.Id).HasColumnName("id").ValueGeneratedNever();
            occupancy.IsTenantOwned();
            occupancy.Property(o => o.UnitId).HasColumnName("unit_id");
            occupancy.Property(o => o.SpaceId).HasColumnName("space_id");
            occupancy.Property(o => o.ValidFrom).HasColumnName("valid_from");
            occupancy.Property(o => o.ValidUntil).HasColumnName("valid_until");
            occupancy.Property(o => o.CreatedAt).HasColumnName("created_at");
            occupancy.HasIndex(o => o.OrganizationId).HasDatabaseName("ix_occupancy_organization_id");
            occupancy.HasIndex(o => o.SpaceId).HasDatabaseName("ix_occupancy_space_id");
            occupancy.HasIndex(o => new { o.UnitId, o.SpaceId }).IsUnique().HasDatabaseName(OccupancyIndex);
        });

        modelBuilder.Entity<Delegation>(delegation =>
        {
            delegation.ToTable("delegation");
            delegation.HasKey(d => d.Id);
            delegation.Property(d => d.Id).HasColumnName("id").ValueGeneratedNever();
            delegation.IsTenantOwned();
            delegation.Property(d => d.UnitId).HasColumnName("unit_id");
            delegation.Property(d => d.SubjectId).HasColumnName("subject_id");
            delegation.Property(d => d.GrantedBy).HasColumnName("granted_by");
            delegation.Property(d => d.ValidFrom).HasColumnName("valid_from");
            delegation.Property(d => d.ValidUntil).HasColumnName("valid_until");
            delegation.Property(d => d.RevokedAt).HasColumnName("revoked_at");
            delegation.Property(d => d.CreatedAt).HasColumnName("created_at");
            delegation.HasIndex(d => d.OrganizationId).HasDatabaseName("ix_delegation_organization_id");
        });

        modelBuilder.Entity<Reservation>(reservation =>
        {
            reservation.ToTable("reservation");
            reservation.HasKey(r => r.Id);
            reservation.Property(r => r.Id).HasColumnName("id").ValueGeneratedNever();
            reservation.IsTenantOwned();
            reservation.Property(r => r.SiteId).HasColumnName("site_id");
            reservation.Property(r => r.SpaceId).HasColumnName("space_id");
            reservation.Property(r => r.UnitId).HasColumnName("unit_id");
            reservation.Property(r => r.RequestedBy).HasColumnName("requested_by");
            reservation.Property(r => r.StartsAt).HasColumnName("starts_at");
            reservation.Property(r => r.EndsAt).HasColumnName("ends_at");
            reservation.Property(r => r.Status).HasColumnName("status")
                .HasConversion(s => ReservationNames.ToName(s), s => ReservationNames.Parse(s)).HasMaxLength(20).IsRequired();
            reservation.Property(r => r.DecidedBy).HasColumnName("decided_by");
            reservation.Property(r => r.DecidedAt).HasColumnName("decided_at");
            reservation.Property(r => r.DecisionNote).HasColumnName("decision_note").HasMaxLength(ReservationLimits.NoteMaxLength);
            reservation.Property(r => r.CreatedAt).HasColumnName("created_at");
            reservation.HasIndex(r => r.OrganizationId).HasDatabaseName("ix_reservation_organization_id");
            reservation.HasIndex(r => new { r.SpaceId, r.StartsAt }).HasDatabaseName("ix_reservation_space_starts_at");
            reservation.HasIndex(r => r.UnitId).HasDatabaseName("ix_reservation_unit_id");
            reservation.HasMany(r => r.Guests).WithOne().HasForeignKey(g => g.ReservationId).OnDelete(DeleteBehavior.Cascade);
            reservation.Navigation(r => r.Guests).HasField("_guests").UsePropertyAccessMode(PropertyAccessMode.Field);
        });

        modelBuilder.Entity<ReservationGuest>(guest =>
        {
            guest.ToTable("reservation_guest");
            guest.HasKey(g => g.Id);
            guest.Property(g => g.Id).HasColumnName("id").ValueGeneratedNever();
            guest.IsTenantOwned();
            guest.Property(g => g.ReservationId).HasColumnName("reservation_id");
            guest.Property(g => g.SubjectId).HasColumnName("subject_id");
            guest.Property(g => g.CreatedAt).HasColumnName("created_at");
            guest.HasIndex(g => g.OrganizationId).HasDatabaseName("ix_reservation_guest_organization_id");
            guest.HasIndex(g => new { g.ReservationId, g.SubjectId }).IsUnique().HasDatabaseName("ux_reservation_guest");
        });
    }

    private static MembershipRole ParseRole(string value) =>
        UnitNames.TryParseRole(value, out var role) ? role : throw new InvalidOperationException("Rol de integrante desconocido en la base.");

    private static SubjectKind ParseKind(string value) =>
        SubjectKinds.TryParse(value, out var kind) ? kind : throw new InvalidOperationException("Tipo de sujeto desconocido en la base.");
}

/// <summary>Sitios de Tenancy que Occupancy verifica. Lo implementa el servicio con los contratos de Tenancy (RLS).</summary>
public interface ISiteReferences
{
    Task<bool> SiteExistsAsync(Guid siteId, CancellationToken cancellationToken);

    /// <summary>Zona horaria IANA de la propiedad; null si no existe.</summary>
    Task<string?> GetTimeZoneAsync(Guid siteId, CancellationToken cancellationToken);
}

/// <summary>Persistencia de sujetos. Toda lectura y escritura está acotada a la organización activa.</summary>
public interface ISubjectStore
{
    Task<IReadOnlyList<Subject>> ListBySiteAsync(Guid siteId, CancellationToken cancellationToken);

    Task<Subject?> FindAsync(Guid id, CancellationToken cancellationToken);

    void Add(Subject subject);

    void Remove(Subject subject);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}

internal sealed class SubjectStore(OccupancyDbContext db) : ISubjectStore
{
    public async Task<IReadOnlyList<Subject>> ListBySiteAsync(Guid siteId, CancellationToken cancellationToken) =>
        await db.Subjects.AsNoTracking().Where(s => s.SiteId == siteId).ToListAsync(cancellationToken);

    public Task<Subject?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        db.Subjects.SingleOrDefaultAsync(s => s.Id == id, cancellationToken);

    public void Add(Subject subject) => db.Subjects.Add(subject);

    public void Remove(Subject subject) => db.Subjects.Remove(subject);

    public Task SaveChangesAsync(CancellationToken cancellationToken) => db.SaveChangesAsync(cancellationToken);
}

public enum UnitSaveOutcome
{
    Saved,
    MembershipConflict,
    OccupancyConflict
}

/// <summary>Persistencia de grupos. Toda lectura y escritura está acotada a la organización activa.</summary>
public interface IUnitStore
{
    Task<IReadOnlyList<Unit>> ListBySiteAsync(Guid siteId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Unit>> ListAllAsync(CancellationToken cancellationToken);

    /// <summary>El grupo con sus integrantes, ocupaciones y delegaciones, con seguimiento de cambios.</summary>
    Task<Unit?> FindAsync(Guid id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Unit>> UnitsOfSubjectAsync(Guid subjectId, CancellationToken cancellationToken);

    Task<bool> SubjectIsMemberAsync(Guid subjectId, CancellationToken cancellationToken);

    Task<bool> SpaceIsOccupiedAsync(Guid spaceId, CancellationToken cancellationToken);

    Task<bool> SiteHasUnitsAsync(Guid siteId, CancellationToken cancellationToken);

    /// <summary>Grupos que ocupan alguno de esos espacios, con seguimiento de cambios.</summary>
    Task<IReadOnlyList<Unit>> OccupyingAnyAsync(IReadOnlyCollection<Guid> spaceIds, CancellationToken cancellationToken);

    void Add(Unit unit);

    void Remove(Unit unit);

    Task<UnitSaveOutcome> SaveChangesAsync(CancellationToken cancellationToken);
}

internal sealed class UnitStore(OccupancyDbContext db) : IUnitStore
{
    private IQueryable<Unit> Full => db.Units.Include(u => u.Members).Include(u => u.Occupancies).Include(u => u.Delegations).AsSplitQuery();

    public async Task<IReadOnlyList<Unit>> ListBySiteAsync(Guid siteId, CancellationToken cancellationToken) =>
        await Full.AsNoTracking().Where(u => u.SiteId == siteId).OrderBy(u => u.CreatedAt).ThenBy(u => u.Id).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Unit>> ListAllAsync(CancellationToken cancellationToken) =>
        await Full.AsNoTracking().ToListAsync(cancellationToken);

    public Task<Unit?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        Full.SingleOrDefaultAsync(u => u.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Unit>> UnitsOfSubjectAsync(Guid subjectId, CancellationToken cancellationToken) =>
        await Full.AsNoTracking().Where(u => u.Members.Any(m => m.SubjectId == subjectId)).OrderBy(u => u.CreatedAt).ThenBy(u => u.Id).ToListAsync(cancellationToken);

    public Task<bool> SubjectIsMemberAsync(Guid subjectId, CancellationToken cancellationToken) =>
        db.Memberships.AnyAsync(m => m.SubjectId == subjectId, cancellationToken);

    public Task<bool> SpaceIsOccupiedAsync(Guid spaceId, CancellationToken cancellationToken) =>
        db.Occupancies.AnyAsync(o => o.SpaceId == spaceId, cancellationToken);

    public Task<bool> SiteHasUnitsAsync(Guid siteId, CancellationToken cancellationToken) =>
        db.Units.AnyAsync(u => u.SiteId == siteId, cancellationToken);

    public async Task<IReadOnlyList<Unit>> OccupyingAnyAsync(IReadOnlyCollection<Guid> spaceIds, CancellationToken cancellationToken)
    {
        var ids = spaceIds.ToList();
        return await Full.Where(u => u.Occupancies.Any(o => ids.Contains(o.SpaceId))).ToListAsync(cancellationToken);
    }

    public void Add(Unit unit) => db.Units.Add(unit);

    public void Remove(Unit unit) => db.Units.Remove(unit);

    public async Task<UnitSaveOutcome> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return UnitSaveOutcome.Saved;
        }
        catch (DbUpdateException e) when (e.InnerException is Npgsql.PostgresException { SqlState: Npgsql.PostgresErrorCodes.UniqueViolation } p)
        {
            db.ChangeTracker.Clear();
            return p.ConstraintName switch
            {
                OccupancyDbContext.MembershipIndex => UnitSaveOutcome.MembershipConflict,
                _ => UnitSaveOutcome.OccupancyConflict
            };
        }
    }
}

/// <summary>Persistencia de reservas. Toda lectura y escritura está acotada a la organización activa.</summary>
public interface IReservationStore
{
    Task<IReadOnlyList<Reservation>> ListAsync(Guid siteId, Guid? spaceId, DateTimeOffset? from, DateTimeOffset? to, CancellationToken cancellationToken);

    Task<Reservation?> FindAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>Otra reserva aprobada del mismo espacio que se cruza con [start, end).</summary>
    Task<bool> ApprovedOverlapsAsync(Guid spaceId, DateTimeOffset start, DateTimeOffset end, Guid exceptId, CancellationToken cancellationToken);

    /// <summary>Reservas aprobadas que no terminaron; con <paramref name="unitId"/>, solo las de ese grupo.</summary>
    Task<IReadOnlyList<Reservation>> ApprovedCurrentAsync(Guid? unitId, DateTimeOffset now, CancellationToken cancellationToken);

    Task<bool> UnitHasReservationsAsync(Guid unitId, CancellationToken cancellationToken);

    Task<bool> SpaceHasReservationsAsync(Guid spaceId, CancellationToken cancellationToken);

    /// <summary>Reservas de alguno de esos espacios o de alguno de esos grupos, con seguimiento de cambios.</summary>
    Task<IReadOnlyList<Reservation>> OfSpacesOrUnitsAsync(IReadOnlyCollection<Guid> spaceIds, IReadOnlyCollection<Guid> unitIds,
        CancellationToken cancellationToken);

    void Add(Reservation reservation);

    void Remove(Reservation reservation);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}

internal sealed class ReservationStore(OccupancyDbContext db) : IReservationStore
{
    public async Task<IReadOnlyList<Reservation>> ListAsync(Guid siteId, Guid? spaceId, DateTimeOffset? from, DateTimeOffset? to,
        CancellationToken cancellationToken)
    {
        var query = db.Reservations.Include(r => r.Guests).AsNoTracking().Where(r => r.SiteId == siteId);
        if (spaceId is { } space)
        {
            query = query.Where(r => r.SpaceId == space);
        }

        if (from is { } f)
        {
            query = query.Where(r => r.EndsAt > f);
        }

        if (to is { } t)
        {
            query = query.Where(r => r.StartsAt < t);
        }

        return await query.OrderBy(r => r.StartsAt).ThenBy(r => r.Id).ToListAsync(cancellationToken);
    }

    public Task<Reservation?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        db.Reservations.Include(r => r.Guests).SingleOrDefaultAsync(r => r.Id == id, cancellationToken);

    public Task<bool> ApprovedOverlapsAsync(Guid spaceId, DateTimeOffset start, DateTimeOffset end, Guid exceptId, CancellationToken cancellationToken) =>
        db.Reservations.AnyAsync(r => r.SpaceId == spaceId && r.Id != exceptId && r.Status == ReservationStatus.Approved
                                      && r.StartsAt < end && start < r.EndsAt, cancellationToken);

    public async Task<IReadOnlyList<Reservation>> ApprovedCurrentAsync(Guid? unitId, DateTimeOffset now, CancellationToken cancellationToken) =>
        await db.Reservations.Include(r => r.Guests).AsNoTracking()
            .Where(r => r.Status == ReservationStatus.Approved && r.EndsAt > now && (unitId == null || r.UnitId == unitId))
            .ToListAsync(cancellationToken);

    public Task<bool> UnitHasReservationsAsync(Guid unitId, CancellationToken cancellationToken) =>
        db.Reservations.AnyAsync(r => r.UnitId == unitId, cancellationToken);

    public Task<bool> SpaceHasReservationsAsync(Guid spaceId, CancellationToken cancellationToken) =>
        db.Reservations.AnyAsync(r => r.SpaceId == spaceId, cancellationToken);

    public async Task<IReadOnlyList<Reservation>> OfSpacesOrUnitsAsync(IReadOnlyCollection<Guid> spaceIds, IReadOnlyCollection<Guid> unitIds,
        CancellationToken cancellationToken)
    {
        var spaces = spaceIds.ToList();
        var units = unitIds.ToList();
        return await db.Reservations.Include(r => r.Guests).Where(r => spaces.Contains(r.SpaceId) || units.Contains(r.UnitId))
            .ToListAsync(cancellationToken);
    }

    public void Add(Reservation reservation) => db.Reservations.Add(reservation);

    public void Remove(Reservation reservation) => db.Reservations.Remove(reservation);

    public Task SaveChangesAsync(CancellationToken cancellationToken) => db.SaveChangesAsync(cancellationToken);
}

public static class OccupancyDataServiceCollectionExtensions
{
    /// <summary>Persistencia de Occupancy (schema <c>occupancy</c>). La registra <c>AddOccupancyService</c>.</summary>
    public static IServiceCollection AddOccupancyData(this IServiceCollection services)
    {
        services.AddModuleDbContext<OccupancyDbContext>(OccupancyDbContext.Schema);
        services.AddScoped<ISubjectStore, SubjectStore>();
        services.AddScoped<IUnitStore, UnitStore>();
        services.AddScoped<IReservationStore, ReservationStore>();
        return services;
    }
}
