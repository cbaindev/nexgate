using System.Security.Cryptography;
using Microsoft.Extensions.Options;
using Nexgate.Domain.People;
using Nexgate.Service.People;
using Nexgate.Service.People.Contracts;

namespace Nexgate.Test.Api;

/// <summary>Normalización y validación de la ficha, y cifrado del padrón (design de add-people-registry, decisiones 2 y 3).</summary>
public class PeopleUnitTests
{
    private static readonly DateOnly Today = new(2026, 11, 23);

    private static PersonRecordDto Valid(string type = "dni", string number = "30.123.456", string country = "ar") => new(
        type, country, number, "  Pérez   Gómez ", "Ana  María", new DateOnly(1985, 4, 12), "f", "ar", "+54 351 555-0101", " ana@ejemplo.test ",
        new AddressDto("Av. Colón", "1234", null, " ", "Córdoba", "Córdoba", null, "AR"));

    [Fact]
    public void A_valid_record_is_normalized()
    {
        var record = PersonRecords.Normalize(Valid(), Today, out var errors);

        Assert.Empty(errors);
        Assert.NotNull(record);
        Assert.Equal(new DocumentKey("dni", "AR", "30123456"), record.Document);
        Assert.Equal(("Pérez Gómez", "Ana María", "F", "AR", "ana@ejemplo.test"),
            (record.LastNames, record.FirstNames, record.Sex, record.Nationality, record.Email));
        Assert.Null(record.Address.Apartment);
    }

    [Theory]
    [InlineData("dni", "30.123.456", "30123456")]
    [InlineData("dni", "1234567", "1234567")]
    [InlineData("passport", "aab-123 456", "AAB123456")]
    [InlineData("foreign_id", "x.1234", "X1234")]
    public void Document_numbers_are_normalized_by_type(string type, string number, string expected)
    {
        Assert.Equal(expected, PersonRecords.NormalizeKey(new DocumentKeyDto(type, "AR", number), out _)!.Number);
    }

    [Theory]
    [InlineData("dni", "123456")]
    [InlineData("dni", "123456789")]
    [InlineData("dni", "30A23456")]
    [InlineData("dni", "30/123/456")]
    [InlineData("passport", "AB1")]
    [InlineData("passport", "ÑANDÚ1234")]
    [InlineData("foreign_id", "123456789012345678901")]
    public void Document_numbers_with_characters_or_lengths_not_allowed_are_rejected(string type, string number)
    {
        Assert.Null(PersonRecords.NormalizeKey(new DocumentKeyDto(type, "AR", number), out var errors));
        Assert.Equal(["DocumentNumber"], errors.Keys);
        Assert.DoesNotContain(number, errors.Values.Single());
    }

    [Theory]
    [InlineData("libreta")]
    [InlineData("")]
    public void Only_dni_passport_and_foreign_id_are_document_types(string type)
    {
        Assert.Null(PersonRecords.NormalizeKey(new DocumentKeyDto(type, "AR", "30123456"), out var errors));
        Assert.Contains("DocumentType", errors.Keys);
    }

    [Fact]
    public void Every_invalid_field_is_listed()
    {
        var dto = Valid() with
        {
            LastNames = " ",
            BirthDate = Today.AddDays(1),
            Sex = "Z",
            Nationality = "QQ",
            Email = "sin-arroba",
            Phone = "12",
            Address = new AddressDto(null, "1", null, null, "Córdoba", null, "123456789012", "XX")
        };

        Assert.Null(PersonRecords.Normalize(dto, Today, out var errors));

        Assert.Equal(
            ["Address.Country", "Address.PostalCode", "Address.Province", "Address.Street", "BirthDate", "Email", "LastNames", "Nationality", "Phone", "Sex"],
            errors.Keys.Order().ToArray());
        Assert.Equal("Los apellidos son obligatorios.", errors["LastNames"]);
        Assert.Equal("La calle es obligatoria.", errors["Address.Street"]);
    }

    [Fact]
    public void Birth_dates_before_1900_are_rejected_and_today_is_accepted()
    {
        Assert.Null(PersonRecords.Normalize(Valid() with { BirthDate = new DateOnly(1899, 12, 31) }, Today, out _));
        Assert.NotNull(PersonRecords.Normalize(Valid() with { BirthDate = Today }, Today, out _));
    }

    [Fact]
    public void The_changed_fields_are_named_without_values()
    {
        var before = PersonRecords.Normalize(Valid(), Today, out _)!;
        var after = PersonRecords.Normalize(Valid() with { Phone = "+54 11 4444-0000", Address = Valid().Address! with { City = "Río Cuarto" } }, Today, out _)!;

        Assert.Equal(["Phone", "Address.City"], before.ChangedFields(after));
    }

    // --- Cifrado ---

    private static PersonCipher Cipher(string? key = null) => new(Options.Create(new PeopleOptions
    {
        EncryptionKey = key ?? Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
        LookupKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
    }));

    [Fact]
    public void A_record_round_trips_and_each_write_uses_a_new_nonce()
    {
        var cipher = Cipher();
        var record = PersonRecords.Normalize(Valid(), Today, out _)!;
        var id = Guid.NewGuid();

        var first = cipher.Encrypt(id, record);
        var second = cipher.Encrypt(id, record);

        Assert.Equal(record, cipher.Decrypt(id, first));
        Assert.NotEqual(first, second);
        Assert.Equal(PersonCipher.CurrentKeyVersion, first[0]);
    }

    [Fact]
    public void A_tampered_record_or_one_moved_to_another_row_does_not_decrypt()
    {
        var cipher = Cipher();
        var record = PersonRecords.Normalize(Valid(), Today, out _)!;
        var id = Guid.NewGuid();
        var data = cipher.Encrypt(id, record);
        var tampered = (byte[])data.Clone();
        tampered[^1] ^= 0x01;

        Assert.ThrowsAny<CryptographicException>(() => cipher.Decrypt(id, tampered));
        Assert.ThrowsAny<CryptographicException>(() => cipher.Decrypt(Guid.NewGuid(), data));
        Assert.ThrowsAny<CryptographicException>(() => Cipher().Decrypt(id, data));
    }

    [Fact]
    public void The_key_hash_depends_on_type_country_and_number()
    {
        var cipher = Cipher();

        var dni = cipher.KeyHash(new DocumentKey("dni", "AR", "30123456"));

        Assert.Equal(dni, cipher.KeyHash(new DocumentKey("dni", "AR", "30123456")));
        Assert.NotEqual(dni, cipher.KeyHash(new DocumentKey("passport", "AR", "30123456")));
        Assert.NotEqual(dni, cipher.KeyHash(new DocumentKey("dni", "UY", "30123456")));
        Assert.Equal(32, dni.Length);
    }

    [Theory]
    [InlineData(null, null, "People:EncryptionKey")]
    [InlineData(PeopleOptions.DevelopmentEncryptionKey, PeopleOptions.DevelopmentLookupKey, "clave de desarrollo")]
    [InlineData("Y29ydGE=", "Y29ydGE=", "al menos 32 bytes")]
    public void The_application_refuses_to_start_outside_development_without_proper_keys(string? encryption, string? lookup, string message)
    {
        using var factory = new NexgateFactory
        {
            Environment = "Production",
            SigningKey = NexgateFactory.NewSigningKey(),
            PeopleEncryptionKey = encryption,
            PeopleLookupKey = lookup
        };

        var error = Assert.ThrowsAny<Exception>(() => factory.CreateClient());

        var validation = Assert.IsType<OptionsValidationException>(error.GetBaseException());
        Assert.Contains(message, validation.Message);
    }
}
