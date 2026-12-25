using Microsoft.EntityFrameworkCore;
using MuthuMedical.Api.Models;

namespace MuthuMedical.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<StorageBox> StorageBoxes => Set<StorageBox>();
    public DbSet<Medicine> Medicines => Set<Medicine>();
    public DbSet<SiteSetting> SiteSettings => Set<SiteSetting>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Unique Role for Staff / Admin password records
        modelBuilder.Entity<User>()
            .HasIndex(u => u.Role)
            .IsUnique();

        // Unique category names
        modelBuilder.Entity<Category>()
            .HasIndex(c => c.CategoryName)
            .IsUnique();

        // Fast index for box lookups
        modelBuilder.Entity<StorageBox>()
            .HasIndex(b => b.BoxName);

        // One StorageBox -> Many Medicines
        modelBuilder.Entity<Medicine>()
            .HasOne(m => m.StorageBox)
            .WithMany(b => b.Medicines)
            .HasForeignKey(m => m.BoxId)
            .OnDelete(DeleteBehavior.Cascade);

        // One Category -> Many Medicines (Restrict prevents orphaned medicines when deleting a category)
        modelBuilder.Entity<Medicine>()
            .HasOne(m => m.Category)
            .WithMany(c => c.Medicines)
            .HasForeignKey(m => m.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        // Fast search indexes for 2,000+ medicines
        modelBuilder.Entity<Medicine>()
            .HasIndex(m => m.MedicineName);

        modelBuilder.Entity<Medicine>()
            .HasIndex(m => m.BrandName);

        modelBuilder.Entity<Medicine>()
            .HasIndex(m => m.Combination);
    }
}
