using System.ComponentModel.DataAnnotations;

namespace MuthuMedical.Api.Models;

public class StorageBox
{
    [Key]
    public int BoxId { get; set; }

    [Required, MaxLength(150)]
    public string BoxName { get; set; } = string.Empty;

    // Stores relative local path (/uploads/boxes/...) or future Cloudflare R2 URL — never binary image blobs in SQL.
    [Required, MaxLength(500)]
    public string BoxImagePath { get; set; } = string.Empty;

    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedDate { get; set; } = DateTime.UtcNow;

    // One StorageBox -> Many Medicines (all sharing BoxImagePath)
    public ICollection<Medicine> Medicines { get; set; } = new List<Medicine>();
}
