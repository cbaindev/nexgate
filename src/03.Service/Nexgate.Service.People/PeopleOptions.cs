using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Nexgate.Domain.People;

namespace Nexgate.Service.People;

/// <summary>Configuración del padrón (sección <c>People</c>).</summary>
public sealed class PeopleOptions
{
    public const string SectionName = "People";

    /// <summary>
    /// Clave (base64, al menos 32 bytes) de la que se deriva la clave AES-256-GCM de las fichas. En Development, si falta,
    /// se usa <see cref="DevelopmentEncryptionKey"/>; fuera de Development es obligatoria y no puede ser esa.
    /// </summary>
    public string? EncryptionKey { get; set; }

    /// <summary>Clave HMAC (base64, al menos 32 bytes) de la clave de búsqueda por documento. Mismas reglas.</summary>
    public string? LookupKey { get; set; }

    /// <summary>Búsquedas por documento por minuto y por usuario.</summary>
    public int LookupPermitsPerMinute { get; set; } = 20;

    /// <summary>Claves fijas y públicas solo para desarrollo: las fichas cargadas sobreviven a los reinicios.</summary>
    public const string DevelopmentEncryptionKey = "bmV4Z2F0ZS1kZXNhcnJvbGxvLWNpZnJhZG8tcGFkcm9uLTAx";

    public const string DevelopmentLookupKey = "bmV4Z2F0ZS1kZXNhcnJvbGxvLWJ1c3F1ZWRhLXBhZHJvbi0wMQ==";

    public const int MinimumKeyBytes = 32;
}

public sealed class PeopleOptionsValidator(IHostEnvironment environment) : IValidateOptions<PeopleOptions>
{
    public ValidateOptionsResult Validate(string? name, PeopleOptions options)
    {
        var failures = new[]
            {
                Check("People:EncryptionKey", options.EncryptionKey, PeopleOptions.DevelopmentEncryptionKey),
                Check("People:LookupKey", options.LookupKey, PeopleOptions.DevelopmentLookupKey),
                options.LookupPermitsPerMinute < 1 ? "People:LookupPermitsPerMinute debe ser mayor que cero." : null
            }
            .OfType<string>()
            .ToList();
        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }

    private string? Check(string setting, string? key, string developmentKey)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            return environment.IsDevelopment() ? null : $"{setting} es obligatoria fuera del entorno Development.";
        }

        if (!environment.IsDevelopment() && key == developmentKey)
        {
            return $"{setting} no puede ser la clave de desarrollo fuera del entorno Development.";
        }

        try
        {
            return Convert.FromBase64String(key).Length >= PeopleOptions.MinimumKeyBytes
                ? null
                : $"{setting} debe tener al menos {PeopleOptions.MinimumKeyBytes} bytes.";
        }
        catch (FormatException)
        {
            return $"{setting} debe estar en base64.";
        }
    }
}

/// <summary>
/// Cifrado de las fichas y clave de búsqueda (design, decisión 2). La ficha va en JSON cifrado con AES-256-GCM: un byte de
/// versión de clave, nonce aleatorio de 12 bytes, tag de 16 y el texto cifrado, con el id de la persona como dato
/// asociado (un cifrado no se puede mover a otra fila).
/// </summary>
public sealed class PersonCipher
{
    public const short CurrentKeyVersion = 1;
    private const int NonceSize = 12;
    private const int TagSize = 16;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly byte[] _encryptionKey;
    private readonly byte[] _lookupKey;

    public PersonCipher(IOptions<PeopleOptions> options)
    {
        var master = Convert.FromBase64String(
            string.IsNullOrWhiteSpace(options.Value.EncryptionKey) ? PeopleOptions.DevelopmentEncryptionKey : options.Value.EncryptionKey);
        _encryptionKey = HKDF.DeriveKey(HashAlgorithmName.SHA256, master, 32, info: "nexgate-people-record-v1"u8.ToArray());
        _lookupKey = Convert.FromBase64String(
            string.IsNullOrWhiteSpace(options.Value.LookupKey) ? PeopleOptions.DevelopmentLookupKey : options.Value.LookupKey);
    }

    public byte[] KeyHash(DocumentKey key) => HMACSHA256.HashData(_lookupKey, Encoding.UTF8.GetBytes(key.Canonical));

    public byte[] Encrypt(Guid personId, PersonRecord record)
    {
        var plaintext = JsonSerializer.SerializeToUtf8Bytes(record, Json);
        var output = new byte[1 + NonceSize + TagSize + plaintext.Length];
        output[0] = (byte)CurrentKeyVersion;
        var nonce = output.AsSpan(1, NonceSize);
        RandomNumberGenerator.Fill(nonce);
        using var aes = new AesGcm(_encryptionKey, TagSize);
        aes.Encrypt(nonce, plaintext, output.AsSpan(1 + NonceSize + TagSize), output.AsSpan(1 + NonceSize, TagSize), personId.ToByteArray());
        CryptographicOperations.ZeroMemory(plaintext);
        return output;
    }

    /// <summary>Descifra la ficha. Falla con <see cref="CryptographicException"/> si el cifrado fue manipulado o es de otra fila.</summary>
    public PersonRecord Decrypt(Guid personId, byte[] data)
    {
        if (data.Length < 1 + NonceSize + TagSize || data[0] != CurrentKeyVersion)
        {
            throw new CryptographicException("Ficha cifrada inválida o con una versión de clave desconocida.");
        }

        var plaintext = new byte[data.Length - 1 - NonceSize - TagSize];
        using var aes = new AesGcm(_encryptionKey, TagSize);
        aes.Decrypt(data.AsSpan(1, NonceSize), data.AsSpan(1 + NonceSize + TagSize), data.AsSpan(1 + NonceSize, TagSize), plaintext,
            personId.ToByteArray());
        try
        {
            return JsonSerializer.Deserialize<PersonRecord>(plaintext, Json)
                ?? throw new CryptographicException("Ficha cifrada vacía.");
        }
        finally
        {
            CryptographicOperations.ZeroMemory(plaintext);
        }
    }
}
