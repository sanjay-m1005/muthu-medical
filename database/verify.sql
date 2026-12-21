-- ============================================================
-- MUTHU MEDICAL — Useful SQL Server Verification Queries (SSMS)
-- Database: MuthuMedicalV3Db on .\SQLEXPRESS
-- ============================================================
USE MuthuMedicalV3Db;
GO

-- 1. Summary counts
SELECT
    (SELECT COUNT(*) FROM StorageBoxes) AS TotalStorageBoxes,
    (SELECT COUNT(*) FROM Medicines)    AS TotalMedicines,
    (SELECT COUNT(*) FROM Categories)   AS TotalCategories,
    (SELECT COUNT(*) FROM Users)        AS TotalAuthRoles;

-- 2. Storage boxes with medicine count
SELECT
    b.BoxId,
    b.BoxName,
    b.BoxImagePath,
    COUNT(m.MedicineId) AS MedicineCount
FROM StorageBoxes b
LEFT JOIN Medicines m ON m.BoxId = b.BoxId
GROUP BY b.BoxId, b.BoxName, b.BoxImagePath
ORDER BY b.BoxName;

-- 3. All medicines linked to their storage box & category
SELECT
    m.MedicineName,
    b.BoxName,
    c.CategoryName,
    m.BrandName,
    m.Combination,
    m.Purpose,
    m.Quantity,
    b.BoxImagePath
FROM Medicines m
INNER JOIN StorageBoxes b ON b.BoxId = m.BoxId
INNER JOIN Categories c   ON c.CategoryId = m.CategoryId
ORDER BY b.BoxName, m.MedicineName;

-- 4. Example search (TELMA)
SELECT m.MedicineName, b.BoxName, b.BoxImagePath, m.Combination, m.BrandName, m.Quantity
FROM Medicines m
INNER JOIN StorageBoxes b ON b.BoxId = m.BoxId
WHERE m.MedicineName LIKE '%TELMA%' OR m.Combination LIKE '%TELMA%';

-- 5. Category product counts (all 17 categories including Lotion)
SELECT
    c.CategoryId,
    c.CategoryName,
    COUNT(m.MedicineId) AS ProductCount
FROM Categories c
LEFT JOIN Medicines m ON m.CategoryId = c.CategoryId
GROUP BY c.CategoryId, c.CategoryName
ORDER BY c.CategoryId;
