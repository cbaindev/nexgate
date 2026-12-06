using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Nexgate.Data.Spaces.Migrations
{
    /// <inheritdoc />
    public partial class SpaceReservationRules : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<TimeOnly>(
                name: "reservation_closes_at",
                schema: "spaces",
                table: "space",
                type: "time without time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "reservation_max",
                schema: "spaces",
                table: "space",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<TimeOnly>(
                name: "reservation_opens_at",
                schema: "spaces",
                table: "space",
                type: "time without time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "reservation_unit",
                schema: "spaces",
                table: "space",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true);

            // Los espacios que ya requieren reserva quedan como valía hasta ahora (D-46): por horas, máximo 24 y todo el día.
            // RLS está forzado también para el dueño: se suspende solo durante esta actualización, en la misma transacción.
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" NO FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql(
                "UPDATE \"spaces\".\"space\" SET reservation_unit = 'hours', reservation_max = 24, " +
                "reservation_opens_at = '00:00', reservation_closes_at = '00:00' WHERE reservation_required;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" FORCE ROW LEVEL SECURITY;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "reservation_closes_at",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropColumn(
                name: "reservation_max",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropColumn(
                name: "reservation_opens_at",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropColumn(
                name: "reservation_unit",
                schema: "spaces",
                table: "space");
        }
    }
}
