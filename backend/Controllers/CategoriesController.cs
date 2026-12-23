using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MuthuMedical.Api.Data;
using MuthuMedical.Api.DTOs;
using MuthuMedical.Api.Models;

namespace MuthuMedical.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Staff")]
public class CategoriesController : ControllerBase
{
    private readonly AppDbContext _db;

    public CategoriesController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<CategoryDto>>> GetAll()
    {
        var categories = await _db.Categories
            .AsNoTracking()
            .OrderBy(c => c.CategoryId)
            .Select(c => new CategoryDto(
                c.CategoryId,
                c.CategoryName,
                c.ImagePath,
                c.Medicines.Count
            ))
            .ToListAsync();

        return Ok(categories);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<CategoryDto>> Create([FromBody] CreateCategoryRequest request)
    {
        var name = request.CategoryName.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Category name is required." });

        var exists = await _db.Categories.AnyAsync(c => c.CategoryName.ToLower() == name.ToLower());
        if (exists)
            return Conflict(new { message = "A category with this name already exists." });

        var cat = new Category
        {
            CategoryName = name,
            ImagePath = string.IsNullOrWhiteSpace(request.ImagePath)
                ? "/categories/other-products.svg"
                : request.ImagePath.Trim(),
        };

        _db.Categories.Add(cat);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetAll), new { id = cat.CategoryId },
            new CategoryDto(cat.CategoryId, cat.CategoryName, cat.ImagePath, 0));
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<CategoryDto>> Update(int id, [FromBody] UpdateCategoryRequest request)
    {
        var cat = await _db.Categories.FindAsync(id);
        if (cat == null) return NotFound(new { message = "Category not found." });

        var name = request.CategoryName.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Category name is required." });

        var duplicate = await _db.Categories.AnyAsync(c =>
            c.CategoryId != id && c.CategoryName.ToLower() == name.ToLower());
        if (duplicate)
            return Conflict(new { message = "Another category already uses this name." });

        cat.CategoryName = name;
        await _db.SaveChangesAsync();

        var count = await _db.Medicines.CountAsync(m => m.CategoryId == id);
        return Ok(new CategoryDto(cat.CategoryId, cat.CategoryName, cat.ImagePath, count));
    }

    // Safe delete: optionally reassigns medicines to another category before removing
    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, [FromQuery] int? reassignToId)
    {
        var cat = await _db.Categories.FindAsync(id);
        if (cat == null) return NotFound(new { message = "Category not found." });

        var affected = await _db.Medicines.Where(m => m.CategoryId == id).ToListAsync();
        if (affected.Count > 0)
        {
            if (!reassignToId.HasValue || reassignToId.Value == id)
            {
                return BadRequest(new
                {
                    message = $"Cannot delete '{cat.CategoryName}' because {affected.Count} medicine(s) belong to it. Provide reassignToId."
                });
            }

            var targetExists = await _db.Categories.AnyAsync(c => c.CategoryId == reassignToId.Value);
            if (!targetExists)
                return BadRequest(new { message = "Replacement category not found." });

            foreach (var m in affected)
            {
                m.CategoryId = reassignToId.Value;
                m.UpdatedDate = DateTime.UtcNow;
            }
        }

        _db.Categories.Remove(cat);
        await _db.SaveChangesAsync();

        return Ok(new { message = "Category deleted safely.", reassignedCount = affected.Count });
    }
}
