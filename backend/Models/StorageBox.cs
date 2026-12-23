using System.ComponentModel.DataAnnotations;

namespace MuthuMedical.Api.Models;

public class StorageBox
{
    [Key]
    public int BoxId { get; set; }

    [Required, MaxLength(150)]
    public string BoxName { get; set; } = string.Empty;

    // Stores relative local path (/uploads/boxes/...) or Cloudinary HTTPS URL — never binary image blobs in SQL.
    [Required, MaxLength(500)]
    public string BoxImagePath { get; set; } = string.Empty;

    // Cloudinary public_id (or cloud object key) used for safe replacement/deletion.
    [MaxLength(300)]
    public string? ImagePublicId { get; set; }

    [MaxLength(30)]
    public string? ImageProvider { get; set; }

    [MaxLength(20)]
    public string? ImageFormat { get; set; }

    public int? ImageWidth { get; set; }

    public int? ImageHeight { get; set; }

    public long? OriginalFileSizeBytes { get; set; }

    public long? CompressedFileSizeBytes { get; set; }

    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedDate { get; set; } = DateTime.UtcNow;

    // One StorageBox -> Many Medicines (all sharing BoxImagePath)
    public ICollection<Medicine> Medicines { get; set; } = new List<Medicine>();
}
