using System.Text;
using System.Text.RegularExpressions;
using Nexgate.Service.People.Contracts;

namespace Nexgate.Domain.People;

/// <summary>Clave de un documento ya normalizada: tipo, país emisor y número.</summary>
public sealed record DocumentKey(string DocumentType, string IssuingCountry, string Number)
{
    /// <summary>Texto que se firma con HMAC para buscar a la persona (design, decisión 2).</summary>
    public string Canonical => $"{DocumentType}|{IssuingCountry}|{Number}";
}

/// <summary>Domicilio normalizado.</summary>
public sealed record Address(
    string Street,
    string Number,
    string? Floor,
    string? Apartment,
    string City,
    string Province,
    string? PostalCode,
    string Country);

/// <summary>
/// Ficha de una persona ya normalizada y válida (design, decisión 3). Solo se construye con <see cref="PersonRecords.Normalize"/>.
/// </summary>
public sealed record PersonRecord(
    DocumentKey Document,
    string LastNames,
    string FirstNames,
    DateOnly BirthDate,
    string Sex,
    string Nationality,
    string Phone,
    string Email,
    Address Address)
{
    public PersonRecordDto ToDto() => new(
        Document.DocumentType, Document.IssuingCountry, Document.Number, LastNames, FirstNames, BirthDate, Sex, Nationality,
        Phone, Email,
        new AddressDto(Address.Street, Address.Number, Address.Floor, Address.Apartment, Address.City, Address.Province,
            Address.PostalCode, Address.Country));

    public PersonSummaryDto ToSummary() =>
        new(LastNames, FirstNames, Document.DocumentType, Document.IssuingCountry, Document.Number);

    /// <summary>Nombres de los campos que cambian de esta ficha a la otra (para la auditoría: nunca los valores).</summary>
    public IReadOnlyList<string> ChangedFields(PersonRecord other)
    {
        var changed = new List<string>();
        void Check(string field, object? a, object? b)
        {
            if (!Equals(a, b))
            {
                changed.Add(field);
            }
        }

        Check(nameof(PersonRecordDto.DocumentType), Document.DocumentType, other.Document.DocumentType);
        Check(nameof(PersonRecordDto.IssuingCountry), Document.IssuingCountry, other.Document.IssuingCountry);
        Check(nameof(PersonRecordDto.DocumentNumber), Document.Number, other.Document.Number);
        Check(nameof(LastNames), LastNames, other.LastNames);
        Check(nameof(FirstNames), FirstNames, other.FirstNames);
        Check(nameof(BirthDate), BirthDate, other.BirthDate);
        Check(nameof(Sex), Sex, other.Sex);
        Check(nameof(Nationality), Nationality, other.Nationality);
        Check(nameof(Phone), Phone, other.Phone);
        Check(nameof(Email), Email, other.Email);
        Check("Address." + nameof(Address.Street), Address.Street, other.Address.Street);
        Check("Address." + nameof(Address.Number), Address.Number, other.Address.Number);
        Check("Address." + nameof(Address.Floor), Address.Floor, other.Address.Floor);
        Check("Address." + nameof(Address.Apartment), Address.Apartment, other.Address.Apartment);
        Check("Address." + nameof(Address.City), Address.City, other.Address.City);
        Check("Address." + nameof(Address.Province), Address.Province, other.Address.Province);
        Check("Address." + nameof(Address.PostalCode), Address.PostalCode, other.Address.PostalCode);
        Check("Address." + nameof(Address.Country), Address.Country, other.Address.Country);
        return changed;
    }
}

/// <summary>
/// Normalización y validación de la ficha y del documento. Los errores usan el nombre del campo de la solicitud y nunca
/// incluyen el valor recibido.
/// </summary>
public static partial class PersonRecords
{
    public static readonly DateOnly MinBirthDate = new(1900, 1, 1);

    /// <summary>Normaliza la ficha; si algo es inválido, devuelve null y cada campo con su mensaje.</summary>
    public static PersonRecord? Normalize(PersonRecordDto? dto, DateOnly today, out IReadOnlyDictionary<string, string> errors)
    {
        var e = new Dictionary<string, string>();
        errors = e;
        if (dto is null)
        {
            e[""] = "La ficha de la persona es obligatoria.";
            return null;
        }

        var document = NormalizeKey(new DocumentKeyDto(dto.DocumentType, dto.IssuingCountry, dto.DocumentNumber), e);
        var lastNames = Name(dto.LastNames, nameof(dto.LastNames), "Los apellidos", e);
        var firstNames = Name(dto.FirstNames, nameof(dto.FirstNames), "Los nombres", e);

        if (dto.BirthDate is not { } birthDate)
        {
            e[nameof(dto.BirthDate)] = "La fecha de nacimiento es obligatoria.";
        }
        else if (birthDate < MinBirthDate || birthDate > today)
        {
            e[nameof(dto.BirthDate)] = "La fecha de nacimiento debe estar entre 1900 y hoy.";
        }

        var sex = dto.Sex?.Trim().ToUpperInvariant();
        if (string.IsNullOrEmpty(sex))
        {
            e[nameof(dto.Sex)] = "El sexo es obligatorio.";
        }
        else if (!SexNames.All.Contains(sex))
        {
            e[nameof(dto.Sex)] = "Sexo inválido: F, M o X.";
        }

        var nationality = Country(dto.Nationality, nameof(dto.Nationality), "La nacionalidad", e);

        var phone = Collapse(dto.Phone);
        if (string.IsNullOrEmpty(phone))
        {
            e[nameof(dto.Phone)] = "El teléfono es obligatorio.";
        }
        else if (phone.Length < PersonLimits.PhoneMinLength || phone.Length > PersonLimits.PhoneMaxLength || !PhonePattern().IsMatch(phone))
        {
            e[nameof(dto.Phone)] = $"Teléfono inválido: de {PersonLimits.PhoneMinLength} a {PersonLimits.PhoneMaxLength} caracteres, con dígitos, +, espacios y guiones.";
        }

        var email = dto.Email?.Trim();
        if (string.IsNullOrEmpty(email))
        {
            e[nameof(dto.Email)] = "El correo es obligatorio.";
        }
        else if (email.Length > PersonLimits.EmailMaxLength || !EmailPattern().IsMatch(email))
        {
            e[nameof(dto.Email)] = "Correo inválido.";
        }

        var address = NormalizeAddress(dto.Address, e);

        if (e.Count > 0)
        {
            return null;
        }

        return new PersonRecord(document!, lastNames!, firstNames!, dto.BirthDate!.Value, sex!, nationality!, phone!, email!, address!);
    }

    /// <summary>Normaliza una clave de documento; si es inválida, devuelve null y cada campo con su mensaje.</summary>
    public static DocumentKey? NormalizeKey(DocumentKeyDto? dto, out IReadOnlyDictionary<string, string> errors)
    {
        var e = new Dictionary<string, string>();
        errors = e;
        return NormalizeKey(dto ?? new DocumentKeyDto(null, null, null), e);
    }

    private static DocumentKey? NormalizeKey(DocumentKeyDto dto, Dictionary<string, string> e)
    {
        var type = dto.DocumentType?.Trim().ToLowerInvariant();
        var typeOk = false;
        if (string.IsNullOrEmpty(type))
        {
            e[nameof(dto.DocumentType)] = "El tipo de documento es obligatorio.";
        }
        else if (!DocumentTypeNames.All.Contains(type))
        {
            e[nameof(dto.DocumentType)] = "Tipo de documento inválido: dni, passport o foreign_id.";
        }
        else
        {
            typeOk = true;
        }

        var country = Country(dto.IssuingCountry, nameof(dto.IssuingCountry), "El país emisor", e);
        var number = typeOk ? DocumentNumber(type!, dto.DocumentNumber, e) : null;
        if (!typeOk && string.IsNullOrWhiteSpace(dto.DocumentNumber))
        {
            e[nameof(dto.DocumentNumber)] = "El número de documento es obligatorio.";
        }

        return type is not null && typeOk && country is not null && number is not null ? new DocumentKey(type, country, number) : null;
    }

    private static string? DocumentNumber(string type, string? value, Dictionary<string, string> e)
    {
        const string field = nameof(DocumentKeyDto.DocumentNumber);
        if (string.IsNullOrWhiteSpace(value))
        {
            e[field] = "El número de documento es obligatorio.";
            return null;
        }

        // Separadores habituales que no forman parte del número: "30.123.456", "AB 123-456".
        var builder = new StringBuilder();
        foreach (var c in value.Trim())
        {
            if (c is '.' or '-' or ' ')
            {
                continue;
            }

            if (!char.IsAsciiLetterOrDigit(c))
            {
                builder.Clear();
                builder.Append('!');
                break;
            }

            builder.Append(char.ToUpperInvariant(c));
        }

        var number = builder.ToString();
        if (type == DocumentTypeNames.Dni)
        {
            if (!number.All(char.IsAsciiDigit) || number.Length < PersonLimits.DniMinDigits || number.Length > PersonLimits.DniMaxDigits)
            {
                e[field] = $"El DNI tiene de {PersonLimits.DniMinDigits} a {PersonLimits.DniMaxDigits} dígitos.";
                return null;
            }

            return number;
        }

        if (!number.All(char.IsAsciiLetterOrDigit) || number.Length < PersonLimits.OtherDocumentMinLength
            || number.Length > PersonLimits.OtherDocumentMaxLength)
        {
            e[field] = $"El número tiene de {PersonLimits.OtherDocumentMinLength} a {PersonLimits.OtherDocumentMaxLength} letras o dígitos.";
            return null;
        }

        return number;
    }

    private static Address? NormalizeAddress(AddressDto? dto, Dictionary<string, string> e)
    {
        const string prefix = nameof(PersonRecordDto.Address) + ".";
        if (dto is null)
        {
            e[nameof(PersonRecordDto.Address)] = "El domicilio es obligatorio.";
            return null;
        }

        var before = e.Count;
        var street = Text(dto.Street, prefix + nameof(dto.Street), "La calle", PersonLimits.StreetMaxLength, true, e);
        var number = Text(dto.Number, prefix + nameof(dto.Number), "El número", PersonLimits.StreetNumberMaxLength, true, e);
        var floor = Text(dto.Floor, prefix + nameof(dto.Floor), "El piso", PersonLimits.FloorMaxLength, false, e);
        var apartment = Text(dto.Apartment, prefix + nameof(dto.Apartment), "El departamento", PersonLimits.ApartmentMaxLength, false, e);
        var city = Text(dto.City, prefix + nameof(dto.City), "La localidad", PersonLimits.CityMaxLength, true, e);
        var province = Text(dto.Province, prefix + nameof(dto.Province), "La provincia", PersonLimits.ProvinceMaxLength, true, e);
        var postalCode = Text(dto.PostalCode, prefix + nameof(dto.PostalCode), "El código postal", PersonLimits.PostalCodeMaxLength, false, e);
        var country = Country(dto.Country, prefix + nameof(dto.Country), "El país", e);
        return e.Count > before ? null : new Address(street!, number!, floor, apartment, city!, province!, postalCode, country!);
    }

    private static string? Name(string? value, string field, string label, Dictionary<string, string> e) =>
        Text(value, field, label, PersonLimits.NameMaxLength, true, e);

    private static string? Text(string? value, string field, string label, int max, bool required, Dictionary<string, string> e)
    {
        var text = Collapse(value);
        if (string.IsNullOrEmpty(text))
        {
            if (required)
            {
                e[field] = $"{label} {Required(label)}";
            }

            return null;
        }

        if (text.Length > max)
        {
            e[field] = $"{label} no puede superar {max} caracteres.";
            return null;
        }

        return text;
    }

    /// <summary>"es obligatorio" concordado con el artículo de la etiqueta ("Los apellidos", "La calle", "El país").</summary>
    private static string Required(string label) =>
        label.StartsWith("Los ", StringComparison.Ordinal) ? "son obligatorios."
        : label.StartsWith("La ", StringComparison.Ordinal) ? "es obligatoria."
        : "es obligatorio.";

    private static string? Country(string? value, string field, string label, Dictionary<string, string> e)
    {
        var code = value?.Trim().ToUpperInvariant();
        if (string.IsNullOrEmpty(code))
        {
            e[field] = $"{label} {Required(label)}";
            return null;
        }

        if (!Countries.IsKnown(code))
        {
            e[field] = $"{label}: país desconocido.";
            return null;
        }

        return code;
    }

    /// <summary>Recorta y colapsa los espacios repetidos; null o vacío queda null.</summary>
    private static string? Collapse(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        return WhitespacePattern().Replace(value.Trim(), " ");
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex WhitespacePattern();

    [GeneratedRegex(@"^\+?[0-9][0-9 \-]*[0-9]$")]
    private static partial Regex PhonePattern();

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial Regex EmailPattern();
}
