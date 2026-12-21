using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MuthuMedical.Api.Data;
using MuthuMedical.Api.DTOs;

namespace MuthuMedical.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Staff")]
public class AssistantController : ControllerBase
{
    private readonly AppDbContext _db;

    private static readonly string[] MedicalAdviceWords =
    [
        "diagnose", "dosage", "dose", "prescribe", "prescription",
        "symptom", "cure", "should i take", "can i take", "pregnant", "allergy"
    ];

    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "where", "is", "the", "box", "for", "of", "find", "search", "show", "me",
        "tell", "about", "what", "which", "in", "qty", "quantity", "brand", "combination",
        "composition", "purpose", "have", "do", "you", "stock", "medicine", "tablet",
        "tablets", "stored", "location", "available", "please"
    };

    private const string SafetyNote =
        "Note: I only look up shop inventory. I cannot diagnose diseases or prescribe medicines/dosages — please consult a doctor or pharmacist for medical symptoms.";

    public AssistantController(AppDbContext db)
    {
        _db = db;
    }

    // POST /api/assistant/query — Real SQL Server inventory lookup (zero hardcoded fake answers)
    [HttpPost("query")]
    public async Task<ActionResult<ChatResponse>> Query([FromBody] ChatRequest request)
    {
        var text = (request.Message ?? string.Empty).Trim();
        var lower = text.ToLowerInvariant();

        if (string.IsNullOrWhiteSpace(text))
        {
            return Ok(new ChatResponse(
                "Please type a medicine name, combination, brand, or storage box name.",
                new List<MedicineDto>()
            ));
        }

        if (lower.Contains("total") || lower.Contains("summary") || lower.Contains("how many boxes"))
        {
            var medCount = await _db.Medicines.CountAsync();
            var boxCount = await _db.StorageBoxes.CountAsync();
            var catCount = await _db.Categories.CountAsync();
            return Ok(new ChatResponse(
                $"Current MUTHU MEDICAL inventory has {medCount} medicine entries stored across {boxCount} storage boxes and {catCount} categories.",
                new List<MedicineDto>()
            ));
        }

        var wantsMedicalAdvice = MedicalAdviceWords.Any(lower.Contains);
        var tokens = Regex.Replace(lower, @"[^a-z0-9\s]", " ")
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(t => t.Length >= 2 && !StopWords.Contains(t))
            .Distinct()
            .ToList();

        if (tokens.Count == 0)
        {
            return Ok(new ChatResponse(wantsMedicalAdvice
                ? SafetyNote
                : "Try asking with a medicine name, brand, composition, or box name (e.g., \"Where is TELMA?\").",
                new List<MedicineDto>()));
        }

        var candidates = await _db.Medicines
            .AsNoTracking()
            .Include(m => m.StorageBox)
            .Include(m => m.Category)
            .Where(m => tokens.Any(t =>
                m.MedicineName.Contains(t) ||
                m.Combination.Contains(t) ||
                m.BrandName.Contains(t) ||
                m.Purpose.Contains(t) ||
                m.StorageBox.BoxName.Contains(t)))
            .OrderBy(m => m.MedicineName)
            .Take(25)
            .Select(m => new MedicineDto(
                m.MedicineId, m.MedicineName, m.BoxId, m.StorageBox.BoxName, m.StorageBox.BoxImagePath,
                m.CategoryId, m.Category.CategoryName, m.BrandName, m.Combination, m.Purpose,
                m.Quantity, m.CreatedDate, m.UpdatedDate
            ))
            .ToListAsync();

        // Prefer entries matching ALL tokens first
        var exact = candidates.Where(m =>
        {
            var hay = $"{m.MedicineName} {m.Combination} {m.BrandName} {m.BoxName} {m.Purpose} {m.CategoryName}".ToLowerInvariant();
            return tokens.All(hay.Contains);
        }).ToList();

        var matches = (exact.Count > 0 ? exact : candidates).Take(5).ToList();
        if (matches.Count == 0)
        {
            return Ok(new ChatResponse(
                wantsMedicalAdvice
                    ? SafetyNote
                    : $"I couldn't find any medicine or storage box matching \"{text}\" in SQL Server inventory.",
                new List<MedicineDto>()
            ));
        }

        var lines = matches.Select(m =>
            $"• {m.MedicineName} — Box: {m.BoxName} | Brand: {(string.IsNullOrEmpty(m.BrandName) ? "N/A" : m.BrandName)} | Composition: {(string.IsNullOrEmpty(m.Combination) ? "N/A" : m.Combination)} | Qty: {(string.IsNullOrEmpty(m.Quantity) ? "N/A" : m.Quantity)} | Purpose: {(string.IsNullOrEmpty(m.Purpose) ? "N/A" : m.Purpose)}");

        var reply = string.Join('\n', lines) + (wantsMedicalAdvice ? $"\n\n{SafetyNote}" : string.Empty);
        return Ok(new ChatResponse(reply, matches));
    }
}
