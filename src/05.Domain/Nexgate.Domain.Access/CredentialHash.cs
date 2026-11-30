using System.Security.Cryptography;
using System.Text;

namespace Nexgate.Domain.Access;

/// <summary>
/// HMAC de credenciales con una clave por sitio (design de add-access-evaluator, decisión 2). La clave del sitio se
/// deriva de la clave maestra; el dispositivo del sitio recibe la clave del sitio y calcula el mismo HMAC sobre lo que lee.
/// </summary>
public static class CredentialHash
{
    private const string SiteKeyLabel = "nexgate/credential-site/v1/";

    /// <summary>
    /// Normaliza el valor: sin espacios alrededor; rf, tarjeta y documento en mayúsculas; el PIN tal cual. El documento
    /// es <c>TIPO:PAÍS:NÚMERO</c> (<see cref="DocumentValue"/>).
    /// </summary>
    public static string Normalize(CredentialType type, string? value)
    {
        var trimmed = value?.Trim() ?? string.Empty;
        if (trimmed.Length is 0 or > Service.Access.Contracts.AccessLimits.CredentialValueMaxLength)
        {
            throw new DomainValidationException("Value", "El valor de la credencial tiene entre 1 y 64 caracteres.");
        }

        return type == CredentialType.Pin ? trimmed : trimmed.ToUpperInvariant();
    }

    /// <summary>
    /// Valor del documento que se hashea, el mismo que arma el dispositivo: tipo, país emisor y número ya normalizados
    /// por el padrón (sin puntos ni espacios). Con el teclado el dispositivo arma <c>DNI:AR:&lt;dígitos&gt;</c>.
    /// </summary>
    public static string DocumentValue(string documentType, string issuingCountry, string documentNumber) =>
        $"{documentType}:{issuingCountry}:{NormalizeDocumentNumber(documentNumber)}".ToUpperInvariant();

    /// <summary>Sin los separadores habituales (".", "-", espacio), como el padrón: "30.123.456" es "30123456".</summary>
    public static string NormalizeDocumentNumber(string number) =>
        new string(number.Trim().Where(c => c is not ('.' or '-' or ' ')).ToArray()).ToUpperInvariant();

    public static byte[] SiteKey(byte[] masterKey, Guid siteId) =>
        HMACSHA256.HashData(masterKey, Encoding.UTF8.GetBytes(SiteKeyLabel + siteId.ToString("D")));

    /// <summary>HMAC-SHA256(claveDelSitio, tipo + ":" + valorNormalizado).</summary>
    public static byte[] Compute(byte[] masterKey, Guid siteId, CredentialType type, string? value) =>
        HMACSHA256.HashData(SiteKey(masterKey, siteId), Encoding.UTF8.GetBytes(AccessNames.ToName(type) + ":" + Normalize(type, value)));

    /// <summary>Representación del hash en la política compilada (base64url sin relleno).</summary>
    public static string ToPolicy(byte[] hash) =>
        Convert.ToBase64String(hash).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    /// <summary>Inverso de <see cref="ToPolicy"/>; null si no es base64url válido.</summary>
    public static byte[]? TryFromPolicy(string? value)
    {
        if (string.IsNullOrEmpty(value) || value.Length > 100)
        {
            return null;
        }

        var s = value.Replace('-', '+').Replace('_', '/');
        try
        {
            return Convert.FromBase64String(s.PadRight(s.Length + (4 - s.Length % 4) % 4, '='));
        }
        catch (FormatException)
        {
            return null;
        }
    }
}
