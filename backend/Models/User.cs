using System.ComponentModel.DataAnnotations;

namespace MuthuMedical.Api.Models;

public class User
{
    [Key]
    public int UserId { get; set; }

    [Required, MaxLength(30)]
    public string Role { get; set; } = string.Empty; // "Staff" (shop login) or "Admin"

    [Required, MaxLength(500)]
    public string PasswordHash { get; set; } = string.Empty;

    public DateTime UpdatedDate { get; set; } = DateTime.UtcNow;
}
