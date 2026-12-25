using System.ComponentModel.DataAnnotations;

namespace MuthuMedical.Api.DTOs;

/* -------- Auth -------- */
public record PasswordLoginRequest([Required] string Password);

public record ChangePasswordRequest(
    [Required] string CurrentPassword,
    [Required] string NewPassword
);

public record AuthResponse(string Token, string Role, string Message);

/* -------- Categories -------- */
public record CategoryDto(int CategoryId, string CategoryName, string ImagePath, int MedicineCount);

public record CreateCategoryRequest([Required, MaxLength(120)] string CategoryName, string? ImagePath);

public record UpdateCategoryRequest([Required, MaxLength(120)] string CategoryName);

/* -------- Dashboard -------- */
public record DashboardDto(
    int TotalMedicines,
    int TotalBoxes,
    int TotalCategories,
    List<CategoryDto> Categories,
    int TotalCombinations = 0,
    int TotalBrands = 0
);

public record ProductDirectoryItemDto(
    int MedicineId,
    string MedicineName,
    string CategoryName
);

/* -------- Storage Boxes & Medicines -------- */
public record MedicineDto(
    int MedicineId,
    string MedicineName,
    int BoxId,
    string BoxName,
    string BoxImagePath,
    int CategoryId,
    string CategoryName,
    string BrandName,
    string Combination,
    string Purpose,
    string Quantity,
    DateTime CreatedDate,
    DateTime UpdatedDate
);

public record StorageBoxSummaryDto(
    int BoxId,
    string BoxName,
    string BoxImagePath,
    int MedicineCount,
    DateTime CreatedDate,
    DateTime UpdatedDate,
    string? ImagePublicId = null,
    string? ImageProvider = null,
    string? ImageFormat = null,
    int? ImageWidth = null,
    int? ImageHeight = null,
    long? OriginalFileSizeBytes = null,
    long? CompressedFileSizeBytes = null
);

public record StorageBoxDetailDto(
    int BoxId,
    string BoxName,
    string BoxImagePath,
    DateTime CreatedDate,
    DateTime UpdatedDate,
    List<MedicineDto> Medicines,
    string? ImagePublicId = null,
    string? ImageProvider = null,
    string? ImageFormat = null,
    int? ImageWidth = null,
    int? ImageHeight = null,
    long? OriginalFileSizeBytes = null,
    long? CompressedFileSizeBytes = null
);

public record MedicineEntryInput(
    [Required, MaxLength(200)] string MedicineName,
    int CategoryId,
    string? BrandName,
    string? Combination,
    string? Purpose,
    string? Quantity
);

public record UpdateMedicineRequest(
    [Required, MaxLength(200)] string MedicineName,
    int BoxId,
    int CategoryId,
    string? BrandName,
    string? Combination,
    string? Purpose,
    string? Quantity
);

/* -------- Medicine Combination Reference / Alternatives -------- */
public record ReferenceMatchDto(
    MedicineDto Medicine,
    string MatchType // "exact" | "ingredient"
);

public record ReferenceResponseDto(
    MedicineDto SourceMedicine,
    string Combination,
    List<string> Ingredients,
    List<ReferenceMatchDto> Matches
);

/* -------- Site Branding Settings -------- */
public record SiteSettingsDto(
    string ShopName,
    string? LogoImagePath,
    string? LoginBackgroundPath,
    DateTime UpdatedDate
);

public record UpdateShopNameRequest([Required, MaxLength(120)] string ShopName);

/* -------- Chatbot -------- */
public record ChatRequest([Required] string Message);

public record ChatResponse(string Reply, List<MedicineDto> Matches);
