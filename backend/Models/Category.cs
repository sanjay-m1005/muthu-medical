using System.ComponentModel.DataAnnotations;

namespace MuthuMedical.Api.Models;

public class Category
{
    [Key]
    public int CategoryId { get; set; }

    [Required, MaxLength(120)]
    public string CategoryName { get; set; } = string.Empty;

    [MaxLength(500)]
    public string ImagePath { get; set; } = "/categories/other-products.jpg";

    // Cloudinary public_id for safe cleanup when replacing a custom category photo
    [MaxLength(300)]
    public string? ImagePublicId { get; set; }

    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

    public ICollection<Medicine> Medicines { get; set; } = new List<Medicine>();
}
