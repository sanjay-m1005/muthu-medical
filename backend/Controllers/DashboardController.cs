using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MuthuMedical.Api.Data;
using MuthuMedical.Api.DTOs;

namespace MuthuMedical.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Staff")]
public class DashboardController : ControllerBase
{
    private readonly AppDbContext _db;

    public DashboardController(AppDbContext db)
    {
        _db = db;
    }

    // GET /api/dashboard — Returns counts & categories ONLY (never individual medicine names)
    [HttpGet]
    public async Task<ActionResult<DashboardDto>> GetDashboard()
    {
        var totalMedicines = await _db.Medicines.CountAsync();
        var totalBoxes = await _db.StorageBoxes.CountAsync();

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

        return Ok(new DashboardDto(totalMedicines, totalBoxes, categories.Count, categories));
    }
}
