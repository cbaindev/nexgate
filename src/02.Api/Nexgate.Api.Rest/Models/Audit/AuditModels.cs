using System.ComponentModel.DataAnnotations;

namespace Nexgate.Api.Rest.Models.Audit;

/// <summary>Nueva retención del registro de operaciones, entre 30 y 3650 días.</summary>
public sealed record UpdateAuditRetentionRequest(
    [Required(ErrorMessage = "Los días son obligatorios")] int? OperationDays);
