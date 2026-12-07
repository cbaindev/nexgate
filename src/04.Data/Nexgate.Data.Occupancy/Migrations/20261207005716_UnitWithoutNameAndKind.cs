using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Nexgate.Data.Occupancy.Migrations
{
    /// <inheritdoc />
    public partial class UnitWithoutNameAndKind : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Las ocupaciones dejan de tener nombre y tipo (D-47): se reconocen por sus espacios y su titular.
            migrationBuilder.DropIndex(
                name: "ux_unit_site_name",
                schema: "occupancy",
                table: "unit");

            migrationBuilder.DropColumn(
                name: "kind",
                schema: "occupancy",
                table: "unit");

            migrationBuilder.DropColumn(
                name: "name",
                schema: "occupancy",
                table: "unit");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "kind",
                schema: "occupancy",
                table: "unit",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "name",
                schema: "occupancy",
                table: "unit",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            // Sin nombre (D-47) no hay uno que reponer: cada ocupación recupera uno distinto, su identificador, y el tipo
            // por defecto. RLS está forzado también para el dueño: se suspende solo durante esta actualización.
            migrationBuilder.Sql("ALTER TABLE \"occupancy\".\"unit\" NO FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql("UPDATE \"occupancy\".\"unit\" SET name = id::text, kind = 'household';");
            migrationBuilder.Sql("ALTER TABLE \"occupancy\".\"unit\" FORCE ROW LEVEL SECURITY;");

            migrationBuilder.CreateIndex(
                name: "ux_unit_site_name",
                schema: "occupancy",
                table: "unit",
                columns: new[] { "site_id", "name" },
                unique: true);
        }
    }
}
