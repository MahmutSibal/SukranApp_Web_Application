using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AppSukran.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SiteDesigner : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SiteDesigns",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    PublishedJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    PublishedVersion = table.Column<int>(type: "int", nullable: false),
                    PublishedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    PublishedByUserId = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: true),
                    DraftJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    DraftUpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DraftUpdatedByUserId = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: true),
                    PendingJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PendingSubmittedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    PendingSubmittedByUserId = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: true),
                    PendingNote = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    LastReviewApproved = table.Column<bool>(type: "bit", nullable: true),
                    LastReviewNote = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    LastReviewedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SiteDesigns", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SiteDesignVersions",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    Number = table.Column<int>(type: "int", nullable: false),
                    Json = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    PublishedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    SubmittedByUserId = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: true),
                    ApprovedByUserId = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: true),
                    Note = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SiteDesignVersions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SiteMediaItems",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    Url = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    FileName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    UploadedByUserId = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SiteMediaItems", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SiteDesignVersions_Number",
                table: "SiteDesignVersions",
                column: "Number",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SiteDesigns");

            migrationBuilder.DropTable(
                name: "SiteDesignVersions");

            migrationBuilder.DropTable(
                name: "SiteMediaItems");
        }
    }
}
