using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MuthuMedical.Api.Migrations;

/// <inheritdoc />
public partial class _20261223185423_AddStorageBoxImageMetadata : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<long>(
            name: "CompressedFileSizeBytes",
            table: "StorageBoxes",
            type: "bigint",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ImageFormat",
            table: "StorageBoxes",
            type: "nvarchar(20)",
            maxLength: 20,
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "ImageHeight",
            table: "StorageBoxes",
            type: "int",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ImageProvider",
            table: "StorageBoxes",
            type: "nvarchar(30)",
            maxLength: 30,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ImagePublicId",
            table: "StorageBoxes",
            type: "nvarchar(300)",
            maxLength: 300,
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "ImageWidth",
            table: "StorageBoxes",
            type: "int",
            nullable: true);

        migrationBuilder.AddColumn<long>(
            name: "OriginalFileSizeBytes",
            table: "StorageBoxes",
            type: "bigint",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "CompressedFileSizeBytes",
            table: "StorageBoxes");

        migrationBuilder.DropColumn(
            name: "ImageFormat",
            table: "StorageBoxes");

        migrationBuilder.DropColumn(
            name: "ImageHeight",
            table: "StorageBoxes");

        migrationBuilder.DropColumn(
            name: "ImageProvider",
            table: "StorageBoxes");

        migrationBuilder.DropColumn(
            name: "ImagePublicId",
            table: "StorageBoxes");

        migrationBuilder.DropColumn(
            name: "ImageWidth",
            table: "StorageBoxes");

        migrationBuilder.DropColumn(
            name: "OriginalFileSizeBytes",
            table: "StorageBoxes");
    }
}
