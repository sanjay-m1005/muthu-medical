# MUTHU MEDICAL — Database Scripts (`MuthuMedicalV3Db`)

The live database is running on **Microsoft SQL Server (`.\SQLEXPRESS`)** under database name **`MuthuMedicalV3Db`**.
*(Any older `MuthuMedicalDb` from earlier versions is left completely untouched.)*

## Files in This Folder
- **`schema.sql`** — Generated directly from EF Core Migrations (`InitialCreate`). Creates all 4 tables (`Users`, `Categories`, `StorageBoxes`, `Medicines`), foreign keys, and search indexes. Safe to re-run (idempotent).
- **`verify.sql`** — Ready-to-run SQL queries for **SQL Server Management Studio (SSMS)** to inspect counts, storage boxes, shared image paths, medicines, and categories.

## How Seeding Works
When the ASP.NET Core backend starts (`dotnet run`), `backend/Data/DbInitializer.cs` automatically applies migrations and seeds:
- PBKDF2-hashed `Staff` password (`"4"`) and `Admin` password (`"123"`)
- All **17 categories** (including **Lotion**)
- Sample **Storage Boxes** (`DOLO BOX`, etc.) and **21 Medicines** linked to their boxes
