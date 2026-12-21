using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MuthuMedical.Api.Data;
using MuthuMedical.Api.DTOs;
using MuthuMedical.Api.Models;
using MuthuMedical.Api.Services;

namespace MuthuMedical.Api.Controllers;

[ApiController]
[Route("api/storage-boxes")]
[Authorize(Roles = "Staff")]
public class StorageBoxesController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ImageStorageService _images;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public StorageBoxesController(AppDbContext db, ImageStorageService images)
    {
        _db = db;
        _images = images;
    }

    // GET /api/storage-boxes?q=DOLO
    [HttpGet]
    public async Task<ActionResult<List<StorageBoxSummaryDto>>> GetBoxes([FromQuery] string? q)
    {
        var query = _db.StorageBoxes.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim();
            query = query.Where(b => b.BoxName.Contains(term));
        }

        var list = await query
            .OrderByDescending(b => b.UpdatedDate)
            .Select(b => new StorageBoxSummaryDto(
                b.BoxId,
                b.BoxName,
                b.BoxImagePath,
                b.Medicines.Count,
                b.CreatedDate,
                b.UpdatedDate
            ))
            .ToListAsync();

        return Ok(list);
    }

    // GET /api/storage-boxes/{boxId}
    [HttpGet("{boxId:int}")]
    public async Task<ActionResult<StorageBoxDetailDto>> GetBoxDetail(int boxId)
    {
        var box = await _db.StorageBoxes
            .AsNoTracking()
            .Include(b => b.Medicines)
                .ThenInclude(m => m.Category)
            .FirstOrDefaultAsync(b => b.BoxId == boxId);

        if (box == null) return NotFound(new { message = "Storage box not found." });

        var meds = box.Medicines
            .OrderBy(m => m.MedicineName)
            .Select(m => new MedicineDto(
                m.MedicineId,
                m.MedicineName,
                box.BoxId,
                box.BoxName,
                box.BoxImagePath,
                m.CategoryId,
                m.Category.CategoryName,
                m.BrandName,
                m.Combination,
                m.Purpose,
                m.Quantity,
                m.CreatedDate,
                m.UpdatedDate
            ))
            .ToList();

        return Ok(new StorageBoxDetailDto(
            box.BoxId,
            box.BoxName,
            box.BoxImagePath,
            box.CreatedDate,
            box.UpdatedDate,
            meds
        ));
    }

    // POST /api/storage-boxes (multipart/form-data: boxName + image + medicinesJson)
    // Saves ONE StorageBox + ONE photo + ALL medicine entries atomically.
    [Authorize(Roles = "Admin")]
    [HttpPost]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<ActionResult<StorageBoxDetailDto>> CreateBoxWithMedicines(
        [FromForm] string boxName,
        [FromForm] IFormFile image,
        [FromForm] string medicinesJson)
    {
        var trimmedName = (boxName ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(trimmedName))
            return BadRequest(new { message = "Storage Box Name is required." });

        List<MedicineEntryInput>? entries;
        try
        {
            entries = JsonSerializer.Deserialize<List<MedicineEntryInput>>(medicinesJson, JsonOpts);
        }
        catch
        {
            return BadRequest(new { message = "Invalid medicine entries JSON." });
        }

        if (entries == null || entries.Count == 0)
            return BadRequest(new { message = "Add at least one medicine entry for this box." });

        if (entries.Any(e => string.IsNullOrWhiteSpace(e.MedicineName)))
            return BadRequest(new { message = "Every medicine entry must have a Medicine / Table Name." });

        var imagePath = await _images.SaveBoxImageAsync(image);
        var now = DateTime.UtcNow;

        await using var tx = await _db.Database.BeginTransactionAsync();
        try
        {
            var box = new StorageBox
            {
                BoxName = trimmedName,
                BoxImagePath = imagePath,
                CreatedDate = now,
                UpdatedDate = now,
            };

            _db.StorageBoxes.Add(box);
            await _db.SaveChangesAsync();

            var medEntities = entries.Select(e => new Medicine
            {
                MedicineName = e.MedicineName.Trim().ToUpperInvariant(),
                BoxId = box.BoxId,
                CategoryId = e.CategoryId,
                BrandName = (e.BrandName ?? string.Empty).Trim(),
                Combination = (e.Combination ?? string.Empty).Trim(),
                Purpose = (e.Purpose ?? string.Empty).Trim(),
                Quantity = (e.Quantity ?? string.Empty).Trim(),
                CreatedDate = now,
                UpdatedDate = now,
            }).ToList();

            _db.Medicines.AddRange(medEntities);
            await _db.SaveChangesAsync();
            await tx.CommitAsync();

            return await GetBoxDetail(box.BoxId);
        }
        catch
        {
            await tx.RollbackAsync();
            _images.TryDeleteBoxImageIfLocal(imagePath);
            throw;
        }
    }

    // PUT /api/storage-boxes/{boxId} (rename and/or replace single box photo for all its medicines)
    [Authorize(Roles = "Admin")]
    [HttpPut("{boxId:int}")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<ActionResult<StorageBoxSummaryDto>> UpdateBox(
        int boxId,
        [FromForm] string boxName,
        [FromForm] IFormFile? image)
    {
        var box = await _db.StorageBoxes.Include(b => b.Medicines).FirstOrDefaultAsync(b => b.BoxId == boxId);
        if (box == null) return NotFound(new { message = "Storage box not found." });

        var trimmedName = (boxName ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(trimmedName))
            return BadRequest(new { message = "Storage Box Name cannot be empty." });

        string? oldImagePath = null;
        if (image != null && image.Length > 0)
        {
            oldImagePath = box.BoxImagePath;
            box.BoxImagePath = await _images.SaveBoxImageAsync(image);
        }

        box.BoxName = trimmedName;
        box.UpdatedDate = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        // Remove old local image ONLY if no other storage box references it
        if (!string.IsNullOrWhiteSpace(oldImagePath))
        {
            var stillUsed = await _db.StorageBoxes.AnyAsync(b => b.BoxImagePath == oldImagePath);
            if (!stillUsed) _images.TryDeleteBoxImageIfLocal(oldImagePath);
        }

        return Ok(new StorageBoxSummaryDto(
            box.BoxId,
            box.BoxName,
            box.BoxImagePath,
            box.Medicines.Count,
            box.CreatedDate,
            box.UpdatedDate
        ));
    }

    // DELETE /api/storage-boxes/{boxId}
    [Authorize(Roles = "Admin")]
    [HttpDelete("{boxId:int}")]
    public async Task<IActionResult> DeleteBox(int boxId)
    {
        var box = await _db.StorageBoxes.Include(b => b.Medicines).FirstOrDefaultAsync(b => b.BoxId == boxId);
        if (box == null) return NotFound(new { message = "Storage box not found." });

        var imagePath = box.BoxImagePath;
        var medCount = box.Medicines.Count;

        _db.StorageBoxes.Remove(box);
        await _db.SaveChangesAsync();

        var stillUsed = await _db.StorageBoxes.AnyAsync(b => b.BoxImagePath == imagePath);
        if (!stillUsed) _images.TryDeleteBoxImageIfLocal(imagePath);

        return Ok(new { message = $"Deleted '{box.BoxName}' and {medCount} medicine(s).", deletedMedicines = medCount });
    }
}
