using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Nexgate.Data.Spaces.Migrations
{
    /// <inheritdoc />
    public partial class SortWeight : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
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
                defaultValue: 0);

            // D-49: cada espacio y punto de acceso existente toma el peso de su tipo; las raíces quedan en 0. Los valores son
            // los de SortWeights.Default. RLS está forzado también para el dueño: se suspende solo durante esta
            // actualización, en la misma transacción.
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" NO FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"access_point\" NO FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql(
                "UPDATE \"spaces\".\"space\" SET sort_weight = CASE type " +
                "WHEN 'site' THEN 0 WHEN 'building' THEN 3 WHEN 'lot' THEN 3 WHEN 'floor' THEN 4 WHEN 'parking' THEN 4 " +
                "WHEN 'unit' THEN 5 WHEN 'common_area' THEN 5 ELSE 6 END;");
            migrationBuilder.Sql(
                "UPDATE \"spaces\".\"access_point\" SET sort_weight = CASE type WHEN 'elevator' THEN 2 ELSE 1 END;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"space\" FORCE ROW LEVEL SECURITY;");
            migrationBuilder.Sql("ALTER TABLE \"spaces\".\"access_point\" FORCE ROW LEVEL SECURITY;");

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

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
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
        }
    }
}
