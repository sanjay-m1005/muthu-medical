using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MuthuMedical.Api.Migrations;

/// <inheritdoc />
public partial class _20261220190548_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Categories",
            columns: table => new
            {
                CategoryId = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                CategoryName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                ImagePath = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                CreatedDate = table.Column<DateTime>(type: "datetime2", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Categories", x => x.CategoryId);
            });

        migrationBuilder.CreateTable(
            name: "StorageBoxes",
            columns: table => new
            {
                BoxId = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                BoxName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                BoxImagePath = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                CreatedDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                UpdatedDate = table.Column<DateTime>(type: "datetime2", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_StorageBoxes", x => x.BoxId);
            });

        migrationBuilder.CreateTable(
            name: "Users",
            columns: table => new
            {
                UserId = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Role = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                PasswordHash = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                UpdatedDate = table.Column<DateTime>(type: "datetime2", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Users", x => x.UserId);
            });

        migrationBuilder.CreateTable(
            name: "Medicines",
            columns: table => new
            {
                MedicineId = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                MedicineName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                BoxId = table.Column<int>(type: "int", nullable: false),
                CategoryId = table.Column<int>(type: "int", nullable: false),
                BrandName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                Combination = table.Column<string>(type: "nvarchar(350)", maxLength: 350, nullable: false),
                Purpose = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                Quantity = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                CreatedDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                UpdatedDate = table.Column<DateTime>(type: "datetime2", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Medicines", x => x.MedicineId);
                table.ForeignKey(
                    name: "FK_Medicines_Categories_CategoryId",
                    column: x => x.CategoryId,
                    principalTable: "Categories",
                    principalColumn: "CategoryId",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_Medicines_StorageBoxes_BoxId",
                    column: x => x.BoxId,
                    principalTable: "StorageBoxes",
                    principalColumn: "BoxId",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_Categories_CategoryName",
            table: "Categories",
            column: "CategoryName",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_Medicines_BoxId",
            table: "Medicines",
            column: "BoxId");

        migrationBuilder.CreateIndex(
            name: "IX_Medicines_BrandName",
            table: "Medicines",
            column: "BrandName");

        migrationBuilder.CreateIndex(
            name: "IX_Medicines_CategoryId",
            table: "Medicines",
            column: "CategoryId");

        migrationBuilder.CreateIndex(
            name: "IX_Medicines_Combination",
            table: "Medicines",
            column: "Combination");

        migrationBuilder.CreateIndex(
            name: "IX_Medicines_MedicineName",
            table: "Medicines",
            column: "MedicineName");

        migrationBuilder.CreateIndex(
            name: "IX_StorageBoxes_BoxName",
            table: "StorageBoxes",
            column: "BoxName");

        migrationBuilder.CreateIndex(
            name: "IX_Users_Role",
            table: "Users",
            column: "Role",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "Medicines");

        migrationBuilder.DropTable(
            name: "Users");

        migrationBuilder.DropTable(
            name: "Categories");

        migrationBuilder.DropTable(
            name: "StorageBoxes");
    }
}
