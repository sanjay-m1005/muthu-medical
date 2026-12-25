using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MuthuMedical.Api.Data;
using MuthuMedical.Api.DTOs;
using MuthuMedical.Api.Models;
using MuthuMedical.Api.Services;

namespace MuthuMedical.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SettingsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ImageStorageService _images;

    public SettingsController(AppDbContext db, ImageStorageService images)
    {
        _db = db;
        _images = images;
    }

    private async Task<SiteSetting> GetOrCreateSettingsAsync(CancellationToken ct)
    {
        var setting = await _db.SiteSettings.OrderBy(s => s.SettingId).FirstOrDefaultAsync(ct);
        if (setting != null) return setting;

        setting = new SiteSetting
        {
            ShopName = "MUTHU MEDICAL",
            UpdatedDate = DateTime.UtcNow,
        };
        _db.SiteSettings.Add(setting);
        await _db.SaveChangesAsync(ct);
        return setting;
    }

    private static SiteSettingsDto ToDto(SiteSetting s) =>
        new(s.ShopName, s.LogoImagePath, s.LoginBackgroundPath, s.UpdatedDate);

    // GET /api/settings — Public (needed by Login Page BEFORE sign-in; zero secrets exposed)
    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<SiteSettingsDto>> GetSettings(CancellationToken ct)
    {
        var setting = await GetOrCreateSettingsAsync(ct);
        return Ok(ToDto(setting));
    }

    // PUT /api/settings/shop-name — Admin only
    [Authorize(Roles = "Admin")]
    [HttpPut("shop-name")]
    public async Task<ActionResult<SiteSettingsDto>> UpdateShopName(
        [FromBody] UpdateShopNameRequest req,
        CancellationToken ct)
    {
        var name = (req.ShopName ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { message = "Medical shop name cannot be empty." });

        var setting = await GetOrCreateSettingsAsync(ct);
        setting.ShopName = name;
        setting.UpdatedDate = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return Ok(ToDto(setting));
    }

    // PUT /api/settings/logo — Admin only (uploads to Cloudinary & safely cleans up old custom logo)
    [Authorize(Roles = "Admin")]
    [HttpPut("logo")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<ActionResult<SiteSettingsDto>> UpdateLogo(
        [FromForm] IFormFile image,
        CancellationToken ct)
    {
        StoredImageResult uploaded;
        try
        {
            uploaded = await _images.SaveBoxImageWithMetadataAsync(image, ct);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }

        var setting = await GetOrCreateSettingsAsync(ct);
        var oldUrl = setting.LogoImagePath;
        var oldPublicId = setting.LogoPublicId;

        setting.LogoImagePath = uploaded.Url;
        setting.LogoPublicId = uploaded.PublicId;
        setting.UpdatedDate = DateTime.UtcNow;

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch
        {
            await _images.TryDeleteBoxImageAsync(uploaded.Url, uploaded.PublicId, ct);
            throw;
        }

        if (!string.IsNullOrWhiteSpace(oldUrl) || !string.IsNullOrWhiteSpace(oldPublicId))
            await _images.TryDeleteBoxImageAsync(oldUrl, oldPublicId, ct);

        return Ok(ToDto(setting));
    }

    // DELETE /api/settings/logo — Reset Logo back to default bundled Murugan image
    [Authorize(Roles = "Admin")]
    [HttpDelete("logo")]
    public async Task<ActionResult<SiteSettingsDto>> ResetLogo(CancellationToken ct)
    {
        var setting = await GetOrCreateSettingsAsync(ct);
        var oldUrl = setting.LogoImagePath;
        var oldPublicId = setting.LogoPublicId;

        setting.LogoImagePath = null;
        setting.LogoPublicId = null;
        setting.UpdatedDate = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        if (!string.IsNullOrWhiteSpace(oldUrl) || !string.IsNullOrWhiteSpace(oldPublicId))
            await _images.TryDeleteBoxImageAsync(oldUrl, oldPublicId, ct);

        return Ok(ToDto(setting));
    }

    // PUT /api/settings/login-background — Admin only
    [Authorize(Roles = "Admin")]
    [HttpPut("login-background")]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<ActionResult<SiteSettingsDto>> UpdateLoginBackground(
        [FromForm] IFormFile image,
        CancellationToken ct)
    {
        StoredImageResult uploaded;
        try
        {
            uploaded = await _images.SaveBoxImageWithMetadataAsync(image, ct);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }

        var setting = await GetOrCreateSettingsAsync(ct);
        var oldUrl = setting.LoginBackgroundPath;
        var oldPublicId = setting.LoginBackgroundPublicId;

        setting.LoginBackgroundPath = uploaded.Url;
        setting.LoginBackgroundPublicId = uploaded.PublicId;
        setting.UpdatedDate = DateTime.UtcNow;

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch
        {
            await _images.TryDeleteBoxImageAsync(uploaded.Url, uploaded.PublicId, ct);
            throw;
        }

        if (!string.IsNullOrWhiteSpace(oldUrl) || !string.IsNullOrWhiteSpace(oldPublicId))
            await _images.TryDeleteBoxImageAsync(oldUrl, oldPublicId, ct);

        return Ok(ToDto(setting));
    }

    // DELETE /api/settings/login-background — Reset Login Background back to default Murugan image
    [Authorize(Roles = "Admin")]
    [HttpDelete("login-background")]
    public async Task<ActionResult<SiteSettingsDto>> ResetLoginBackground(CancellationToken ct)
    {
        var setting = await GetOrCreateSettingsAsync(ct);
        var oldUrl = setting.LoginBackgroundPath;
        var oldPublicId = setting.LoginBackgroundPublicId;

        setting.LoginBackgroundPath = null;
        setting.LoginBackgroundPublicId = null;
        setting.UpdatedDate = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        if (!string.IsNullOrWhiteSpace(oldUrl) || !string.IsNullOrWhiteSpace(oldPublicId))
            await _images.TryDeleteBoxImageAsync(oldUrl, oldPublicId, ct);

        return Ok(ToDto(setting));
    }
}
