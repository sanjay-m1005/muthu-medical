using Microsoft.AspNetCore.Identity;

namespace MuthuMedical.Api.Services;

public class PasswordService
{
    private readonly PasswordHasher<string> _hasher = new();

    public string HashPassword(string roleKey, string plainPassword)
    {
        return _hasher.HashPassword(roleKey, plainPassword);
    }

    public bool VerifyPassword(string roleKey, string hashedPassword, string providedPassword)
    {
        var result = _hasher.VerifyHashedPassword(roleKey, hashedPassword, providedPassword);
        return result == PasswordVerificationResult.Success
            || result == PasswordVerificationResult.SuccessRehashNeeded;
    }
}
