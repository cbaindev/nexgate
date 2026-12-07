using System.ComponentModel.DataAnnotations;
using Nexgate.Service.Occupancy.Contracts;

namespace Nexgate.Api.Rest.Models.Access;

// Solicitudes de los grupos (add-occupancy-model). Los atributos van sobre los parámetros del constructor.

/// <summary>Alta de una ocupación en un espacio, con su titular y la vigencia del espacio ocupado (D-47).</summary>
public sealed record CreateGroupRequest(
    [Required(ErrorMessage = "El titular es obligatorio")]
    Guid? HolderSubjectId,
    [Required(ErrorMessage = "El espacio es obligatorio")]
    Guid? SpaceId,
    DateTimeOffset? ValidFrom,
    DateTimeOffset? ValidUntil);

public sealed record AddMemberRequest(
    [Required(ErrorMessage = "La persona es obligatoria")]
    Guid? SubjectId,
    [AllowedValues(null, MembershipRoleNames.Member, MembershipRoleNames.CoHolder, ErrorMessage = "Rol inválido: member o co_holder")]
    string? Role,
    DateTimeOffset? ValidFrom,
    DateTimeOffset? ValidUntil);

public sealed record ChangeRoleRequest(
    [Required(ErrorMessage = "El rol es obligatorio")]
    [AllowedValues(MembershipRoleNames.Member, MembershipRoleNames.CoHolder, ErrorMessage = "Rol inválido: member o co_holder")]
    string? Role);

public sealed record OccupyRequest(
    [Required(ErrorMessage = "El espacio es obligatorio")]
    Guid? SpaceId,
    DateTimeOffset? ValidFrom,
    DateTimeOffset? ValidUntil);

public sealed record DelegateRequest(
    [Required(ErrorMessage = "La persona es obligatoria")]
    Guid? SubjectId,
    [Required(ErrorMessage = "Falta quién delega (titular o co-titular)")]
    Guid? GrantedBy,
    DateTimeOffset? ValidFrom,
    DateTimeOffset? ValidUntil);
