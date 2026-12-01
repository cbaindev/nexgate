using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Nexgate.Common.BuildingBlocks.Persistence;

#nullable disable

namespace Nexgate.Data.Occupancy.Migrations
{
    /// <summary>Reservas de espacios comunes y sus autorizados (add-common-space-reservations), con RLS por organización.</summary>
    public partial class Reservations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "reservation",
                schema: "occupancy",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    site_id = table.Column<Guid>(type: "uuid", nullable: false),
                    space_id = table.Column<Guid>(type: "uuid", nullable: false),
                    unit_id = table.Column<Guid>(type: "uuid", nullable: false),
                    requested_by = table.Column<Guid>(type: "uuid", nullable: false),
                    starts_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ends_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    decided_by = table.Column<Guid>(type: "uuid", nullable: true),
                    decided_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    decision_note = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_reservation", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "reservation_guest",
                schema: "occupancy",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reservation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    subject_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_reservation_guest", x => x.id);
                    table.ForeignKey(
                        name: "FK_reservation_guest_reservation_reservation_id",
                        column: x => x.reservation_id,
                        principalSchema: "occupancy",
                        principalTable: "reservation",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_reservation_organization_id",
                schema: "occupancy",
                table: "reservation",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "ix_reservation_space_starts_at",
                schema: "occupancy",
                table: "reservation",
                columns: new[] { "space_id", "starts_at" });

            migrationBuilder.CreateIndex(
                name: "ix_reservation_unit_id",
                schema: "occupancy",
                table: "reservation",
                column: "unit_id");

            migrationBuilder.CreateIndex(
                name: "ix_reservation_guest_organization_id",
                schema: "occupancy",
                table: "reservation_guest",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "ux_reservation_guest",
                schema: "occupancy",
                table: "reservation_guest",
                columns: new[] { "reservation_id", "subject_id" },
                unique: true);
            foreach (var table in new[] { "reservation", "reservation_guest" })
            {
                migrationBuilder.EnableTenantIsolation("occupancy", table);
            }

            migrationBuilder.GrantAppAccess("occupancy");
        }


        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "reservation_guest",
                schema: "occupancy");

            migrationBuilder.DropTable(
                name: "reservation",
                schema: "occupancy");
        }
    }
}
