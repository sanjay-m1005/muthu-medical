IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE TABLE [Categories] (
        [CategoryId] int NOT NULL IDENTITY,
        [CategoryName] nvarchar(120) NOT NULL,
        [ImagePath] nvarchar(500) NOT NULL,
        [CreatedDate] datetime2 NOT NULL,
        CONSTRAINT [PK_Categories] PRIMARY KEY ([CategoryId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE TABLE [StorageBoxes] (
        [BoxId] int NOT NULL IDENTITY,
        [BoxName] nvarchar(150) NOT NULL,
        [BoxImagePath] nvarchar(500) NOT NULL,
        [CreatedDate] datetime2 NOT NULL,
        [UpdatedDate] datetime2 NOT NULL,
        CONSTRAINT [PK_StorageBoxes] PRIMARY KEY ([BoxId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE TABLE [Users] (
        [UserId] int NOT NULL IDENTITY,
        [Role] nvarchar(30) NOT NULL,
        [PasswordHash] nvarchar(500) NOT NULL,
        [UpdatedDate] datetime2 NOT NULL,
        CONSTRAINT [PK_Users] PRIMARY KEY ([UserId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE TABLE [Medicines] (
        [MedicineId] int NOT NULL IDENTITY,
        [MedicineName] nvarchar(200) NOT NULL,
        [BoxId] int NOT NULL,
        [CategoryId] int NOT NULL,
        [BrandName] nvarchar(150) NOT NULL,
        [Combination] nvarchar(350) NOT NULL,
        [Purpose] nvarchar(500) NOT NULL,
        [Quantity] nvarchar(100) NOT NULL,
        [CreatedDate] datetime2 NOT NULL,
        [UpdatedDate] datetime2 NOT NULL,
        CONSTRAINT [PK_Medicines] PRIMARY KEY ([MedicineId]),
        CONSTRAINT [FK_Medicines_Categories_CategoryId] FOREIGN KEY ([CategoryId]) REFERENCES [Categories] ([CategoryId]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Medicines_StorageBoxes_BoxId] FOREIGN KEY ([BoxId]) REFERENCES [StorageBoxes] ([BoxId]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Categories_CategoryName] ON [Categories] ([CategoryName]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Medicines_BoxId] ON [Medicines] ([BoxId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Medicines_BrandName] ON [Medicines] ([BrandName]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Medicines_CategoryId] ON [Medicines] ([CategoryId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Medicines_Combination] ON [Medicines] ([Combination]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Medicines_MedicineName] ON [Medicines] ([MedicineName]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_StorageBoxes_BoxName] ON [StorageBoxes] ([BoxName]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Users_Role] ON [Users] ([Role]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261220190548_InitialCreate'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261220190548_InitialCreate', N'11.0.1');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261223185423_AddStorageBoxImageMetadata'
)
BEGIN
    ALTER TABLE [StorageBoxes] ADD [CompressedFileSizeBytes] bigint NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261223185423_AddStorageBoxImageMetadata'
)
BEGIN
    ALTER TABLE [StorageBoxes] ADD [ImageFormat] nvarchar(20) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261223185423_AddStorageBoxImageMetadata'
)
BEGIN
    ALTER TABLE [StorageBoxes] ADD [ImageHeight] int NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261223185423_AddStorageBoxImageMetadata'
)
BEGIN
    ALTER TABLE [StorageBoxes] ADD [ImageProvider] nvarchar(30) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261223185423_AddStorageBoxImageMetadata'
)
BEGIN
    ALTER TABLE [StorageBoxes] ADD [ImagePublicId] nvarchar(300) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261223185423_AddStorageBoxImageMetadata'
)
BEGIN
    ALTER TABLE [StorageBoxes] ADD [ImageWidth] int NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261223185423_AddStorageBoxImageMetadata'
)
BEGIN
    ALTER TABLE [StorageBoxes] ADD [OriginalFileSizeBytes] bigint NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261223185423_AddStorageBoxImageMetadata'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261223185423_AddStorageBoxImageMetadata', N'11.0.1');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261225095951_AddSiteSettingsAndCategoryPublicId'
)
BEGIN
    ALTER TABLE [Categories] ADD [ImagePublicId] nvarchar(300) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261225095951_AddSiteSettingsAndCategoryPublicId'
)
BEGIN
    CREATE TABLE [SiteSettings] (
        [SettingId] int NOT NULL IDENTITY,
        [ShopName] nvarchar(120) NOT NULL,
        [LogoImagePath] nvarchar(500) NULL,
        [LogoPublicId] nvarchar(300) NULL,
        [LoginBackgroundPath] nvarchar(500) NULL,
        [LoginBackgroundPublicId] nvarchar(300) NULL,
        [UpdatedDate] datetime2 NOT NULL,
        CONSTRAINT [PK_SiteSettings] PRIMARY KEY ([SettingId])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261225095951_AddSiteSettingsAndCategoryPublicId'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261225095951_AddSiteSettingsAndCategoryPublicId', N'11.0.1');
END;

COMMIT;
GO

