using System.ComponentModel.DataAnnotations;

namespace MuthuMedical.Api.Models;

public class Medicine
{
    [Key]
    public int MedicineId { get; set; }

    [Required, MaxLength(200)]
    public string MedicineName { get; set; } = string.Empty;

    // Foreign Key -> StorageBoxes
    public int BoxId { get; set; }
    public StorageBox StorageBox { get; set; } = null!;

    // Foreign Key -> Categories
    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;

    [MaxLength(150)]
    public string BrandName { get; set; } = string.Empty;

    [MaxLength(350)]
    public string Combination { get; set; } = string.Empty;

    [MaxLength(500)]
    public string Purpose { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Quantity { get; set; } = string.Empty;

    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedDate { get; set; } = DateTime.UtcNow;
}
