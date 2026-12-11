using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AppSukran.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class IliskiselButunlukVeIngilizceMenu : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Kolonlar 32 karaktere iniyor (Id uzunluğu); daha uzun, geçersiz değerler önce temizlenir.
            migrationBuilder.Sql("DELETE FROM [PasswordResetTokens] WHERE LEN([UserId]) > 32;");
            migrationBuilder.Sql("UPDATE [CardPayments] SET [BillId] = NULL WHERE LEN([BillId]) > 32;");
            migrationBuilder.Sql("UPDATE [Campaigns] SET [CreatedByUserId] = NULL WHERE LEN([CreatedByUserId]) > 32;");

            // Yabancı anahtarlar WITH NOCHECK eklenir: eski satırlara dokunulmaz (veri silinmez),
            // bundan sonraki her ekleme/güncelleme kontrol edilir.
            migrationBuilder.AlterColumn<string>(
                name: "UserId",
                table: "PasswordResetTokens",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64);

            migrationBuilder.AddColumn<string>(
                name: "NameEn",
                table: "MenuItems",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RecipeEn",
                table: "MenuItems",
                type: "nvarchar(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameEn",
                table: "Categories",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "RestaurantId",
                table: "CardPayments",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64);

            migrationBuilder.AlterColumn<string>(
                name: "BillId",
                table: "CardPayments",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "CreatedByUserId",
                table: "Campaigns",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Users_RestaurantId",
                table: "Users",
                column: "RestaurantId");

            migrationBuilder.CreateIndex(
                name: "IX_SupportRequests_RestaurantId",
                table: "SupportRequests",
                column: "RestaurantId");

            migrationBuilder.CreateIndex(
                name: "IX_SiteMediaItems_UploadedByUserId",
                table: "SiteMediaItems",
                column: "UploadedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SiteDesignVersions_ApprovedByUserId",
                table: "SiteDesignVersions",
                column: "ApprovedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SiteDesignVersions_SubmittedByUserId",
                table: "SiteDesignVersions",
                column: "SubmittedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SiteDesigns_DraftUpdatedByUserId",
                table: "SiteDesigns",
                column: "DraftUpdatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SiteDesigns_PendingSubmittedByUserId",
                table: "SiteDesigns",
                column: "PendingSubmittedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SiteDesigns_PublishedByUserId",
                table: "SiteDesigns",
                column: "PublishedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_RefundRequests_ResolvedByUserId",
                table: "RefundRequests",
                column: "ResolvedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Complaints_RestaurantId",
                table: "Complaints",
                column: "RestaurantId");

            migrationBuilder.CreateIndex(
                name: "IX_CardPayments_BillId",
                table: "CardPayments",
                column: "BillId");

            migrationBuilder.CreateIndex(
                name: "IX_Campaigns_CreatedByUserId",
                table: "Campaigns",
                column: "CreatedByUserId");

            migrationBuilder.Sql(@"
IF NOT EXISTS (
    SELECT 1
    FROM sys.foreign_keys
    WHERE name = N'FK_BillingProfiles_Restaurants_RestaurantId'
      AND parent_object_id = OBJECT_ID(N'[dbo].[BillingProfiles]'))
BEGIN
    ALTER TABLE [BillingProfiles] WITH NOCHECK
    ADD CONSTRAINT [FK_BillingProfiles_Restaurants_RestaurantId]
    FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;
END;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_Campaigns_Users_CreatedByUserId]', N'F') IS NULL ALTER TABLE [Campaigns] WITH NOCHECK ADD CONSTRAINT [FK_Campaigns_Users_CreatedByUserId] FOREIGN KEY ([CreatedByUserId]) REFERENCES [Users] ([Id]) ON DELETE SET NULL;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_CardPayments_Orders_BillId]', N'F') IS NULL ALTER TABLE [CardPayments] WITH NOCHECK ADD CONSTRAINT [FK_CardPayments_Orders_BillId] FOREIGN KEY ([BillId]) REFERENCES [Orders] ([Id]) ON DELETE SET NULL;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_CardPayments_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [CardPayments] WITH NOCHECK ADD CONSTRAINT [FK_CardPayments_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_Categories_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [Categories] WITH NOCHECK ADD CONSTRAINT [FK_Categories_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_Complaints_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [Complaints] WITH NOCHECK ADD CONSTRAINT [FK_Complaints_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_Events_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [Events] WITH NOCHECK ADD CONSTRAINT [FK_Events_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_MenuItems_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [MenuItems] WITH NOCHECK ADD CONSTRAINT [FK_MenuItems_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_Orders_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [Orders] WITH NOCHECK ADD CONSTRAINT [FK_Orders_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_PasswordResetTokens_Users_UserId]', N'F') IS NULL ALTER TABLE [PasswordResetTokens] WITH NOCHECK ADD CONSTRAINT [FK_PasswordResetTokens_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE CASCADE;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_RefreshTokens_Users_UserId]', N'F') IS NULL ALTER TABLE [RefreshTokens] WITH NOCHECK ADD CONSTRAINT [FK_RefreshTokens_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE CASCADE;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_RefundRequests_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [RefundRequests] WITH NOCHECK ADD CONSTRAINT [FK_RefundRequests_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_RefundRequests_Users_ResolvedByUserId]', N'F') IS NULL ALTER TABLE [RefundRequests] WITH NOCHECK ADD CONSTRAINT [FK_RefundRequests_Users_ResolvedByUserId] FOREIGN KEY ([ResolvedByUserId]) REFERENCES [Users] ([Id]) ON DELETE SET NULL;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_RestaurantPaymentSettings_Restaurants_Id]', N'F') IS NULL ALTER TABLE [RestaurantPaymentSettings] WITH NOCHECK ADD CONSTRAINT [FK_RestaurantPaymentSettings_Restaurants_Id] FOREIGN KEY ([Id]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_Restaurants_Users_OwnerId]', N'F') IS NULL ALTER TABLE [Restaurants] WITH NOCHECK ADD CONSTRAINT [FK_Restaurants_Users_OwnerId] FOREIGN KEY ([OwnerId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_Reviews_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [Reviews] WITH NOCHECK ADD CONSTRAINT [FK_Reviews_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_SiteDesigns_Users_DraftUpdatedByUserId]', N'F') IS NULL ALTER TABLE [SiteDesigns] WITH NOCHECK ADD CONSTRAINT [FK_SiteDesigns_Users_DraftUpdatedByUserId] FOREIGN KEY ([DraftUpdatedByUserId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_SiteDesigns_Users_PendingSubmittedByUserId]', N'F') IS NULL ALTER TABLE [SiteDesigns] WITH NOCHECK ADD CONSTRAINT [FK_SiteDesigns_Users_PendingSubmittedByUserId] FOREIGN KEY ([PendingSubmittedByUserId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_SiteDesigns_Users_PublishedByUserId]', N'F') IS NULL ALTER TABLE [SiteDesigns] WITH NOCHECK ADD CONSTRAINT [FK_SiteDesigns_Users_PublishedByUserId] FOREIGN KEY ([PublishedByUserId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_SiteDesignVersions_Users_ApprovedByUserId]', N'F') IS NULL ALTER TABLE [SiteDesignVersions] WITH NOCHECK ADD CONSTRAINT [FK_SiteDesignVersions_Users_ApprovedByUserId] FOREIGN KEY ([ApprovedByUserId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_SiteDesignVersions_Users_SubmittedByUserId]', N'F') IS NULL ALTER TABLE [SiteDesignVersions] WITH NOCHECK ADD CONSTRAINT [FK_SiteDesignVersions_Users_SubmittedByUserId] FOREIGN KEY ([SubmittedByUserId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_SiteMediaItems_Users_UploadedByUserId]', N'F') IS NULL ALTER TABLE [SiteMediaItems] WITH NOCHECK ADD CONSTRAINT [FK_SiteMediaItems_Users_UploadedByUserId] FOREIGN KEY ([UploadedByUserId]) REFERENCES [Users] ([Id]) ON DELETE SET NULL;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_Subscriptions_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [Subscriptions] WITH NOCHECK ADD CONSTRAINT [FK_Subscriptions_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_SupportRequests_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [SupportRequests] WITH NOCHECK ADD CONSTRAINT [FK_SupportRequests_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_SupportRequests_Users_CreatedByUserId]', N'F') IS NULL ALTER TABLE [SupportRequests] WITH NOCHECK ADD CONSTRAINT [FK_SupportRequests_Users_CreatedByUserId] FOREIGN KEY ([CreatedByUserId]) REFERENCES [Users] ([Id]) ON DELETE SET NULL;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_Users_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [Users] WITH NOCHECK ADD CONSTRAINT [FK_Users_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_WebPushSubscriptions_Restaurants_RestaurantId]', N'F') IS NULL ALTER TABLE [WebPushSubscriptions] WITH NOCHECK ADD CONSTRAINT [FK_WebPushSubscriptions_Restaurants_RestaurantId] FOREIGN KEY ([RestaurantId]) REFERENCES [Restaurants] ([Id]) ON DELETE NO ACTION;");

            migrationBuilder.Sql("IF OBJECT_ID(N'[dbo].[FK_WebPushSubscriptions_Users_UserId]', N'F') IS NULL ALTER TABLE [WebPushSubscriptions] WITH NOCHECK ADD CONSTRAINT [FK_WebPushSubscriptions_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE CASCADE;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_BillingProfiles_Restaurants_RestaurantId",
                table: "BillingProfiles");

            migrationBuilder.DropForeignKey(
                name: "FK_Campaigns_Users_CreatedByUserId",
                table: "Campaigns");

            migrationBuilder.DropForeignKey(
                name: "FK_CardPayments_Orders_BillId",
                table: "CardPayments");

            migrationBuilder.DropForeignKey(
                name: "FK_CardPayments_Restaurants_RestaurantId",
                table: "CardPayments");

            migrationBuilder.DropForeignKey(
                name: "FK_Categories_Restaurants_RestaurantId",
                table: "Categories");

            migrationBuilder.DropForeignKey(
                name: "FK_Complaints_Restaurants_RestaurantId",
                table: "Complaints");

            migrationBuilder.DropForeignKey(
                name: "FK_Events_Restaurants_RestaurantId",
                table: "Events");

            migrationBuilder.DropForeignKey(
                name: "FK_MenuItems_Restaurants_RestaurantId",
                table: "MenuItems");

            migrationBuilder.DropForeignKey(
                name: "FK_Orders_Restaurants_RestaurantId",
                table: "Orders");

            migrationBuilder.DropForeignKey(
                name: "FK_PasswordResetTokens_Users_UserId",
                table: "PasswordResetTokens");

            migrationBuilder.DropForeignKey(
                name: "FK_RefreshTokens_Users_UserId",
                table: "RefreshTokens");

            migrationBuilder.DropForeignKey(
                name: "FK_RefundRequests_Restaurants_RestaurantId",
                table: "RefundRequests");

            migrationBuilder.DropForeignKey(
                name: "FK_RefundRequests_Users_ResolvedByUserId",
                table: "RefundRequests");

            migrationBuilder.DropForeignKey(
                name: "FK_RestaurantPaymentSettings_Restaurants_Id",
                table: "RestaurantPaymentSettings");

            migrationBuilder.DropForeignKey(
                name: "FK_Restaurants_Users_OwnerId",
                table: "Restaurants");

            migrationBuilder.DropForeignKey(
                name: "FK_Reviews_Restaurants_RestaurantId",
                table: "Reviews");

            migrationBuilder.DropForeignKey(
                name: "FK_SiteDesigns_Users_DraftUpdatedByUserId",
                table: "SiteDesigns");

            migrationBuilder.DropForeignKey(
                name: "FK_SiteDesigns_Users_PendingSubmittedByUserId",
                table: "SiteDesigns");

            migrationBuilder.DropForeignKey(
                name: "FK_SiteDesigns_Users_PublishedByUserId",
                table: "SiteDesigns");

            migrationBuilder.DropForeignKey(
                name: "FK_SiteDesignVersions_Users_ApprovedByUserId",
                table: "SiteDesignVersions");

            migrationBuilder.DropForeignKey(
                name: "FK_SiteDesignVersions_Users_SubmittedByUserId",
                table: "SiteDesignVersions");

            migrationBuilder.DropForeignKey(
                name: "FK_SiteMediaItems_Users_UploadedByUserId",
                table: "SiteMediaItems");

            migrationBuilder.DropForeignKey(
                name: "FK_Subscriptions_Restaurants_RestaurantId",
                table: "Subscriptions");

            migrationBuilder.DropForeignKey(
                name: "FK_SupportRequests_Restaurants_RestaurantId",
                table: "SupportRequests");

            migrationBuilder.DropForeignKey(
                name: "FK_SupportRequests_Users_CreatedByUserId",
                table: "SupportRequests");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_Restaurants_RestaurantId",
                table: "Users");

            migrationBuilder.DropForeignKey(
                name: "FK_WebPushSubscriptions_Restaurants_RestaurantId",
                table: "WebPushSubscriptions");

            migrationBuilder.DropForeignKey(
                name: "FK_WebPushSubscriptions_Users_UserId",
                table: "WebPushSubscriptions");

            migrationBuilder.DropIndex(
                name: "IX_Users_RestaurantId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_SupportRequests_RestaurantId",
                table: "SupportRequests");

            migrationBuilder.DropIndex(
                name: "IX_SiteMediaItems_UploadedByUserId",
                table: "SiteMediaItems");

            migrationBuilder.DropIndex(
                name: "IX_SiteDesignVersions_ApprovedByUserId",
                table: "SiteDesignVersions");

            migrationBuilder.DropIndex(
                name: "IX_SiteDesignVersions_SubmittedByUserId",
                table: "SiteDesignVersions");

            migrationBuilder.DropIndex(
                name: "IX_SiteDesigns_DraftUpdatedByUserId",
                table: "SiteDesigns");

            migrationBuilder.DropIndex(
                name: "IX_SiteDesigns_PendingSubmittedByUserId",
                table: "SiteDesigns");

            migrationBuilder.DropIndex(
                name: "IX_SiteDesigns_PublishedByUserId",
                table: "SiteDesigns");

            migrationBuilder.DropIndex(
                name: "IX_RefundRequests_ResolvedByUserId",
                table: "RefundRequests");

            migrationBuilder.DropIndex(
                name: "IX_Complaints_RestaurantId",
                table: "Complaints");

            migrationBuilder.DropIndex(
                name: "IX_CardPayments_BillId",
                table: "CardPayments");

            migrationBuilder.DropIndex(
                name: "IX_Campaigns_CreatedByUserId",
                table: "Campaigns");

            migrationBuilder.DropColumn(
                name: "NameEn",
                table: "MenuItems");

            migrationBuilder.DropColumn(
                name: "RecipeEn",
                table: "MenuItems");

            migrationBuilder.DropColumn(
                name: "NameEn",
                table: "Categories");

            migrationBuilder.AlterColumn<string>(
                name: "UserId",
                table: "PasswordResetTokens",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(32)",
                oldMaxLength: 32);

            migrationBuilder.AlterColumn<string>(
                name: "RestaurantId",
                table: "CardPayments",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(32)",
                oldMaxLength: 32);

            migrationBuilder.AlterColumn<string>(
                name: "BillId",
                table: "CardPayments",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(32)",
                oldMaxLength: 32,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "CreatedByUserId",
                table: "Campaigns",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(32)",
                oldMaxLength: 32,
                oldNullable: true);
        }
    }
}
