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
public class MedicinesController : ControllerBase
{
    private readonly AppDbContext _db;

    public MedicinesController(AppDbContext db)
    {
        _db = db;
    }

    // GET /api/medicines/search?q=TELMA&categoryId=1&limit=100
    [HttpGet("search")]
    public async Task<ActionResult<List<MedicineDto>>> Search(
        [FromQuery] string? q,
        [FromQuery] int? categoryId,
        [FromQuery] int limit = 100)
    {
        var take = Math.Clamp(limit, 1, 500);
        var query = _db.Medicines
            .AsNoTracking()
            .Include(m => m.StorageBox)
            .Include(m => m.Category)
            .AsQueryable();

        if (categoryId.HasValue && categoryId.Value > 0)
        {
            query = query.Where(m => m.CategoryId == categoryId.Value);
        }

        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim();
            query = query.Where(m =>
                m.MedicineName.Contains(term) ||
                m.Combination.Contains(term) ||
                m.BrandName.Contains(term) ||
                m.Purpose.Contains(term) ||
                m.StorageBox.BoxName.Contains(term));
        }

        var results = await query
            .OrderBy(m => m.MedicineName)
            .Take(take)
            .Select(m => new MedicineDto(
                m.MedicineId,
                m.MedicineName,
                m.BoxId,
                m.StorageBox.BoxName,
                m.StorageBox.BoxImagePath,
                m.CategoryId,
                m.Category.CategoryName,
                m.BrandName,
                m.Combination,
                m.Purpose,
                m.Quantity,
                m.CreatedDate,
                m.UpdatedDate
            ))
            .ToListAsync();

        return Ok(results);
    }

    // GET /api/medicines/by-ids?ids=1,2,3 — Used by Selected Products View Page
    [HttpGet("by-ids")]
    public async Task<ActionResult<List<MedicineDto>>> GetByIds([FromQuery] string ids)
    {
        if (string.IsNullOrWhiteSpace(ids)) return Ok(new List<MedicineDto>());

        var orderedIds = ids.Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => int.TryParse(s.Trim(), out var v) ? v : -1)
            .Where(v => v > 0)
            .Distinct()
            .ToList();

        if (orderedIds.Count == 0) return Ok(new List<MedicineDto>());

        var items = await _db.Medicines
            .AsNoTracking()
            .Include(m => m.StorageBox)
            .Include(m => m.Category)
            .Where(m => orderedIds.Contains(m.MedicineId))
            .Select(m => new MedicineDto(
                m.MedicineId,
                m.MedicineName,
                m.BoxId,
                m.StorageBox.BoxName,
                m.StorageBox.BoxImagePath,
                m.CategoryId,
                m.Category.CategoryName,
                m.BrandName,
                m.Combination,
                m.Purpose,
                m.Quantity,
                m.CreatedDate,
                m.UpdatedDate
            ))
            .ToListAsync();

        var map = items.ToDictionary(i => i.MedicineId);
        return Ok(orderedIds.Where(map.ContainsKey).Select(id => map[id]).ToList());
    }

    // POST /api/medicines/box/{boxId} — Add another medicine to an existing storage box
    [Authorize(Roles = "Admin")]
    [HttpPost("box/{boxId:int}")]
    public async Task<ActionResult<MedicineDto>> AddToBox(int boxId, [FromBody] MedicineEntryInput input)
    {
        var box = await _db.StorageBoxes.FindAsync(boxId);
        if (box == null) return NotFound(new { message = "Storage box not found." });

        var cat = await _db.Categories.FindAsync(input.CategoryId);
        if (cat == null) return BadRequest(new { message = "Category not found." });

        var now = DateTime.UtcNow;
        var med = new Medicine
        {
            MedicineName = input.MedicineName.Trim().ToUpperInvariant(),
            BoxId = boxId,
            CategoryId = input.CategoryId,
            BrandName = (input.BrandName ?? string.Empty).Trim(),
            Combination = (input.Combination ?? string.Empty).Trim(),
            Purpose = (input.Purpose ?? string.Empty).Trim(),
            Quantity = (input.Quantity ?? string.Empty).Trim(),
            CreatedDate = now,
            UpdatedDate = now,
        };

        _db.Medicines.Add(med);
        await _db.SaveChangesAsync();

        return Ok(new MedicineDto(
            med.MedicineId, med.MedicineName, box.BoxId, box.BoxName, box.BoxImagePath,
            cat.CategoryId, cat.CategoryName, med.BrandName, med.Combination, med.Purpose,
            med.Quantity, med.CreatedDate, med.UpdatedDate
        ));
    }

    // PUT /api/medicines/{id}
    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<MedicineDto>> Update(int id, [FromBody] UpdateMedicineRequest req)
    {
        var med = await _db.Medicines.FindAsync(id);
        if (med == null) return NotFound(new { message = "Medicine entry not found." });

        var box = await _db.StorageBoxes.FindAsync(req.BoxId);
        if (box == null) return BadRequest(new { message = "Selected storage box not found." });

        var cat = await _db.Categories.FindAsync(req.CategoryId);
        if (cat == null) return BadRequest(new { message = "Selected category not found." });

        med.MedicineName = req.MedicineName.Trim().ToUpperInvariant();
        med.BoxId = req.BoxId;
        med.CategoryId = req.CategoryId;
        med.BrandName = (req.BrandName ?? string.Empty).Trim();
        med.Combination = (req.Combination ?? string.Empty).Trim();
        med.Purpose = (req.Purpose ?? string.Empty).Trim();
        med.Quantity = (req.Quantity ?? string.Empty).Trim();
        med.UpdatedDate = DateTime.UtcNow;

        await _db.SaveChangesAsync();

        return Ok(new MedicineDto(
            med.MedicineId, med.MedicineName, box.BoxId, box.BoxName, box.BoxImagePath,
            cat.CategoryId, cat.CategoryName, med.BrandName, med.Combination, med.Purpose,
            med.Quantity, med.CreatedDate, med.UpdatedDate
        ));
    }

    // DELETE /api/medicines/{id} — Never deletes the shared storage box photo
    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var med = await _db.Medicines.FindAsync(id);
        if (med == null) return NotFound(new { message = "Medicine entry not found." });

        _db.Medicines.Remove(med);
        await _db.SaveChangesAsync();
        return Ok(new { message = $"Deleted '{med.MedicineName}'." });
    }
}
