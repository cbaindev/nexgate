using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Nexgate.Common.BuildingBlocks.Persistence;

#nullable disable

namespace Nexgate.Data.Spaces.Migrations
{
    /// <inheritdoc />
    public partial class TreeCategories : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // D-50: categorías del árbol por organización, con RLS como toda tabla de negocio.
            migrationBuilder.CreateTable(
                name: "space_category",
                schema: "spaces",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    weight = table.Column<int>(type: "integer", nullable: false),
                    default_key = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_space_category", x => x.id);
                    table.CheckConstraint("ck_space_category_default_key", "default_key IS NULL OR default_key IN ('access', 'circulation', 'sector', 'level', 'common', 'unit')");
                    table.CheckConstraint("ck_space_category_weight", "weight BETWEEN 1 AND 99");
                });

            migrationBuilder.CreateIndex(
                name: "ix_space_category_organization_id",
                schema: "spaces",
                table: "space_category",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "ux_space_category_default_key",
                schema: "spaces",
                table: "space_category",
                columns: new[] { "organization_id", "default_key" },
                unique: true,
                filter: "default_key IS NOT NULL");

            migrationBuilder.Sql(
                $"CREATE UNIQUE INDEX {SpacesDbContext.CategoryNameIndex} ON spaces.space_category (organization_id, lower(name));");
            migrationBuilder.EnableTenantIsolation("spaces", "space_category");

            migrationBuilder.AddColumn<Guid>(
                name: "category_id",
                schema: "spaces",
                table: "space",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "sort_position",
                schema: "spaces",
                table: "space",
                type: "integer",
                nullable: true);

            // Nula hasta rellenarla; después pasa a obligatoria.
            migrationBuilder.AddColumn<Guid>(
                name: "category_id",
                schema: "spaces",
                table: "access_point",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "sort_position",
                schema: "spaces",
                table: "access_point",
                type: "integer",
                nullable: true);

            // Datos existentes, con RLS suspendido solo durante estas sentencias y en la misma transacción:
            // 1. las seis categorías por omisión de cada organización con espacios (nombres y pesos de SpaceCategoryDefaults);
            // 2. las cocheras con espacios hijos pasan a estacionamiento;
            // 3. cada elemento toma la categoría de su tipo (SpaceCategoryDefaults.KeyOf), sin posición; la raíz, ninguna.
            // El peso individual de D-49 no se conserva.
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space_category\" NO FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" NO FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"access_point\" NO FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql(
                "INSERT INTO spaces.space_category (id, organization_id, name, weight, default_key, created_at, updated_at) " +
                "SELECT gen_random_uuid(), o.organization_id, d.name, d.weight, d.key, now(), now() " +
                "FROM (SELECT DISTINCT organization_id FROM spaces.space) o " +
                "CROSS JOIN (VALUES ('access', 'Acceso', 1), ('circulation', 'Circulación', 2), ('sector', 'Sector', 3), " +
                "('level', 'Nivel', 4), ('common', 'Común', 5), ('unit', 'Unidad', 6)) AS d(key, name, weight);");
            migrationBuilder.Sql(
                "UPDATE spaces.space s SET type = 'car_park' " +
                "WHERE s.type = 'parking' AND EXISTS (SELECT 1 FROM spaces.space c WHERE c.parent_id = s.id);");
            migrationBuilder.Sql(
                "UPDATE spaces.space s SET category_id = c.id FROM spaces.space_category c " +
                "WHERE s.parent_id IS NOT NULL AND c.organization_id = s.organization_id AND c.default_key = CASE s.type " +
                "WHEN 'floor' THEN 'level' WHEN 'common_area' THEN 'common' WHEN 'unit' THEN 'unit' WHEN 'parking' THEN 'unit' " +
                "ELSE 'sector' END;");
            migrationBuilder.Sql(
                "UPDATE spaces.access_point p SET category_id = c.id FROM spaces.space_category c " +
                "WHERE c.organization_id = p.organization_id " +
                "AND c.default_key = CASE p.type WHEN 'elevator' THEN 'circulation' ELSE 'access' END;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space_category\" FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"access_point\" FORCE ROW LEVEL SECURITY;");

            migrationBuilder.AlterColumn<Guid>(
                name: "category_id",
                schema: "spaces",
                table: "access_point",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.DropCheckConstraint(
                name: "ck_space_sort_weight",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropCheckConstraint(
                name: "ck_access_point_sort_weight",
                schema: "spaces",
                table: "access_point");

            migrationBuilder.DropColumn(
                name: "sort_weight",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropColumn(
                name: "sort_weight",
                schema: "spaces",
                table: "access_point");

            migrationBuilder.CreateIndex(
                name: "ix_space_category_id",
                schema: "spaces",
                table: "space",
                column: "category_id");

            migrationBuilder.AddCheckConstraint(
                name: "ck_space_category",
                schema: "spaces",
                table: "space",
                sql: "(parent_id IS NULL) = (category_id IS NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_space_sort_position",
                schema: "spaces",
                table: "space",
                sql: "sort_position IS NULL OR (parent_id IS NOT NULL AND sort_position BETWEEN 1 AND 99)");

            migrationBuilder.CreateIndex(
                name: "ix_access_point_category_id",
                schema: "spaces",
                table: "access_point",
                column: "category_id");

            migrationBuilder.AddCheckConstraint(
                name: "ck_access_point_sort_position",
                schema: "spaces",
                table: "access_point",
                sql: "sort_position IS NULL OR sort_position BETWEEN 1 AND 99");

            migrationBuilder.AddForeignKey(
                name: "fk_access_point_category",
                schema: "spaces",
                table: "access_point",
                column: "category_id",
                principalSchema: "spaces",
                principalTable: "space_category",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_space_category",
                schema: "spaces",
                table: "space",
                column: "category_id",
                principalSchema: "spaces",
                principalTable: "space_category",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_access_point_category",
                schema: "spaces",
                table: "access_point");

            migrationBuilder.DropForeignKey(
                name: "fk_space_category",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropTable(
                name: "space_category",
                schema: "spaces");

            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" NO FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql("UPDATE spaces.space SET type = 'parking' WHERE type = 'car_park';");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" FORCE ROW LEVEL SECURITY;");

            migrationBuilder.DropIndex(
                name: "ix_space_category_id",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropCheckConstraint(
                name: "ck_space_category",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropCheckConstraint(
                name: "ck_space_sort_position",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropIndex(
                name: "ix_access_point_category_id",
                schema: "spaces",
                table: "access_point");

            migrationBuilder.DropCheckConstraint(
                name: "ck_access_point_sort_position",
                schema: "spaces",
                table: "access_point");

            migrationBuilder.DropColumn(
                name: "category_id",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropColumn(
                name: "sort_position",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropColumn(
                name: "category_id",
                schema: "spaces",
                table: "access_point");

            migrationBuilder.DropColumn(
                name: "sort_position",
                schema: "spaces",
                table: "access_point");

            migrationBuilder.AddColumn<int>(
                name: "sort_weight",
                schema: "spaces",
                table: "space",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "sort_weight",
                schema: "spaces",
                table: "access_point",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" NO FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql("UPDATE spaces.space SET sort_weight = 6 WHERE parent_id IS NOT NULL;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" FORCE ROW LEVEL SECURITY;");

            migrationBuilder.AddCheckConstraint(
                name: "ck_space_sort_weight",
                schema: "spaces",
                table: "space",
                sql: "(parent_id IS NULL AND sort_weight = 0) OR (parent_id IS NOT NULL AND sort_weight BETWEEN 1 AND 99)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_access_point_sort_weight",
                schema: "spaces",
                table: "access_point",
                sql: "sort_weight BETWEEN 1 AND 99");
        }
    }
}
