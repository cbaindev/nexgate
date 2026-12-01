using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Nexgate.Data.Spaces.Migrations
{
    /// <inheritdoc />
    public partial class SpaceReservation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "reservation_required",
                schema: "spaces",
                table: "space",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "reservation_scope",
                schema: "spaces",
                table: "space",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "reservation_required",
                schema: "spaces",
                table: "space");

            migrationBuilder.DropColumn(
                name: "reservation_scope",
                schema: "spaces",
                table: "space");
        }
    }
}
