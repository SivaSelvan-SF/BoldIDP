using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BoldIdp.Infrastructure.Persistence.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddReviewLockSessions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "last_release_reason",
                table: "bold_reviews",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "lock_generation",
                table: "bold_reviews",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "lock_generation_counter",
                table: "bold_reviews",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<DateTime>(
                name: "lock_last_activity_at",
                table: "bold_reviews",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "lock_session_id",
                table: "bold_reviews",
                type: "uuid",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "last_release_reason",
                table: "bold_reviews");

            migrationBuilder.DropColumn(
                name: "lock_generation",
                table: "bold_reviews");

            migrationBuilder.DropColumn(
                name: "lock_generation_counter",
                table: "bold_reviews");

            migrationBuilder.DropColumn(
                name: "lock_last_activity_at",
                table: "bold_reviews");

            migrationBuilder.DropColumn(
                name: "lock_session_id",
                table: "bold_reviews");
        }
    }
}
