using NodaTime;
using Nexgate.Data.Access;
using Nexgate.Domain.Access;
using Nexgate.Service.Access.Contracts;
using Nexgate.Service.People.Contracts;
using Nexgate.Service.Occupancy.Contracts;
using Nexgate.Service.Spaces.Contracts;
using Nexgate.Service.Tenancy.Contracts;

namespace Nexgate.Service.Access;

internal static class AccessMapping
{
    public static ScheduleDto ToDto(Schedule schedule) =>
        new(schedule.Id, schedule.SiteId, schedule.Name,
            schedule.Windows.Select(w => new ScheduleWindowDto(w.DayNameList(), ScheduleWindow.FormatTime(w.From), ScheduleWindow.FormatTime(w.To)))
                .ToList());

    public static CredentialDto ToDto(Credential credential) =>
        new(credential.Id, credential.SiteId, credential.SubjectId, AccessNames.ToName(credential.Type), credential.ValidFrom, credential.ValidUntil,
            AccessNames.ToName(credential.Origin), credential.Suspended);

    public static GrantDto ToDto(Grant grant) =>
        new(grant.Id, grant.SiteId, grant.SubjectId, AccessNames.ToName(grant.TargetType), grant.TargetId, grant.ScheduleId,
            grant.ValidFrom, grant.ValidUntil, AccessNames.ToName(grant.Effect), AccessNames.ToName(grant.Origin), grant.RemainingUses);

    public static AccessError Conflict(string code, string message) => new(AccessErrorKind.Conflict, null, message, code);
}

internal sealed class ScheduleService(IScheduleStore store, ISiteDirectory sites, TimeProvider clock) : IScheduleService
{
    private static readonly AccessError NameConflict =
        AccessMapping.Conflict(AccessErrorCodes.ScheduleNameConflict, "Ya existe un horario con ese nombre en la propiedad.");

    public async Task<AccessResult<IReadOnlyList<ScheduleDto>>> ListAsync(Guid siteId, CancellationToken cancellationToken) =>
        await sites.ExistsAsync(siteId, cancellationToken)
            ? AccessResult<IReadOnlyList<ScheduleDto>>.Ok((await store.ListBySiteAsync(siteId, cancellationToken)).Select(AccessMapping.ToDto).ToList())
            : AccessResult<IReadOnlyList<ScheduleDto>>.NotFound();

    public async Task<AccessResult<ScheduleDto>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } schedule
            ? AccessResult<ScheduleDto>.Ok(AccessMapping.ToDto(schedule))
            : AccessResult<ScheduleDto>.NotFound();

    public async Task<AccessResult<ScheduleDto>> CreateAsync(Guid siteId, ScheduleInput input, CancellationToken cancellationToken)
    {
        if (!await sites.ExistsAsync(siteId, cancellationToken))
        {
            return AccessResult<ScheduleDto>.NotFound();
        }

        Schedule schedule;
        try
        {
            schedule = Schedule.Create(siteId, input.Name, ParseWindows(input.Windows), clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return AccessResult<ScheduleDto>.Invalid(e.Field, e.Message);
        }

        if (await store.NameInUseAsync(siteId, schedule.Name, null, cancellationToken))
        {
            return AccessResult<ScheduleDto>.Fail(NameConflict);
        }

        store.Add(schedule);
        return await store.SaveChangesAsync(cancellationToken)
            ? AccessResult<ScheduleDto>.Ok(AccessMapping.ToDto(schedule))
            : AccessResult<ScheduleDto>.Fail(NameConflict);
    }

    public async Task<AccessResult<ScheduleDto>> UpdateAsync(Guid id, ScheduleInput input, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } schedule)
        {
            return AccessResult<ScheduleDto>.NotFound();
        }

        try
        {
            schedule.Update(input.Name, ParseWindows(input.Windows), clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return AccessResult<ScheduleDto>.Invalid(e.Field, e.Message);
        }

        if (await store.NameInUseAsync(schedule.SiteId, schedule.Name, schedule.Id, cancellationToken))
        {
            return AccessResult<ScheduleDto>.Fail(NameConflict);
        }

        return await store.SaveChangesAsync(cancellationToken)
            ? AccessResult<ScheduleDto>.Ok(AccessMapping.ToDto(schedule))
            : AccessResult<ScheduleDto>.Fail(NameConflict);
    }

    public async Task<AccessResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } schedule)
        {
            return AccessResult<Guid>.NotFound();
        }

        var inUse = AccessMapping.Conflict(AccessErrorCodes.ScheduleInUse, "El horario lo usa un otorgamiento.");
        if (await store.InUseAsync(id, cancellationToken))
        {
            return AccessResult<Guid>.Fail(inUse);
        }

        store.Remove(schedule);
        return await store.SaveChangesAsync(cancellationToken) ? AccessResult<Guid>.Ok(id) : AccessResult<Guid>.Fail(inUse);
    }

    private static List<ScheduleWindow> ParseWindows(IReadOnlyList<ScheduleWindowDto>? windows) =>
        (windows ?? []).Select(w => ScheduleWindow.Parse(w.Days, w.From, w.To)).ToList();
}

internal sealed class CredentialService(
    ICredentialStore store,
    ISiteDirectory sites,
    ISubjectDirectory subjects,
    CredentialKey key,
    TimeProvider clock) : ICredentialService
{
    private static readonly AccessError Duplicate =
        AccessMapping.Conflict(AccessErrorCodes.CredentialConflict, "Ya existe una credencial igual en la propiedad.");

    /// <summary>El documento lo mantiene el sistema a partir del padrón (D-40): no se carga, cambia ni elimina a mano.</summary>
    internal const string DocumentIsAutomatic = "El documento se toma de la ficha de la persona: no se carga ni se cambia a mano.";

    public async Task<AccessResult<IReadOnlyList<CredentialDto>>> ListAsync(Guid siteId, Guid? subjectId, CancellationToken cancellationToken) =>
        await sites.ExistsAsync(siteId, cancellationToken)
            ? AccessResult<IReadOnlyList<CredentialDto>>.Ok((await store.ListBySiteAsync(siteId, subjectId, cancellationToken))
                .Select(AccessMapping.ToDto).ToList())
            : AccessResult<IReadOnlyList<CredentialDto>>.NotFound();

    public async Task<AccessResult<CredentialDto>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } credential
            ? AccessResult<CredentialDto>.Ok(AccessMapping.ToDto(credential))
            : AccessResult<CredentialDto>.NotFound();

    public async Task<AccessResult<CredentialDto>> CreateAsync(Guid siteId, CredentialInput input, CancellationToken cancellationToken)
    {
        if (!await sites.ExistsAsync(siteId, cancellationToken))
        {
            return AccessResult<CredentialDto>.NotFound();
        }

        if (!AccessNames.TryParseCredentialType(input.Type, out var type))
        {
            return AccessResult<CredentialDto>.Invalid(nameof(CredentialInput.Type), "Tipo de credencial inválido: rf, card o pin.");
        }

        if (type == CredentialType.Document)
        {
            return AccessResult<CredentialDto>.Invalid(nameof(CredentialInput.Type), DocumentIsAutomatic);
        }

        if (await subjects.GetSubjectAsync(input.SubjectId, cancellationToken) is not { } subject || subject.SiteId != siteId)
        {
            return AccessResult<CredentialDto>.Invalid(nameof(CredentialInput.SubjectId), "El sujeto no existe en la propiedad.");
        }

        Credential credential;
        try
        {
            var hash = CredentialHash.Compute(key.Master, siteId, type, input.Value);
            credential = Credential.Create(siteId, input.SubjectId, type, hash, input.ValidFrom, input.ValidUntil, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return AccessResult<CredentialDto>.Invalid(e.Field, e.Message);
        }

        if (await store.ExistsAsync(siteId, type, credential.ValueHash, cancellationToken))
        {
            return AccessResult<CredentialDto>.Fail(Duplicate);
        }

        store.Add(credential);
        return await store.SaveChangesAsync(cancellationToken)
            ? AccessResult<CredentialDto>.Ok(AccessMapping.ToDto(credential))
            : AccessResult<CredentialDto>.Fail(Duplicate);
    }

    public async Task<AccessResult<CredentialDto>> UpdateAsync(Guid id, CredentialUpdate update, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } credential)
        {
            return AccessResult<CredentialDto>.NotFound();
        }

        if (credential.ManagedBySystem)
        {
            return AccessResult<CredentialDto>.Invalid(nameof(CredentialInput.Type), DocumentIsAutomatic);
        }

        try
        {
            credential.SetValidity(update.ValidFrom, update.ValidUntil);
        }
        catch (DomainValidationException e)
        {
            return AccessResult<CredentialDto>.Invalid(e.Field, e.Message);
        }

        await store.SaveChangesAsync(cancellationToken);
        return AccessResult<CredentialDto>.Ok(AccessMapping.ToDto(credential));
    }

    public async Task<AccessResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } credential)
        {
            return AccessResult<Guid>.NotFound();
        }

        if (credential.ManagedBySystem)
        {
            return AccessResult<Guid>.Invalid(nameof(CredentialInput.Type), DocumentIsAutomatic);
        }

        store.Remove(credential);
        await store.SaveChangesAsync(cancellationToken);
        return AccessResult<Guid>.Ok(id);
    }

    public async Task<AccessResult<CredentialDto>> SetSuspendedAsync(Guid id, bool suspended, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } credential)
        {
            return AccessResult<CredentialDto>.NotFound();
        }

        credential.SetSuspended(suspended);
        await store.SaveChangesAsync(cancellationToken);
        return AccessResult<CredentialDto>.Ok(AccessMapping.ToDto(credential));
    }
}

/// <summary>
/// El método de ingreso "documento" de cada sujeto vinculado a una persona (D-40): lo crea, lo recalcula y lo elimina el
/// padrón a través de este gancho. Solo guarda el HMAC con la clave del sitio; el documento no se registra en logs.
/// </summary>
internal sealed class DocumentCredentials(ICredentialStore store, CredentialKey key, TimeProvider clock) : ISubjectDocumentListener
{
    public async Task DocumentSetAsync(SubjectDocument document, CancellationToken cancellationToken)
    {
        var hash = CredentialHash.Compute(key.Master, document.SiteId, CredentialType.Document,
            CredentialHash.DocumentValue(document.DocumentType, document.IssuingCountry, document.DocumentNumber));
        if (await store.FindDocumentAsync(document.SubjectId, cancellationToken) is { } existing)
        {
            if (existing.ValueHash.AsSpan().SequenceEqual(hash))
            {
                return;
            }

            existing.ReplaceDocument(hash);
        }
        else
        {
            store.Add(Credential.CreateDocument(document.SiteId, document.SubjectId, hash, clock.GetUtcNow()));
        }

        if (!await store.SaveChangesAsync(cancellationToken))
        {
            throw new InvalidOperationException("No se pudo guardar el documento del sujeto: ya hay uno igual en la propiedad.");
        }
    }

    public async Task DocumentRemovedAsync(Guid subjectId, CancellationToken cancellationToken)
    {
        if (await store.FindDocumentAsync(subjectId, cancellationToken) is { } existing)
        {
            store.Remove(existing);
            await store.SaveChangesAsync(cancellationToken);
        }
    }
}

internal sealed class GrantService(
    IGrantStore store,
    IScheduleStore schedules,
    ISiteDirectory sites,
    ISubjectDirectory subjects,
    ISpaceDirectory spaces,
    IUnitDirectory units,
    TimeProvider clock) : IGrantService
{
    public async Task<AccessResult<IReadOnlyList<GrantDto>>> ListAsync(Guid siteId, Guid? subjectId, CancellationToken cancellationToken) =>
        await sites.ExistsAsync(siteId, cancellationToken)
            ? AccessResult<IReadOnlyList<GrantDto>>.Ok((await store.ListBySiteAsync(siteId, subjectId, cancellationToken))
                .Select(AccessMapping.ToDto).ToList())
            : AccessResult<IReadOnlyList<GrantDto>>.NotFound();

    public async Task<AccessResult<GrantDto>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await store.FindAsync(id, cancellationToken) is { } grant
            ? AccessResult<GrantDto>.Ok(AccessMapping.ToDto(grant))
            : AccessResult<GrantDto>.NotFound();

    public async Task<AccessResult<GrantDto>> CreateAsync(Guid siteId, GrantInput input, Guid createdBy, CancellationToken cancellationToken)
    {
        if (!await sites.ExistsAsync(siteId, cancellationToken))
        {
            return AccessResult<GrantDto>.NotFound();
        }

        if (!AccessNames.TryParseTargetType(input.TargetType, out var targetType))
        {
            return AccessResult<GrantDto>.Invalid(nameof(GrantInput.TargetType), "Tipo de destino inválido: space o access_point.");
        }

        if (!AccessNames.TryParseEffect(input.Effect, out var effect))
        {
            return AccessResult<GrantDto>.Invalid(nameof(GrantInput.Effect), "Efecto inválido: allow o deny.");
        }

        if (await subjects.GetSubjectAsync(input.SubjectId, cancellationToken) is not { } subject || subject.SiteId != siteId)
        {
            return AccessResult<GrantDto>.Invalid(nameof(GrantInput.SubjectId), "El sujeto no existe en la propiedad.");
        }

        var targetSite = targetType == GrantTargetType.Space
            ? (await spaces.GetSpaceAsync(input.TargetId, cancellationToken))?.SiteId
            : (await spaces.GetAccessPointAsync(input.TargetId, cancellationToken))?.SiteId;
        if (targetSite != siteId)
        {
            return AccessResult<GrantDto>.Invalid(nameof(GrantInput.TargetId), "El destino no existe en la propiedad.");
        }

        if (input.ScheduleId is { } scheduleId
            && (await schedules.FindAsync(scheduleId, cancellationToken))?.SiteId != siteId)
        {
            return AccessResult<GrantDto>.Invalid(nameof(GrantInput.ScheduleId), "El horario no existe en la propiedad.");
        }

        // Espacios comunes con reserva (D-43): con alcance everyone no hay permisos manuales; con guests, solo para integrantes.
        if (effect == GrantEffect.Allow && await ReservationSpaceAsync(targetType, input.TargetId, cancellationToken) is { } reserved
            && (reserved.ReservationScope == ReservationScopeNames.Everyone || !await units.IsMemberOfAnyUnitAsync(input.SubjectId, cancellationToken)))
        {
            return AccessResult<GrantDto>.Fail(new AccessError(AccessErrorKind.Validation, nameof(GrantInput.TargetId),
                "El espacio requiere reserva: a esta persona se la autoriza en una reserva aprobada.", AccessErrorCodes.ReservationRequired));
        }

        Grant grant;
        try
        {
            grant = Grant.Create(siteId, input.SubjectId, targetType, input.TargetId, input.ScheduleId, input.ValidFrom, input.ValidUntil,
                effect, input.MaxUses, createdBy, clock.GetUtcNow());
        }
        catch (DomainValidationException e)
        {
            return AccessResult<GrantDto>.Invalid(e.Field, e.Message);
        }

        store.Add(grant);
        await store.SaveChangesAsync(cancellationToken);
        return AccessResult<GrantDto>.Ok(AccessMapping.ToDto(grant));
    }

    public async Task<AccessResult<Guid>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await store.FindAsync(id, cancellationToken) is not { } grant)
        {
            return AccessResult<Guid>.NotFound();
        }

        if (grant.ManagedBySystem)
        {
            return AccessResult<Guid>.Invalid("Origin", grant.Origin == GrantOrigin.Reservation
                ? "El permiso lo da una reserva: se quita quitando a la persona de la reserva o cancelándola."
                : "El permiso lo da la ocupación: se quita sacando a la persona de la ocupación o liberando el espacio.");
        }

        store.Remove(grant);
        await store.SaveChangesAsync(cancellationToken);
        return AccessResult<Guid>.Ok(id);
    }

    /// <summary>El espacio con reserva al que apunta el destino (el espacio, o el espacio al que da el punto); null si no requiere reserva.</summary>
    private async Task<SpaceDto?> ReservationSpaceAsync(GrantTargetType type, Guid targetId, CancellationToken cancellationToken)
    {
        var spaceId = type == GrantTargetType.Space ? targetId : (await spaces.GetAccessPointAsync(targetId, cancellationToken))?.ToSpaceId;
        return spaceId is { } id && await spaces.GetSpaceAsync(id, cancellationToken) is { ReservationRequired: true } space ? space : null;
    }
}

/// <summary>
/// Otorgamientos de origen occupancy (add-occupancy-model, design decisión 2): recibe el conjunto completo de lo que da un
/// grupo y deja los suyos iguales; es idempotente, así sirve también para reparar.
/// </summary>
internal sealed class ReservationGrants(IGrantStore store, TimeProvider clock) : IReservationAccessListener
{
    /// <summary>Otorgamientos de origen reservation: los autorizados (y, con alcance everyone, el grupo) mientras dure la reserva.</summary>
    public async Task ReservationAccessChangedAsync(Guid siteId, Guid reservationId, Guid spaceId, IReadOnlyList<Guid> subjectIds,
        DateTimeOffset from, DateTimeOffset until, CancellationToken cancellationToken)
    {
        var existing = await store.ListFromOriginAsync(GrantOrigin.Reservation, reservationId, cancellationToken);
        var wanted = subjectIds.ToHashSet();
        var changed = false;
        foreach (var grant in existing)
        {
            if (!wanted.Remove(grant.SubjectId) || grant.TargetId != spaceId || grant.ValidFrom != from || grant.ValidUntil != until)
            {
                store.Remove(grant);
                changed = true;
            }
        }

        var now = clock.GetUtcNow();
        foreach (var subject in wanted.Where(s => !existing.Any(g => g.SubjectId == s && g.TargetId == spaceId && g.ValidFrom == from && g.ValidUntil == until)))
        {
            store.Add(Grant.FromReservation(siteId, reservationId, subject, spaceId, from, until, now));
            changed = true;
        }

        if (changed)
        {
            await store.SaveChangesAsync(cancellationToken);
        }
    }
}

internal sealed class OccupancyGrants(IGrantStore store, TimeProvider clock) : IGroupAccessListener
{
    public async Task GroupAccessChangedAsync(Guid siteId, Guid unitId, IReadOnlyList<GroupAccess> access, CancellationToken cancellationToken)
    {
        var existing = await store.ListFromUnitAsync(unitId, cancellationToken);
        var wanted = access.ToDictionary(a => (a.SubjectId, a.SpaceId));
        var changed = false;
        foreach (var grant in existing)
        {
            if (!wanted.TryGetValue((grant.SubjectId, grant.TargetId), out var want)
                || want.ValidFrom != grant.ValidFrom || want.ValidUntil != grant.ValidUntil)
            {
                store.Remove(grant);
                changed = true;
            }
            else
            {
                wanted.Remove((grant.SubjectId, grant.TargetId));
            }
        }

        var now = clock.GetUtcNow();
        foreach (var want in wanted.Values)
        {
            store.Add(Grant.FromOccupancy(siteId, unitId, want.SubjectId, want.SpaceId, want.ValidFrom, want.ValidUntil, now));
            changed = true;
        }

        if (changed)
        {
            await store.SaveChangesAsync(cancellationToken);
        }
    }
}

/// <summary>
/// Compila la política de un punto de acceso (cobertura por subárbol, design decisión 5) y simula pasadas con la misma
/// decisión que usa el firmware. La simulación no registra eventos ni descuenta usos.
/// </summary>
internal sealed class AccessPolicyService(
    IGrantStore grants,
    IScheduleStore schedules,
    ICredentialStore credentials,
    ISiteDirectory sites,
    ISpaceDirectory spaces,
    IUnitDirectory units,
    CredentialKey key,
    TimeProvider clock) : IAccessPolicyService
{
    public const int OffsetHorizonDays = 400;

    public async Task<AccessResult<CompiledPolicy>> CompileAsync(Guid accessPointId, CancellationToken cancellationToken)
    {
        if (await spaces.GetAccessPointAsync(accessPointId, cancellationToken) is not { } point
            || await sites.GetTimeZoneAsync(point.SiteId, cancellationToken) is not { } timeZone)
        {
            return AccessResult<CompiledPolicy>.NotFound();
        }

        var now = clock.GetUtcNow();
        var subtree = await spaces.GetSubtreeIdsAsync(point.ToSpaceId, cancellationToken) ?? [];
        var covering = await grants.ListCoveringAsync(point.SiteId, subtree, point.Id, cancellationToken);
        if (await spaces.GetSpaceAsync(point.ToSpaceId, cancellationToken) is { ReservationRequired: true } reserved)
        {
            // Puerta de un espacio con reserva (D-43): cuentan las reservas; con alcance guests, también lo de los integrantes.
            // Las denegaciones no se filtran nunca.
            var members = reserved.ReservationScope == ReservationScopeNames.Guests
                ? await units.MemberSubjectIdsAsync(point.SiteId, cancellationToken)
                : new HashSet<Guid>();
            covering = covering
                .Where(g => g.Effect == GrantEffect.Deny || g.Origin == GrantOrigin.Reservation || members.Contains(g.SubjectId))
                .ToList();
        }

        var scheduleIds = covering.Where(g => g.ScheduleId is not null).Select(g => g.ScheduleId!.Value).Distinct().ToList();
        var windows = scheduleIds.Count == 0
            ? new Dictionary<Guid, IReadOnlyList<ScheduleWindow>>()
            : (await schedules.FindManyAsync(scheduleIds, cancellationToken)).ToDictionary(s => s.Id, s => s.Windows);
        var siteCredentials = await credentials.ListBySiteAsync(point.SiteId, null, cancellationToken);

        var policy = PolicyCompiler.Compile(
            point.SiteId,
            point.Id,
            timeZone,
            Offsets(timeZone, now),
            siteCredentials
                .Where(c => !c.Suspended)
                .Select(c => new CompilableCredential(c.SubjectId, CredentialHash.ToPolicy(c.ValueHash), c.ValidFrom, c.ValidUntil, c.Type))
                .ToList(),
            covering.Select(g => new CompilableGrant(g.SubjectId, g.ScheduleId is { } s ? windows.GetValueOrDefault(s, []) : null,
                    g.ValidFrom, g.ValidUntil, g.Effect == GrantEffect.Deny, g.RemainingUses))
                .ToList(),
            now);
        return AccessResult<CompiledPolicy>.Ok(policy);
    }

    public async Task<AccessResult<SimulationResultDto>> SimulateAsync(Guid accessPointId, SimulationInput input, CancellationToken cancellationToken)
    {
        if (!AccessNames.TryParseCredentialType(input.CredentialType, out var type))
        {
            return AccessResult<SimulationResultDto>.Invalid("CredentialType", "Tipo de credencial inválido: rf, card, pin o document.");
        }

        var presentation = input.Presentation ?? PresentationNames.Scanned;
        if (!PresentationNames.All.Contains(presentation))
        {
            return AccessResult<SimulationResultDto>.Invalid("Presentation", "Presentación inválida: scanned o typed.");
        }

        // El documento se presenta como en la puerta: escaneado trae tipo y país; tipeado es un DNI argentino.
        var credentialValue = input.CredentialValue;
        if (type == CredentialType.Document)
        {
            var documentType = presentation == PresentationNames.Typed ? "dni" : input.DocumentType ?? "dni";
            var country = presentation == PresentationNames.Typed ? "AR" : input.IssuingCountry ?? "AR";
            credentialValue = CredentialHash.DocumentValue(documentType, country, input.CredentialValue);
        }

        var compiled = await CompileAsync(accessPointId, cancellationToken);
        if (compiled.Value is not { } policy)
        {
            return AccessResult<SimulationResultDto>.NotFound();
        }

        string hash;
        string? pinHash = null;
        try
        {
            hash = CredentialHash.ToPolicy(CredentialHash.Compute(key.Master, policy.SiteId, type, credentialValue));
            if (!string.IsNullOrEmpty(input.Pin))
            {
                pinHash = CredentialHash.ToPolicy(CredentialHash.Compute(key.Master, policy.SiteId, CredentialType.Pin, input.Pin));
            }
        }
        catch (DomainValidationException e)
        {
            return AccessResult<SimulationResultDto>.Invalid("CredentialValue", e.Message);
        }

        var decision = AccessDecision.Evaluate(policy, hash, input.At ?? clock.GetUtcNow(), presentation, pinHash);
        return AccessResult<SimulationResultDto>.Ok(new SimulationResultDto(decision.Decision, decision.Reason, policy.Hash!));
    }

    /// <summary>
    /// Desplazamiento vigente y transiciones de los próximos 400 días (tzdb incluida, no del sistema operativo).
    /// </summary>
    public static IReadOnlyList<PolicyOffset> Offsets(string timeZone, DateTimeOffset now)
    {
        var zone = DateTimeZoneProviders.Tzdb[timeZone];
        var start = Instant.FromDateTimeOffset(now);
        var intervals = zone.GetZoneIntervals(start, start + Duration.FromDays(OffsetHorizonDays)).ToList();
        return intervals
            .Select((interval, index) => new PolicyOffset(
                index == 0 ? null : interval.Start.ToUnixTimeSeconds(),
                interval.WallOffset.Seconds))
            .ToList();
    }
}

internal sealed class SiteCredentialKeys(CredentialKey key) : ISiteCredentialKeys
{
    public byte[] GetSiteKey(Guid siteId) => CredentialHash.SiteKey(key.Master, siteId);
}

internal sealed class CredentialLookup(ICredentialStore credentials) : ICredentialLookup
{
    public async Task<CredentialReference?> FindByHashAsync(Guid siteId, string policyHash, CancellationToken cancellationToken) =>
        CredentialHash.TryFromPolicy(policyHash) is { Length: 32 } hash
        && await credentials.FindByHashAsync(siteId, hash, cancellationToken) is { } credential
            ? new CredentialReference(credential.Id, credential.SubjectId)
            : null;
}

/// <summary>
/// Descuento de usos por eventos de dispositivos (design de add-device-sync-protocol, decisión 7). Con varios dispositivos
/// sin red, el límite es eventual: cada uno decidió con su política; acá solo se evita bajar de cero.
/// </summary>
internal sealed class GrantUses(
    IGrantStore grants,
    IScheduleStore schedules,
    ICredentialStore credentials,
    ISiteDirectory sites,
    ISpaceDirectory spaces) : IGrantUses
{
    public async Task<bool> ConsumeAsync(Guid siteId, Guid accessPointId, Guid credentialId, DateTimeOffset occurredAt,
        CancellationToken cancellationToken)
    {
        if (await credentials.FindAsync(credentialId, cancellationToken) is not { } credential || credential.SiteId != siteId
            || await spaces.GetAccessPointAsync(accessPointId, cancellationToken) is not { } point || point.SiteId != siteId
            || await sites.GetTimeZoneAsync(siteId, cancellationToken) is not { } timeZone)
        {
            return false;
        }

        var subtree = await spaces.GetSubtreeIdsAsync(point.ToSpaceId, cancellationToken) ?? [];
        var candidates = (await grants.ListCoveringAsync(siteId, subtree, point.Id, cancellationToken))
            .Where(g => g.SubjectId == credential.SubjectId && g.Effect == GrantEffect.Allow && Valid(g, occurredAt))
            .ToList();
        var scheduleIds = candidates.Where(g => g.ScheduleId is not null).Select(g => g.ScheduleId!.Value).Distinct().ToList();
        var windows = scheduleIds.Count == 0
            ? new Dictionary<Guid, IReadOnlyList<ScheduleWindow>>()
            : (await schedules.FindManyAsync(scheduleIds, cancellationToken)).ToDictionary(s => s.Id, s => s.Windows);
        var (day, minute) = LocalTime(timeZone, occurredAt);
        var applicable = candidates
            .Where(g => g.ScheduleId is not { } s
                        || windows.GetValueOrDefault(s, []).Any(w => (w.Days & (1 << day)) != 0 && w.From <= minute && minute < w.To))
            .ToList();

        if (applicable.Any(g => g.RemainingUses is null))
        {
            return true;
        }

        foreach (var grant in applicable.Where(g => g.RemainingUses > 0)
                     .OrderBy(g => g.ValidUntil ?? DateTimeOffset.MaxValue).ThenBy(g => g.CreatedAt).ThenBy(g => g.Id))
        {
            if (await grants.ConsumeUseAsync(grant.Id, cancellationToken))
            {
                break;
            }
        }

        return true;
    }

    private static bool Valid(Grant grant, DateTimeOffset at) =>
        (grant.ValidFrom is not { } from || from <= at) && (grant.ValidUntil is not { } until || at < until);

    /// <summary>Día (0 = lunes) y minuto locales del instante en la zona del sitio.</summary>
    internal static (int Day, int Minute) LocalTime(string timeZone, DateTimeOffset at)
    {
        var local = Instant.FromDateTimeOffset(at).InZone(DateTimeZoneProviders.Tzdb[timeZone]);
        return ((int)local.DayOfWeek - 1, local.Hour * 60 + local.Minute);
    }
}

