using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MuthuMedical.Api.Data;
using MuthuMedical.Api.DTOs;
using MuthuMedical.Api.Services;

namespace MuthuMedical.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly PasswordService _passwords;
    private readonly TokenService _tokens;

    public AuthController(AppDbContext db, PasswordService passwords, TokenService tokens)
    {
        _db = db;
        _passwords = passwords;
        _tokens = tokens;
    }

    // POST /api/auth/login (Shop login — password only, no username)
    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] PasswordLoginRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Role == "Staff");
        if (user == null || !_passwords.VerifyPassword("Staff", user.PasswordHash, request.Password))
            return Unauthorized(new { message = "Incorrect password. Please try again." });

        var token = _tokens.CreateToken("Staff");
        return Ok(new AuthResponse(token, "Staff", "Login successful."));
    }

    // POST /api/auth/admin-unlock (Requires Staff session, verifies Admin password securely in backend)
    [Authorize(Roles = "Staff")]
    [HttpPost("admin-unlock")]
    public async Task<ActionResult<AuthResponse>> AdminUnlock([FromBody] PasswordLoginRequest request)
    {
        var admin = await _db.Users.FirstOrDefaultAsync(u => u.Role == "Admin");
        if (admin == null || !_passwords.VerifyPassword("Admin", admin.PasswordHash, request.Password))
            return Unauthorized(new { message = "Incorrect admin password." });

        var token = _tokens.CreateToken("Admin");
        return Ok(new AuthResponse(token, "Admin", "Admin menu unlocked."));
    }

    // POST /api/auth/change-login-password
    [Authorize(Roles = "Staff")]
    [HttpPost("change-login-password")]
    public async Task<IActionResult> ChangeLoginPassword([FromBody] ChangePasswordRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Role == "Staff");
        if (user == null || !_passwords.VerifyPassword("Staff", user.PasswordHash, request.CurrentPassword))
            return BadRequest(new { message = "Current password is incorrect." });

        if (string.IsNullOrWhiteSpace(request.NewPassword))
            return BadRequest(new { message = "New password cannot be empty." });

        user.PasswordHash = _passwords.HashPassword("Staff", request.NewPassword);
        user.UpdatedDate = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(new { message = "Login password updated successfully." });
    }

    // POST /api/auth/change-admin-password
    [Authorize(Roles = "Admin")]
    [HttpPost("change-admin-password")]
    public async Task<IActionResult> ChangeAdminPassword([FromBody] ChangePasswordRequest request)
    {
        var admin = await _db.Users.FirstOrDefaultAsync(u => u.Role == "Admin");
        if (admin == null || !_passwords.VerifyPassword("Admin", admin.PasswordHash, request.CurrentPassword))
            return BadRequest(new { message = "Current admin password is incorrect." });

        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 2)
            return BadRequest(new { message = "New admin password must be at least 2 characters." });

        admin.PasswordHash = _passwords.HashPassword("Admin", request.NewPassword);
        admin.UpdatedDate = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(new { message = "Admin password updated successfully." });
    }
}
