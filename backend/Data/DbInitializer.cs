using Microsoft.EntityFrameworkCore;
using MuthuMedical.Api.Models;
using MuthuMedical.Api.Services;

namespace MuthuMedical.Api.Data;

public static class DbInitializer
{
    public static async Task SeedAsync(AppDbContext db, PasswordService passwords)
    {
        await db.Database.MigrateAsync();

        // 1. Seed hashed passwords (NEVER plain text!)
        if (!await db.Users.AnyAsync())
        {
            db.Users.AddRange(
                new User
                {
                    Role = "Staff",
                    PasswordHash = passwords.HashPassword("Staff", "4"),
                    UpdatedDate = DateTime.UtcNow,
                },
                new User
                {
                    Role = "Admin",
                    PasswordHash = passwords.HashPassword("Admin", "123"),
                    UpdatedDate = DateTime.UtcNow,
                }
            );
            await db.SaveChangesAsync();
        }

        // 1b. Seed default SiteSettings row (single-row branding config)
        if (!await db.SiteSettings.AnyAsync())
        {
            db.SiteSettings.Add(new SiteSetting
            {
                ShopName = "MUTHU MEDICAL",
                UpdatedDate = DateTime.UtcNow,
            });
            await db.SaveChangesAsync();
        }

        // 2. Seed all 18 required categories (including Lotion & Tonic) with realistic studio photos
        if (!await db.Categories.AnyAsync())
        {
            var categories = new[]
            {
                new Category { CategoryName = "Tablets", ImagePath = "/categories/tablets.jpg" },
                new Category { CategoryName = "Capsules", ImagePath = "/categories/capsules.jpg" },
                new Category { CategoryName = "Syrups", ImagePath = "/categories/syrups.jpg" },
                new Category { CategoryName = "Tonic", ImagePath = "/categories/tonic.jpg" },
                new Category { CategoryName = "Drops", ImagePath = "/categories/drops.jpg" },
                new Category { CategoryName = "Creams", ImagePath = "/categories/creams.jpg" },
                new Category { CategoryName = "Ointments", ImagePath = "/categories/ointments.jpg" },
                new Category { CategoryName = "Powders", ImagePath = "/categories/powders.jpg" },
                new Category { CategoryName = "Soaps", ImagePath = "/categories/soaps.jpg" },
                new Category { CategoryName = "Shampoos", ImagePath = "/categories/shampoos.jpg" },
                new Category { CategoryName = "Injections", ImagePath = "/categories/injections.jpg" },
                new Category { CategoryName = "Eye Care", ImagePath = "/categories/eye-care.jpg" },
                new Category { CategoryName = "Baby Care", ImagePath = "/categories/baby-care.jpg" },
                new Category { CategoryName = "First Aid", ImagePath = "/categories/first-aid.jpg" },
                new Category { CategoryName = "Medical Devices", ImagePath = "/categories/medical-devices.jpg" },
                new Category { CategoryName = "ORS & Sachets", ImagePath = "/categories/ors-sachets.jpg" },
                new Category { CategoryName = "Other Products", ImagePath = "/categories/other-products.jpg" },
                new Category { CategoryName = "Lotion", ImagePath = "/categories/lotion.jpg" },
            };
            db.Categories.AddRange(categories);
            await db.SaveChangesAsync();
        }
        else
        {
            // Idempotent upgrade for existing databases (local & live cloud SQL Server):
            // 1) Replace old cartoon SVG category icons with realistic studio JPG photos
            var upgradedPaths = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                ["Eye Care"] = "/categories/eye-care.jpg",
                ["Baby Care"] = "/categories/baby-care.jpg",
                ["Other Products"] = "/categories/other-products.jpg",
                ["Lotion"] = "/categories/lotion.jpg",
            };

            var existingCats = await db.Categories.ToListAsync();
            var changed = false;

            foreach (var cat in existingCats)
            {
                if (upgradedPaths.TryGetValue(cat.CategoryName, out var newPath) &&
                    !string.Equals(cat.ImagePath, newPath, StringComparison.OrdinalIgnoreCase))
                {
                    cat.ImagePath = newPath;
                    changed = true;
                }
            }

            // 2) Ensure the new Tonic category exists
            if (!existingCats.Any(c => string.Equals(c.CategoryName, "Tonic", StringComparison.OrdinalIgnoreCase)))
            {
                db.Categories.Add(new Category
                {
                    CategoryName = "Tonic",
                    ImagePath = "/categories/tonic.jpg",
                });
                changed = true;
            }

            if (changed)
            {
                await db.SaveChangesAsync();
            }
        }

        // 3. Seed sample Storage Boxes & Medicines demonstrating 1 Box = 1 Photo + Multiple Medicines
        if (!await db.StorageBoxes.AnyAsync())
        {
            var catMap = await db.Categories.ToDictionaryAsync(c => c.CategoryName, c => c.CategoryId);

            var doloBox = new StorageBox { BoxName = "DOLO BOX", BoxImagePath = "/sample-boxes/dolo-box.svg" };
            var coldBox = new StorageBox { BoxName = "COLD & COUGH BOX", BoxImagePath = "/sample-boxes/cold-rack.svg" };
            var firstAidBox = new StorageBox { BoxName = "FIRST AID BOX", BoxImagePath = "/sample-boxes/first-aid-box.svg" };
            var skinBabyBox = new StorageBox { BoxName = "SKIN & BABY BOX", BoxImagePath = "/sample-boxes/skin-care-box.svg" };
            var eyeClinicBox = new StorageBox { BoxName = "CLINIC & EYE BOX", BoxImagePath = "/sample-boxes/eye-clinic-box.svg" };

            db.StorageBoxes.AddRange(doloBox, coldBox, firstAidBox, skinBabyBox, eyeClinicBox);
            await db.SaveChangesAsync();

            db.Medicines.AddRange(
                // DOLO BOX (5 medicines linked to same BoxId & BoxImagePath)
                new Medicine { MedicineName = "TELMA 40", BoxId = doloBox.BoxId, CategoryId = catMap["Tablets"], BrandName = "Glenmark", Combination = "Telmisartan 40 mg", Purpose = "Helps manage high blood pressure (hypertension)", Quantity = "15 strips" },
                new Medicine { MedicineName = "PAN 40", BoxId = doloBox.BoxId, CategoryId = catMap["Tablets"], BrandName = "Alkem", Combination = "Pantoprazole Sodium 40 mg", Purpose = "Acidity, acid reflux, and stomach ulcer relief", Quantity = "20 strips" },
                new Medicine { MedicineName = "TAZLOC 40", BoxId = doloBox.BoxId, CategoryId = catMap["Tablets"], BrandName = "USV", Combination = "Telmisartan 40 mg", Purpose = "Blood pressure management", Quantity = "12 strips" },
                new Medicine { MedicineName = "GLYCOMET 500", BoxId = doloBox.BoxId, CategoryId = catMap["Tablets"], BrandName = "USV", Combination = "Metformin Hydrochloride 500 mg", Purpose = "Blood sugar management (Type 2 diabetes)", Quantity = "18 strips" },
                new Medicine { MedicineName = "DOLO 650", BoxId = doloBox.BoxId, CategoryId = catMap["Tablets"], BrandName = "Micro Labs", Combination = "Paracetamol 650 mg", Purpose = "Fever and mild-to-moderate pain relief", Quantity = "35 strips" },

                // COLD & COUGH BOX
                new Medicine { MedicineName = "AMOXICLAV 625", BoxId = coldBox.BoxId, CategoryId = catMap["Capsules"], BrandName = "Cipla", Combination = "Amoxicillin 500 mg + Clavulanic Acid 125 mg", Purpose = "Antibiotic for bacterial infections (prescription only)", Quantity = "10 strips" },
                new Medicine { MedicineName = "BENADRYL SYRUP", BoxId = coldBox.BoxId, CategoryId = catMap["Syrups"], BrandName = "Johnson & Johnson", Combination = "Diphenhydramine HCl + Ammonium Chloride", Purpose = "Cough and throat irritation relief", Quantity = "8 bottles" },
                new Medicine { MedicineName = "OTRIVIN ADULT", BoxId = coldBox.BoxId, CategoryId = catMap["Drops"], BrandName = "Haleon", Combination = "Xylometazoline Hydrochloride 0.1%", Purpose = "Temporary nasal congestion relief", Quantity = "9 bottles" },
                new Medicine { MedicineName = "ELECTRAL ORS", BoxId = coldBox.BoxId, CategoryId = catMap["ORS & Sachets"], BrandName = "FDC", Combination = "WHO Oral Rehydration Salts", Purpose = "Rehydration and electrolyte replacement", Quantity = "40 sachets" },

                // FIRST AID BOX
                new Medicine { MedicineName = "SOFRAMYCIN CREAM", BoxId = firstAidBox.BoxId, CategoryId = catMap["Creams"], BrandName = "Sanofi", Combination = "Framycetin Sulphate 1% w/w", Purpose = "Topical antibacterial skin cream for minor cuts", Quantity = "14 tubes" },
                new Medicine { MedicineName = "BETADINE OINTMENT", BoxId = firstAidBox.BoxId, CategoryId = catMap["Ointments"], BrandName = "Win-Medicare", Combination = "Povidone-Iodine 5% w/w", Purpose = "Antiseptic ointment for wounds and abrasions", Quantity = "11 tubes" },
                new Medicine { MedicineName = "BAND-AID WASHPROOF", BoxId = firstAidBox.BoxId, CategoryId = catMap["First Aid"], BrandName = "Kenvue", Combination = "Sterile Adhesive Bandage", Purpose = "Protective covering for small cuts and scrapes", Quantity = "50 strips" },
                new Medicine { MedicineName = "DIGITAL THERMOMETER", BoxId = firstAidBox.BoxId, CategoryId = catMap["Medical Devices"], BrandName = "Omron", Combination = "Digital Fever Thermometer MC-246", Purpose = "Body temperature measurement", Quantity = "6 units" },

                // SKIN & BABY BOX
                new Medicine { MedicineName = "CALAMINE LOTION", BoxId = skinBabyBox.BoxId, CategoryId = catMap["Lotion"], BrandName = "Lacto Calamine", Combination = "Calamine + Kaolin + Glycerine", Purpose = "Soothing skin lotion for itching and mild irritation", Quantity = "10 bottles" },
                new Medicine { MedicineName = "PEARS PURE SOAP", BoxId = skinBabyBox.BoxId, CategoryId = catMap["Soaps"], BrandName = "Hindustan Unilever", Combination = "Glycerine Mild Cleansing Bar", Purpose = "Gentle skin cleansing soap", Quantity = "16 bars" },
                new Medicine { MedicineName = "KETOCONAZOLE SHAMPOO", BoxId = skinBabyBox.BoxId, CategoryId = catMap["Shampoos"], BrandName = "Cipla", Combination = "Ketoconazole 2% w/v", Purpose = "Anti-dandruff and antifungal scalp wash", Quantity = "7 bottles" },
                new Medicine { MedicineName = "JOHNSON BABY POWDER", BoxId = skinBabyBox.BoxId, CategoryId = catMap["Powders"], BrandName = "Kenvue", Combination = "Gentle Cornstarch Formula", Purpose = "Keeps baby skin dry and soft", Quantity = "9 bottles" },
                new Medicine { MedicineName = "WOODWARD GRIPE WATER", BoxId = skinBabyBox.BoxId, CategoryId = catMap["Baby Care"], BrandName = "Woodward", Combination = "Dill Seed Oil + Sarjika Kshara", Purpose = "Traditional soothing liquid for baby colic/gas", Quantity = "8 bottles" },

                // CLINIC & EYE BOX
                new Medicine { MedicineName = "REFRESH TEARS", BoxId = eyeClinicBox.BoxId, CategoryId = catMap["Eye Care"], BrandName = "Allergan", Combination = "Carboxymethylcellulose Sodium 0.5%", Purpose = "Lubricating eye drops for dry eyes", Quantity = "12 bottles" },
                new Medicine { MedicineName = "INSULIN SYRINGE 40IU", BoxId = eyeClinicBox.BoxId, CategoryId = catMap["Injections"], BrandName = "BD", Combination = "Sterile Single-Use 1 mL Syringe", Purpose = "Disposable syringe for insulin administration", Quantity = "30 units" },
                new Medicine { MedicineName = "COTTON ROLL 100G", BoxId = eyeClinicBox.BoxId, CategoryId = catMap["Other Products"], BrandName = "Surgical Care", Combination = "Absorbent Cotton Wool IP", Purpose = "General first-aid cleaning and dressing", Quantity = "20 rolls" }
            );
            await db.SaveChangesAsync();
        }
    }
}
