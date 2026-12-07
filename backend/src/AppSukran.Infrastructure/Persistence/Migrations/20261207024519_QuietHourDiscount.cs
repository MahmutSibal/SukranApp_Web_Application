using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AppSukran.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class QuietHourDiscount : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "SessionDiscountPercent",
                table: "RestaurantTables",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DiscountBusyThresholdPercent",
                table: "Restaurants",
                type: "int",
                nullable: false,
                defaultValue: 50);

            migrationBuilder.AddColumn<bool>(
                name: "DiscountEnabled",
                table: "Restaurants",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "DiscountPercent",
                table: "Restaurants",
                type: "int",
                nullable: false,
                defaultValue: 10);

            migrationBuilder.AddColumn<int>(
                name: "DiscountPercent",
                table: "OrderItems",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<long>(
                name: "ListPrice",
                table: "OrderItems",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SessionDiscountPercent",
                table: "RestaurantTables");

            migrationBuilder.DropColumn(
                name: "DiscountBusyThresholdPercent",
                table: "Restaurants");

            migrationBuilder.DropColumn(
                name: "DiscountEnabled",
                table: "Restaurants");

            migrationBuilder.DropColumn(
                name: "DiscountPercent",
                table: "Restaurants");

            migrationBuilder.DropColumn(
                name: "DiscountPercent",
                table: "OrderItems");

            migrationBuilder.DropColumn(
                name: "ListPrice",
                table: "OrderItems");
        }
    }
}
