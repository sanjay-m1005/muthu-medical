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

    // GET /api/medicines/suggest?q=A&categoryId=&limit=20
    // Strict prefix recommendations: typing "A" returns ONLY medicines starting with "A";
    // typing "AM" returns ONLY medicines starting with "AM".
    // NEVER merges duplicate names across categories.
    [HttpGet("suggest")]
    public async Task<ActionResult<List<MedicineDto>>> Suggest(
        [FromQuery] string? q,
        [FromQuery] int? categoryId,
        [FromQuery] int limit = 20)
    {
        var term = (q ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(term)) return Ok(new List<MedicineDto>());

        var take = Math.Clamp(limit, 1, 50);
        var query = _db.Medicines
            .AsNoTracking()
            .Include(m => m.StorageBox)
            .Include(m => m.Category)
            .AsQueryable();

        if (categoryId.HasValue && categoryId.Value > 0)
        {
            query = query.Where(m => m.CategoryId == categoryId.Value);
        }

        // Strict prefix match (case-insensitive via SQL Server collation)
        query = query.Where(m => m.MedicineName.StartsWith(term));

        var matches = await query
            .OrderBy(m => m.MedicineName)
            .ThenBy(m => m.Category.CategoryName)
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

        return Ok(matches);
    }

    // GET /api/medicines/suggest-combinations?q=PARA&limit=20
    // Strict prefix match: returns ONLY distinct combinations STARTING with the typed letters.
    [HttpGet("suggest-combinations")]
    public async Task<ActionResult<List<string>>> SuggestCombinations(
        [FromQuery] string? q,
        [FromQuery] int limit = 20)
    {
        var term = (q ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(term)) return Ok(new List<string>());

        var take = Math.Clamp(limit, 1, 50);
        var values = await _db.Medicines
            .AsNoTracking()
            .Where(m => m.Combination != "" && m.Combination.StartsWith(term))
            .Select(m => m.Combination)
            .Distinct()
            .ToListAsync();

        var ranked = values
            .Select(v => v.Trim().ToUpperInvariant())
            .Where(v => v.StartsWith(term, StringComparison.OrdinalIgnoreCase))
            .Distinct()
            .OrderBy(v => v)
            .Take(take)
            .ToList();

        return Ok(ranked);
    }

    // GET /api/medicines/suggest-purposes?q=FEV&limit=20
    // Strict prefix match: returns ONLY distinct purposes STARTING with the typed letters.
    [HttpGet("suggest-purposes")]
    public async Task<ActionResult<List<string>>> SuggestPurposes(
        [FromQuery] string? q,
        [FromQuery] int limit = 20)
    {
        var term = (q ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(term)) return Ok(new List<string>());

        var take = Math.Clamp(limit, 1, 50);
        var values = await _db.Medicines
            .AsNoTracking()
            .Where(m => m.Purpose != "" && m.Purpose.StartsWith(term))
            .Select(m => m.Purpose)
            .Distinct()
            .ToListAsync();

        var ranked = values
            .Select(v => v.Trim().ToUpperInvariant())
            .Where(v => v.StartsWith(term, StringComparison.OrdinalIgnoreCase))
            .Distinct()
            .OrderBy(v => v)
            .Take(take)
            .ToList();

        return Ok(ranked);
    }

    // GET /api/medicines/suggest-brands?q=GL&limit=20
    // Strict prefix match: returns ONLY distinct brand names STARTING with the typed letters.
    [HttpGet("suggest-brands")]
    public async Task<ActionResult<List<string>>> SuggestBrands(
        [FromQuery] string? q,
        [FromQuery] int limit = 20)
    {
        var term = (q ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(term)) return Ok(new List<string>());

        var take = Math.Clamp(limit, 1, 50);
        var values = await _db.Medicines
            .AsNoTracking()
            .Where(m => m.BrandName != "" && m.BrandName.StartsWith(term))
            .Select(m => m.BrandName)
            .Distinct()
            .ToListAsync();

        var ranked = values
            .Select(v => v.Trim().ToUpperInvariant())
            .Where(v => v.StartsWith(term, StringComparison.OrdinalIgnoreCase))
            .Distinct()
            .OrderBy(v => v)
            .Take(take)
            .ToList();

        return Ok(ranked);
    }

    // GET /api/medicines/directory/products — All products A–Z (name + category only)
    [HttpGet("directory/products")]
    public async Task<ActionResult<List<ProductDirectoryItemDto>>> GetProductsDirectory()
    {
        var items = await _db.Medicines
            .AsNoTracking()
            .Include(m => m.Category)
            .OrderBy(m => m.MedicineName)
            .ThenBy(m => m.Category.CategoryName)
            .Select(m => new ProductDirectoryItemDto(
                m.MedicineId,
                m.MedicineName,
                m.Category.CategoryName
            ))
            .ToListAsync();

        return Ok(items);
    }

    // GET /api/medicines/directory/combinations — Distinct combinations A–Z (shown once each)
    [HttpGet("directory/combinations")]
    public async Task<ActionResult<List<string>>> GetCombinationsDirectory()
    {
        var values = await _db.Medicines
            .AsNoTracking()
            .Where(m => m.Combination != "")
            .Select(m => m.Combination)
            .ToListAsync();

        var list = values
            .Select(v => v.Trim().ToUpperInvariant())
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .Distinct()
            .OrderBy(v => v)
            .ToList();

        return Ok(list);
    }

    // GET /api/medicines/directory/brands — Distinct brands A–Z (shown once each)
    [HttpGet("directory/brands")]
    public async Task<ActionResult<List<string>>> GetBrandsDirectory()
    {
        var values = await _db.Medicines
            .AsNoTracking()
            .Where(m => m.BrandName != "")
            .Select(m => m.BrandName)
            .ToListAsync();

        var list = values
            .Select(v => v.Trim().ToUpperInvariant())
            .Where(v => !string.IsNullOrWhiteSpace(v))
            .Distinct()
            .OrderBy(v => v)
            .ToList();

        return Ok(list);
    }

    // GET /api/medicines/search?q=TELMA&name=&combination=&purpose=&categoryId=1&limit=150
    // Supports 3 independent search modes (name, combination, purpose) plus general q fallback.
    [HttpGet("search")]
    public async Task<ActionResult<List<MedicineDto>>> Search(
        [FromQuery] string? q,
        [FromQuery] string? name,
        [FromQuery] string? combination,
        [FromQuery] string? purpose,
        [FromQuery] int? categoryId,
        [FromQuery] int limit = 150)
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

        if (!string.IsNullOrWhiteSpace(name))
        {
            var term = name.Trim().ToUpperInvariant();
            query = query.Where(m => m.MedicineName.StartsWith(term));
        }
        else if (!string.IsNullOrWhiteSpace(combination))
        {
            var term = combination.Trim().ToUpperInvariant();
            query = query.Where(m => m.Combination.StartsWith(term));
        }
        else if (!string.IsNullOrWhiteSpace(purpose))
        {
            var term = purpose.Trim().ToUpperInvariant();
            query = query.Where(m => m.Purpose.StartsWith(term));
        }
        else if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.Trim().ToUpperInvariant();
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

    // GET /api/medicines/references?medicineId=5&limit=100
    // Finds alternative medicines sharing the same exact combination OR active ingredient words
    // (e.g. DOLO 650 "Paracetamol 650 mg" -> TAZLOC/CROCIN/FLUCOLD containing "Paracetamol").
    [HttpGet("references")]
    public async Task<ActionResult<ReferenceResponseDto>> GetReferences(
        [FromQuery] int medicineId,
        [FromQuery] int limit = 100)
    {
        var source = await _db.Medicines
            .AsNoTracking()
            .Include(m => m.StorageBox)
            .Include(m => m.Category)
            .FirstOrDefaultAsync(m => m.MedicineId == medicineId);

        if (source == null)
            return NotFound(new { message = "Medicine not found." });

        var sourceDto = new MedicineDto(
            source.MedicineId, source.MedicineName, source.BoxId, source.StorageBox.BoxName,
            source.StorageBox.BoxImagePath, source.CategoryId, source.Category.CategoryName,
            source.BrandName, source.Combination, source.Purpose, source.Quantity,
            source.CreatedDate, source.UpdatedDate);

        var rawCombo = (source.Combination ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(rawCombo))
        {
            return Ok(new ReferenceResponseDto(sourceDto, string.Empty, new List<string>(), new List<ReferenceMatchDto>()));
        }

        // Extract meaningful active ingredient keywords (ignore strengths/units like 500, MG, ML, IP)
        var ignoreTokens = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "MG", "ML", "MCG", "GM", "G", "KG", "IU", "USP", "IP", "BP", "W", "V", "HCL",
            "SODIUM", "POTASSIUM", "CALCIUM", "SULPHATE", "SULFATE", "HYDROCHLORIDE",
            "ACID", "TAB", "TABLET", "TABLETS", "CAP", "CAPSULE", "SYRUP", "DROPS",
            "CREAM", "OINTMENT", "GEL", "SOLUTION", "SUSPENSION", "ORAL", "AND", "WITH", "PLUS"
        };

        var ingredients = System.Text.RegularExpressions.Regex
            .Split(rawCombo, @"[\+\,\/\&\(\)\-\s]+")
            .Select(t => t.Trim())
            .Where(t => t.Length >= 3 && t.Any(char.IsLetter) && !ignoreTokens.Contains(t))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (ingredients.Count == 0)
        {
            ingredients = new List<string> { rawCombo };
        }

        var take = Math.Clamp(limit, 1, 200);

        // Fetch medicines with a combination and match in C# so multi-ingredient matching
        // is guaranteed translation-safe on every SQL Server / EF Core version.
        var allCandidates = await _db.Medicines
            .AsNoTracking()
            .Include(m => m.StorageBox)
            .Include(m => m.Category)
            .Where(m => m.MedicineId != source.MedicineId && m.Combination != "")
            .ToListAsync();

        var ranked = allCandidates
            .Select(m =>
            {
                var candCombo = (m.Combination ?? string.Empty).Trim().ToUpperInvariant();
                var isExact = string.Equals(candCombo, rawCombo, StringComparison.OrdinalIgnoreCase);
                var matchedCount = ingredients.Count(ing => candCombo.Contains(ing, StringComparison.OrdinalIgnoreCase));
                return new
                {
                    Dto = new MedicineDto(
                        m.MedicineId, m.MedicineName, m.BoxId, m.StorageBox.BoxName,
                        m.StorageBox.BoxImagePath, m.CategoryId, m.Category.CategoryName,
                        m.BrandName, m.Combination ?? string.Empty, m.Purpose, m.Quantity,
                        m.CreatedDate, m.UpdatedDate),
                    IsExact = isExact,
                    MatchedCount = matchedCount,
                };
            })
            .Where(x => x.IsExact || x.MatchedCount > 0)
            .OrderByDescending(x => x.IsExact)
            .ThenByDescending(x => x.MatchedCount)
            .ThenBy(x => x.Dto.MedicineName)
            .Take(take)
            .Select(x => new ReferenceMatchDto(x.Dto, x.IsExact ? "exact" : "ingredient"))
            .ToList();

        return Ok(new ReferenceResponseDto(sourceDto, rawCombo, ingredients, ranked));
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
            BrandName = (input.BrandName ?? string.Empty).Trim().ToUpperInvariant(),
            Combination = (input.Combination ?? string.Empty).Trim().ToUpperInvariant(),
            Purpose = (input.Purpose ?? string.Empty).Trim().ToUpperInvariant(),
            Quantity = (input.Quantity ?? string.Empty).Trim().ToUpperInvariant(),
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
        med.BrandName = (req.BrandName ?? string.Empty).Trim().ToUpperInvariant();
        med.Combination = (req.Combination ?? string.Empty).Trim().ToUpperInvariant();
        med.Purpose = (req.Purpose ?? string.Empty).Trim().ToUpperInvariant();
        med.Quantity = (req.Quantity ?? string.Empty).Trim().ToUpperInvariant();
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
