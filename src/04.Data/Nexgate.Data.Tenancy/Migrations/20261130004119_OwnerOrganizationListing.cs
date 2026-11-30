using Microsoft.EntityFrameworkCore.Migrations;
using Nexgate.Common.BuildingBlocks.Persistence;

#nullable disable

namespace Nexgate.Data.Tenancy.Migrations
{
    /// <summary>
    /// El rol owner, que solo usan las tareas de mantenimiento (el comando <c>migrate</c>), puede listar las
    /// organizaciones: lo necesita la reparación de raíces (add-property-root-space). El rol de la aplicación sigue viendo
    /// solo su organización activa, con o sin la marca de operación de plataforma.
    /// </summary>
    public partial class OwnerOrganizationListing : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                $"CREATE POLICY organization_owner_select ON tenancy.organization FOR SELECT TO {DatabaseRoles.Owner} USING (true);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP POLICY organization_owner_select ON tenancy.organization;");
        }
    }
}
