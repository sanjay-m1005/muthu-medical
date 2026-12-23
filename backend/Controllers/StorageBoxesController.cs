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

    // GET /api/storage-boxes/storage-status — Admin-only live check for Cloudinary connection (never exposes secrets)
    [Authorize(Roles = "Admin")]
    [HttpGet("storage-status")]
    public async Task<ActionResult<StorageConnectionStatus>> GetStorageStatus(CancellationToken ct)
    {
        var status = await _images.CheckConnectionAsync(ct);
        return status.Connected ? Ok(status) : StatusCode(503, status);
    }

    // GET /api/storage-boxes/cloud-usage — Admin-only live Cloudinary storage usage (never exposes secrets)
    [Authorize(Roles = "Admin")]
    [HttpGet("cloud-usage")]
    public async Task<ActionResult<CloudUsageSummary>> GetCloudUsage(CancellationToken ct)
    {
        var usage = await _images.GetCloudUsageAsync(ct);
        return Ok(usage);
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
                b.UpdatedDate,
                b.ImagePublicId,
                b.ImageProvider,
                b.ImageFormat,
                b.ImageWidth,
                b.ImageHeight,
                b.OriginalFileSizeBytes,
                b.CompressedFileSizeBytes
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
            meds,
            box.ImagePublicId,
            box.ImageProvider,
            box.ImageFormat,
            box.ImageWidth,
            box.ImageHeight,
            box.OriginalFileSizeBytes,
            box.CompressedFileSizeBytes
        ));
    }

    // POST /api/storage-boxes (multipart/form-data: boxName + image + medicinesJson)
    // Saves ONE StorageBox + ONE photo + ALL medicine entries atomically (retry-safe for Azure SQL).
    [Authorize(Roles = "Admin")]
    [HttpPost]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<ActionResult<StorageBoxDetailDto>> CreateBoxWithMedicines(
        [FromForm] string boxName,
        [FromForm] IFormFile image,
        [FromForm] string medicinesJson,
        [FromForm] long? originalFileSizeBytes,
        CancellationToken ct)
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

        // Validate every referenced CategoryId exists before uploading image
        var requestedCatIds = entries.Select(e => e.CategoryId).Distinct().ToList();
        var existingCatIds = await _db.Categories
            .Where(c => requestedCatIds.Contains(c.CategoryId))
            .Select(c => c.CategoryId)
            .ToListAsync(ct);

        if (existingCatIds.Count != requestedCatIds.Count)
            return BadRequest(new { message = "One or more selected categories do not exist." });

        StoredImageResult storedImage;
        try
        {
            storedImage = await _images.SaveBoxImageWithMetadataAsync(image, ct);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }

        var now = DateTime.UtcNow;
        var strategy = _db.Database.CreateExecutionStrategy();
        int createdBoxId = 0;

        try
        {
            await strategy.ExecuteAsync(async () =>
            {
                await using var tx = await _db.Database.BeginTransactionAsync(ct);

                var box = new StorageBox
                {
                    BoxName = trimmedName,
                    BoxImagePath = storedImage.Url,
                    ImagePublicId = storedImage.PublicId,
                    ImageProvider = _images.ActiveProvider,
                    ImageFormat = storedImage.Format,
                    ImageWidth = storedImage.Width,
                    ImageHeight = storedImage.Height,
                    OriginalFileSizeBytes = originalFileSizeBytes is > 0 ? originalFileSizeBytes : image.Length,
                    CompressedFileSizeBytes = storedImage.Bytes ?? image.Length,
                    CreatedDate = now,
                    UpdatedDate = now,
                };

                _db.StorageBoxes.Add(box);
                await _db.SaveChangesAsync(ct);

                var medEntities = entries.Select(e => new Medicine
                {
                    MedicineName = e.MedicineName.Trim().ToUpperInvariant(),
                    BoxId = box.BoxId,
                    CategoryId = e.CategoryId,
                    BrandName = (e.BrandName ?? string.Empty).Trim().ToUpperInvariant(),
                    Combination = (e.Combination ?? string.Empty).Trim().ToUpperInvariant(),
                    Purpose = (e.Purpose ?? string.Empty).Trim().ToUpperInvariant(),
                    Quantity = (e.Quantity ?? string.Empty).Trim().ToUpperInvariant(),
                    CreatedDate = now,
                    UpdatedDate = now,
                }).ToList();

                _db.Medicines.AddRange(medEntities);
                await _db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);

                createdBoxId = box.BoxId;
            });

            return await GetBoxDetail(createdBoxId);
        }
        catch
        {
            await _images.TryDeleteBoxImageAsync(storedImage.Url, storedImage.PublicId, ct);
            throw;
        }
    }

    // POST /api/storage-boxes/bulk-image — Admin-only bulk image upload for 1,000+ boxes
    // Prevents duplicates by BoxName:
    //   - duplicatePolicy="skip" (default): returns 409 Conflict without touching existing box or medicines
    //   - duplicatePolicy="replace": updates ONLY the box photo/metadata, keeping all existing medicines intact
    [Authorize(Roles = "Admin")]
    [HttpPost("bulk-image")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<IActionResult> BulkUploadBoxImage(
        [FromForm] string boxName,
        [FromForm] IFormFile image,
        [FromForm] long? originalFileSizeBytes,
        [FromForm] string? duplicatePolicy,
        CancellationToken ct)
    {
        var trimmedName = (boxName ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(trimmedName))
            return BadRequest(new { message = "Storage Box Name is required." });

        if (trimmedName.Length > 150)
            trimmedName = trimmedName[..150];

        var policy = (duplicatePolicy ?? "skip").Trim().ToLowerInvariant();
        var existing = await _db.StorageBoxes
            .Include(b => b.Medicines)
            .FirstOrDefaultAsync(b => b.BoxName.ToUpper() == trimmedName, ct);

        if (existing != null && policy != "replace")
        {
            return Conflict(new
            {
                status = "skipped",
                message = $"Box '{trimmedName}' already exists ({existing.Medicines.Count} medicines kept safe).",
                box = new StorageBoxSummaryDto(
                    existing.BoxId, existing.BoxName, existing.BoxImagePath, existing.Medicines.Count,
                    existing.CreatedDate, existing.UpdatedDate, existing.ImagePublicId, existing.ImageProvider,
                    existing.ImageFormat, existing.ImageWidth, existing.ImageHeight,
                    existing.OriginalFileSizeBytes, existing.CompressedFileSizeBytes)
            });
        }

        StoredImageResult storedImage;
        try
        {
            storedImage = await _images.SaveBoxImageWithMetadataAsync(image, ct);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }

        var now = DateTime.UtcNow;

        if (existing != null)
        {
            var oldImagePath = existing.BoxImagePath;
            var oldPublicId = existing.ImagePublicId;

            existing.BoxImagePath = storedImage.Url;
            existing.ImagePublicId = storedImage.PublicId;
            existing.ImageProvider = _images.ActiveProvider;
            existing.ImageFormat = storedImage.Format;
            existing.ImageWidth = storedImage.Width;
            existing.ImageHeight = storedImage.Height;
            existing.OriginalFileSizeBytes = originalFileSizeBytes is > 0 ? originalFileSizeBytes : image.Length;
            existing.CompressedFileSizeBytes = storedImage.Bytes ?? image.Length;
            existing.UpdatedDate = now;

            try
            {
                await _db.SaveChangesAsync(ct);
            }
            catch
            {
                await _images.TryDeleteBoxImageAsync(storedImage.Url, storedImage.PublicId, ct);
                throw;
            }

            if (!string.IsNullOrWhiteSpace(oldImagePath))
            {
                var stillUsed = await _db.StorageBoxes.AnyAsync(b => b.BoxImagePath == oldImagePath, ct);
                if (!stillUsed) await _images.TryDeleteBoxImageAsync(oldImagePath, oldPublicId, ct);
            }

            return Ok(new
            {
                status = "updated",
                message = $"Updated photo for '{existing.BoxName}' ({existing.Medicines.Count} existing medicines preserved).",
                box = new StorageBoxSummaryDto(
                    existing.BoxId, existing.BoxName, existing.BoxImagePath, existing.Medicines.Count,
                    existing.CreatedDate, existing.UpdatedDate, existing.ImagePublicId, existing.ImageProvider,
                    existing.ImageFormat, existing.ImageWidth, existing.ImageHeight,
                    existing.OriginalFileSizeBytes, existing.CompressedFileSizeBytes)
            });
        }

        var newBox = new StorageBox
        {
            BoxName = trimmedName,
            BoxImagePath = storedImage.Url,
            ImagePublicId = storedImage.PublicId,
            ImageProvider = _images.ActiveProvider,
            ImageFormat = storedImage.Format,
            ImageWidth = storedImage.Width,
            ImageHeight = storedImage.Height,
            OriginalFileSizeBytes = originalFileSizeBytes is > 0 ? originalFileSizeBytes : image.Length,
            CompressedFileSizeBytes = storedImage.Bytes ?? image.Length,
            CreatedDate = now,
            UpdatedDate = now,
        };

        try
        {
            _db.StorageBoxes.Add(newBox);
            await _db.SaveChangesAsync(ct);
        }
        catch
        {
            await _images.TryDeleteBoxImageAsync(storedImage.Url, storedImage.PublicId, ct);
            throw;
        }

        return Ok(new
        {
            status = "created",
            message = $"Uploaded '{newBox.BoxName}' to {_images.ActiveProvider}.",
            box = new StorageBoxSummaryDto(
                newBox.BoxId, newBox.BoxName, newBox.BoxImagePath, 0,
                newBox.CreatedDate, newBox.UpdatedDate, newBox.ImagePublicId, newBox.ImageProvider,
                newBox.ImageFormat, newBox.ImageWidth, newBox.ImageHeight,
                newBox.OriginalFileSizeBytes, newBox.CompressedFileSizeBytes)
        });
    }

    // PUT /api/storage-boxes/{boxId} (rename and/or replace single box photo for all its medicines)
    [Authorize(Roles = "Admin")]
    [HttpPut("{boxId:int}")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<ActionResult<StorageBoxSummaryDto>> UpdateBox(
        int boxId,
        [FromForm] string boxName,
        [FromForm] IFormFile? image,
        [FromForm] long? originalFileSizeBytes,
        CancellationToken ct)
    {
        var box = await _db.StorageBoxes.Include(b => b.Medicines).FirstOrDefaultAsync(b => b.BoxId == boxId, ct);
        if (box == null) return NotFound(new { message = "Storage box not found." });

        var trimmedName = (boxName ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(trimmedName))
            return BadRequest(new { message = "Storage Box Name cannot be empty." });

        string? oldImagePath = null;
        string? oldPublicId = null;
        StoredImageResult? newImage = null;

        if (image != null && image.Length > 0)
        {
            oldImagePath = box.BoxImagePath;
            oldPublicId = box.ImagePublicId;
            try
            {
                newImage = await _images.SaveBoxImageWithMetadataAsync(image, ct);
                box.BoxImagePath = newImage.Url;
                box.ImagePublicId = newImage.PublicId;
                box.ImageProvider = _images.ActiveProvider;
                box.ImageFormat = newImage.Format;
                box.ImageWidth = newImage.Width;
                box.ImageHeight = newImage.Height;
                box.OriginalFileSizeBytes = originalFileSizeBytes is > 0 ? originalFileSizeBytes : image.Length;
                box.CompressedFileSizeBytes = newImage.Bytes ?? image.Length;
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        box.BoxName = trimmedName;
        box.UpdatedDate = DateTime.UtcNow;

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch
        {
            if (newImage != null)
                await _images.TryDeleteBoxImageAsync(newImage.Url, newImage.PublicId, ct);
            throw;
        }

        // Remove old image ONLY if no other storage box references it
        if (!string.IsNullOrWhiteSpace(oldImagePath))
        {
            var stillUsed = await _db.StorageBoxes.AnyAsync(b => b.BoxImagePath == oldImagePath, ct);
            if (!stillUsed) await _images.TryDeleteBoxImageAsync(oldImagePath, oldPublicId, ct);
        }

        return Ok(new StorageBoxSummaryDto(
            box.BoxId,
            box.BoxName,
            box.BoxImagePath,
            box.Medicines.Count,
            box.CreatedDate,
            box.UpdatedDate,
            box.ImagePublicId,
            box.ImageProvider,
            box.ImageFormat,
            box.ImageWidth,
            box.ImageHeight,
            box.OriginalFileSizeBytes,
            box.CompressedFileSizeBytes
        ));
    }

    // DELETE /api/storage-boxes/{boxId}
    [Authorize(Roles = "Admin")]
    [HttpDelete("{boxId:int}")]
    public async Task<IActionResult> DeleteBox(int boxId, CancellationToken ct)
    {
        var box = await _db.StorageBoxes.Include(b => b.Medicines).FirstOrDefaultAsync(b => b.BoxId == boxId, ct);
        if (box == null) return NotFound(new { message = "Storage box not found." });

        var imagePath = box.BoxImagePath;
        var publicId = box.ImagePublicId;
        var medCount = box.Medicines.Count;

        _db.StorageBoxes.Remove(box);
        await _db.SaveChangesAsync(ct);

        var stillUsed = await _db.StorageBoxes.AnyAsync(b => b.BoxImagePath == imagePath, ct);
        if (!stillUsed) await _images.TryDeleteBoxImageAsync(imagePath, publicId, ct);

        return Ok(new { message = $"Deleted '{box.BoxName}' and {medCount} medicine(s).", deletedMedicines = medCount });
    }
}
