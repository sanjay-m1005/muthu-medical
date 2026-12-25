using System.ComponentModel.DataAnnotations;

namespace MuthuMedical.Api.Models;

public class SiteSetting
{
    [Key]
    public int SettingId { get; set; }

    [Required, MaxLength(120)]
    public string ShopName { get; set; } = "MUTHU MEDICAL";

    // Stores Cloudinary HTTPS URL (null/empty = default bundled Murugan image)
    [MaxLength(500)]
    public string? LogoImagePath { get; set; }

    [MaxLength(300)]
    public string? LogoPublicId { get; set; }

    // Stores Cloudinary HTTPS URL (null/empty = default bundled Murugan image)
    [MaxLength(500)]
    public string? LoginBackgroundPath { get; set; }

    [MaxLength(300)]
    public string? LoginBackgroundPublicId { get; set; }

    public DateTime UpdatedDate { get; set; } = DateTime.UtcNow;
}
