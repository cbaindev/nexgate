using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Nexgate.Common.BuildingBlocks.Persistence;

#nullable disable

namespace Nexgate.Data.Occupancy.Migrations
{
    /// <summary>
    /// Grupos con sus integrantes, ocupaciones y delegaciones (add-occupancy-model, D-41 y D-42), con RLS por organización.
    /// </summary>
    public partial class Units : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "unit",
                schema: "occupancy",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    site_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_unit", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "delegation",
                schema: "occupancy",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    unit_id = table.Column<Guid>(type: "uuid", nullable: false),
                    subject_id = table.Column<Guid>(type: "uuid", nullable: false),
                    granted_by = table.Column<Guid>(type: "uuid", nullable: false),
                    valid_from = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    valid_until = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    revoked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_delegation", x => x.id);
                    table.ForeignKey(
                        name: "FK_delegation_unit_unit_id",
                        column: x => x.unit_id,
                        principalSchema: "occupancy",
                        principalTable: "unit",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "membership",
                schema: "occupancy",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    unit_id = table.Column<Guid>(type: "uuid", nullable: false),
                    subject_id = table.Column<Guid>(type: "uuid", nullable: false),
                    role = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    valid_from = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    valid_until = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_membership", x => x.id);
                    table.ForeignKey(
                        name: "FK_membership_unit_unit_id",
                        column: x => x.unit_id,
                        principalSchema: "occupancy",
                        principalTable: "unit",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "occupancy",
                schema: "occupancy",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    unit_id = table.Column<Guid>(type: "uuid", nullable: false),
                    space_id = table.Column<Guid>(type: "uuid", nullable: false),
                    valid_from = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    valid_until = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_occupancy", x => x.id);
                    table.ForeignKey(
                        name: "FK_occupancy_unit_unit_id",
                        column: x => x.unit_id,
                        principalSchema: "occupancy",
                        principalTable: "unit",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_delegation_unit_id",
                schema: "occupancy",
                table: "delegation",
                column: "unit_id");

            migrationBuilder.CreateIndex(
                name: "ix_delegation_organization_id",
                schema: "occupancy",
                table: "delegation",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "ix_membership_organization_id",
                schema: "occupancy",
                table: "membership",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "ix_membership_subject_id",
                schema: "occupancy",
                table: "membership",
                column: "subject_id");

            migrationBuilder.CreateIndex(
                name: "ux_membership_unit_subject",
                schema: "occupancy",
                table: "membership",
                columns: new[] { "unit_id", "subject_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_occupancy_organization_id",
                schema: "occupancy",
                table: "occupancy",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "ix_occupancy_space_id",
                schema: "occupancy",
                table: "occupancy",
                column: "space_id");

            migrationBuilder.CreateIndex(
                name: "ux_occupancy_unit_space",
                schema: "occupancy",
                table: "occupancy",
                columns: new[] { "unit_id", "space_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_unit_organization_id",
                schema: "occupancy",
                table: "unit",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "ux_unit_site_name",
                schema: "occupancy",
                table: "unit",
                columns: new[] { "site_id", "name" },
                unique: true);

            foreach (var table in new[] { "unit", "membership", "occupancy", "delegation" })
            {
                migrationBuilder.EnableTenantIsolation("occupancy", table);
            }

            migrationBuilder.GrantAppAccess("occupancy");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "delegation",
                schema: "occupancy");

            migrationBuilder.DropTable(
                name: "membership",
                schema: "occupancy");

            migrationBuilder.DropTable(
                name: "occupancy",
                schema: "occupancy");

            migrationBuilder.DropTable(
                name: "unit",
                schema: "occupancy");
        }
    }
}
