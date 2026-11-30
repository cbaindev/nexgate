using System.Security.Cryptography;

namespace Nexgate.Test.Api;

/// <summary>
/// Fichas de prueba del padrón. El padrón es global y la base de pruebas se comparte entre pruebas, así que cada ficha usa
/// un DNI al azar salvo que la prueba fije uno.
/// </summary>
public static class PersonData
{
    public static string NewDni() => RandomNumberGenerator.GetInt32(10_000_000, 99_999_999).ToString();

    public static object Record(
        string? dni = null,
        string lastNames = "Pérez Gómez",
        string firstNames = "Ana María",
        string phone = "+54 351 555-0101",
        string documentType = "dni",
        string issuingCountry = "AR",
        string email = "ana.perez@ejemplo.test") => new
        {
            documentType,
            issuingCountry,
            documentNumber = dni ?? NewDni(),
            lastNames,
            firstNames,
            birthDate = "1985-04-12",
            sex = "F",
            nationality = "AR",
            phone,
            email,
            address = new
            {
                street = "Av. Colón",
                number = "1234",
                floor = "5",
                apartment = "B",
                city = "Córdoba",
                province = "Córdoba",
                postalCode = "5000",
                country = "AR"
            }
        };

    /// <summary>Cuerpo del alta de un sujeto con una ficha nueva (o la del DNI indicado).</summary>
    public static object Subject(string? alias = null, string? dni = null, string lastNames = "Pérez Gómez", string firstNames = "Ana María") =>
        new { alias, person = Record(dni, lastNames, firstNames) };
}
