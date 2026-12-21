namespace MuthuMedical.Api.Services;

public class ImageStorageService
{
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp", ".gif"
    };

    private const long MaxFileBytes = 10 * 1024 * 1024; // 10 MB per original box photo
    private readonly IWebHostEnvironment _env;

    public ImageStorageService(IWebHostEnvironment env)
    {
        _env = env;
    }

    private string BoxesFolder
    {
        get
        {
            var webRoot = string.IsNullOrWhiteSpace(_env.WebRootPath)
                ? Path.Combine(_env.ContentRootPath, "wwwroot")
                : _env.WebRootPath;
            var folder = Path.Combine(webRoot, "uploads", "boxes");
            Directory.CreateDirectory(folder);
            return folder;
        }
    }

    public async Task<string> SaveBoxImageAsync(IFormFile file)
    {
        if (file == null || file.Length == 0)
            throw new InvalidOperationException("Please upload a valid storage box photograph.");

        if (file.Length > MaxFileBytes)
            throw new InvalidOperationException("Image file size must be 10 MB or smaller.");

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext))
            throw new InvalidOperationException("Allowed image formats: JPG, JPEG, PNG, WEBP, GIF.");

        var safeFileName = $"box_{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        var fullPath = Path.Combine(BoxesFolder, safeFileName);

        await using var stream = new FileStream(fullPath, FileMode.CreateNew);
        await file.CopyToAsync(stream);

        return $"/uploads/boxes/{safeFileName}";
    }

    public void TryDeleteBoxImageIfLocal(string? imagePath)
    {
        if (string.IsNullOrWhiteSpace(imagePath)) return;
        // Never touch sample images, category images, or external Cloudflare R2 URLs
        if (!imagePath.StartsWith("/uploads/boxes/", StringComparison.OrdinalIgnoreCase)) return;

        var fileName = Path.GetFileName(imagePath);
        if (string.IsNullOrWhiteSpace(fileName)) return;

        var fullPath = Path.Combine(BoxesFolder, fileName);
        if (File.Exists(fullPath))
        {
            File.Delete(fullPath);
        }
    }
}
