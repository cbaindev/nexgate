using System.Text.RegularExpressions;

namespace Nexgate.Common.BuildingBlocks.Correlation;

/// <summary>Convenciones del identificador de correlación de cada solicitud.</summary>
public static partial class CorrelationId
{
    public const string HeaderName = "X-Correlation-Id";
    public const string ItemKey = "nexgate.correlation-id";
    public const int MaxLength = 64;

    [GeneratedRegex("^[A-Za-z0-9._-]+$")]
    private static partial Regex SafeCharacters();

    /// <summary>Un valor entrante es aceptable si es corto y usa solo caracteres seguros.</summary>
    public static bool IsValid(string? value) =>
        !string.IsNullOrEmpty(value) && value.Length <= MaxLength && SafeCharacters().IsMatch(value);

    public static string Generate() => Guid.NewGuid().ToString("N");

    private static readonly AsyncLocal<string?> CurrentValue = new();

    /// <summary>
    /// Correlación del flujo en curso (la fija el middleware de cada solicitud). La usan quienes no tienen el
    /// <c>HttpContext</c> a mano, como el registro de operaciones y el log de sistema.
    /// </summary>
    public static string? Current
    {
        get => CurrentValue.Value;
        set => CurrentValue.Value = value;
    }
}
