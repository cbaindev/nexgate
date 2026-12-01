using System.ComponentModel.DataAnnotations;
using Nexgate.Service.Occupancy.Contracts;

namespace Nexgate.Api.Rest.Models.Access;

// Solicitudes de los grupos (add-occupancy-model). Los atributos van sobre los parámetros del constructor.

/// <summary>Alta de un grupo con su titular.</summary>
public sealed record CreateGroupRequest(
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [StringLength(UnitLimits.NameMaxLength, ErrorMessage = "El nombre no puede superar 100 caracteres")]
    string? Name,
    [Required(ErrorMessage = "El tipo es obligatorio")]
    [AllowedValues(UnitKindNames.Household, UnitKindNames.Office, ErrorMessage = "Tipo de ocupación inválido: household u office")]
    string? Kind,
    [Required(ErrorMessage = "El titular es obligatorio")]
    Guid? HolderSubjectId);

public sealed record UpdateGroupRequest(
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [StringLength(UnitLimits.NameMaxLength, ErrorMessage = "El nombre no puede superar 100 caracteres")]
    string? Name,
    [Required(ErrorMessage = "El tipo es obligatorio")]
    [AllowedValues(UnitKindNames.Household, UnitKindNames.Office, ErrorMessage = "Tipo de ocupación inválido: household u office")]
    string? Kind);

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
