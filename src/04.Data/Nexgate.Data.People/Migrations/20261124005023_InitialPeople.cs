using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Nexgate.Common.BuildingBlocks.Persistence;

#nullable disable

namespace Nexgate.Data.People.Migrations
{
    /// <inheritdoc />
    public partial class InitialPeople : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "people");

            migrationBuilder.CreateTable(
                name: "audit",
                schema: "people",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    person_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: true),
                    operation = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    fields = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_audit", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "person",
                schema: "people",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    key_hash = table.Column<byte[]>(type: "bytea", nullable: false),
                    document_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    issuing_country = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false),
                    record = table.Column<byte[]>(type: "bytea", nullable: false),
                    key_version = table.Column<short>(type: "smallint", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_person", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "subject_link",
                schema: "people",
                columns: table => new
                {
                    subject_id = table.Column<Guid>(type: "uuid", nullable: false),
                    person_id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    site_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_subject_link", x => x.subject_id);
                    table.ForeignKey(
                        name: "fk_subject_link_person",
                        column: x => x.person_id,
                        principalSchema: "people",
                        principalTable: "person",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_audit_person_id",
                schema: "people",
                table: "audit",
                column: "person_id");

            migrationBuilder.CreateIndex(
                name: "ux_person_key_hash",
                schema: "people",
                table: "person",
                column: "key_hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_subject_link_person_id",
                schema: "people",
                table: "subject_link",
                column: "person_id");

            migrationBuilder.CreateIndex(
                name: "ix_subject_link_organization_id",
                schema: "people",
                table: "subject_link",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "ux_subject_link_site_person",
                schema: "people",
                table: "subject_link",
                columns: new[] { "site_id", "person_id" },
                unique: true);

            // person y audit van sin RLS (padrón global y auditoría de plataforma); el vínculo es dato de negocio.
            migrationBuilder.EnableTenantIsolation("people", "subject_link");
            migrationBuilder.GrantAppAccess("people");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "audit",
                schema: "people");

            migrationBuilder.DropTable(
                name: "subject_link",
                schema: "people");

            migrationBuilder.DropTable(
                name: "person",
                schema: "people");
        }
    }
}
