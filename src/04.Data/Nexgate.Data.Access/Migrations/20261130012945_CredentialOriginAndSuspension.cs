using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Nexgate.Data.Access.Migrations
{
    /// <summary>
    /// Origen de cada credencial (manual o derivada del padrón, como el documento) y su suspensión (add-entry-methods,
    /// D-40). Las credenciales existentes quedan manuales y habilitadas.
    /// </summary>
    public partial class CredentialOriginAndSuspension : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "origin",
                schema: "access",
                table: "credential",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "manual");

            migrationBuilder.AddColumn<bool>(
                name: "suspended",
                schema: "access",
                table: "credential",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "origin",
                schema: "access",
                table: "credential");

            migrationBuilder.DropColumn(
                name: "suspended",
                schema: "access",
                table: "credential");
        }
    }
}
