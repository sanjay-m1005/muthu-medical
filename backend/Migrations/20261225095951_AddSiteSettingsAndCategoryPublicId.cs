using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MuthuMedical.Api.Migrations;

/// <inheritdoc />
public partial class _20261225095951_AddSiteSettingsAndCategoryPublicId : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "ImagePublicId",
            table: "Categories",
            type: "nvarchar(300)",
            maxLength: 300,
            nullable: true);

        migrationBuilder.CreateTable(
            name: "SiteSettings",
            columns: table => new
            {
                SettingId = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                ShopName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                LogoImagePath = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                LogoPublicId = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true),
                LoginBackgroundPath = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                LoginBackgroundPublicId = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true),
                UpdatedDate = table.Column<DateTime>(type: "datetime2", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SiteSettings", x => x.SettingId);
            });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "SiteSettings");

        migrationBuilder.DropColumn(
            name: "ImagePublicId",
            table: "Categories");
    }
}
