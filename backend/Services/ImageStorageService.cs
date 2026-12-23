using System.Net;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using CloudinaryDotNet;
using CloudinaryDotNet.Actions;

namespace MuthuMedical.Api.Services;

public record StoredImageResult(
    string Url,
    string? PublicId,
    string? Format,
    int? Width,
    int? Height,
    long? Bytes
);

public record StorageConnectionStatus(
    string Provider,
    bool Connected,
    string? CloudName,
    string? Folder,
    string Message
);

public record CloudUsageSummary(
    string Provider,
    bool Available,
    string? Plan,
    double StorageUsedMB,
    double BandwidthUsedMB,
    double CreditsUsed,
    double CreditsLimit,
    long StoredObjectsCount,
    string Message
);

/// <summary>
/// Multi-mode storage box photograph service:
///   - "Cloudinary" (recommended cloud mode): uploads images to Cloudinary via .NET User Secrets / env vars
///   - "Local" (fallback): saves files to wwwroot/uploads/boxes/
///   - "R2" (legacy Cloudflare R2, S3-compatible): kept for compatibility
/// Never hardcode API keys or secrets in appsettings.json or frontend code.
/// </summary>
public class ImageStorageService : IDisposable
{
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp", ".gif"
    };

    private static readonly HashSet<string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"
    };

    private const long MaxFileBytes = 10 * 1024 * 1024; // 10 MB hard backend limit
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<ImageStorageService> _logger;

    private readonly bool _useCloudinary;
    private readonly Cloudinary? _cloudinary;
    private readonly string _cloudName = string.Empty;
    private readonly string _cloudinaryFolder = "muthu-medical/boxes";

    private readonly bool _useR2;
    private readonly string _bucketName = string.Empty;
    private readonly string _publicBaseUrl = string.Empty;
    private readonly string _keyPrefix = "boxes";
    private readonly AmazonS3Client? _s3Client;

    public string ActiveProvider => _useCloudinary ? "Cloudinary" : (_useR2 ? "R2" : "Local");

    public ImageStorageService(
        IWebHostEnvironment env,
        IConfiguration config,
        ILogger<ImageStorageService> logger)
    {
        _env = env;
        _logger = logger;

        var provider = (config["ImageStorage:Provider"] ?? string.Empty).Trim();

        // Cloudinary settings (always loaded from User Secrets or Environment Variables)
        var cloudName = (config["Cloudinary:CloudName"] ?? string.Empty).Trim();
        var apiKey = (config["Cloudinary:ApiKey"] ?? string.Empty).Trim();
        var apiSecret = (config["Cloudinary:ApiSecret"] ?? string.Empty).Trim();
        var folder = (config["Cloudinary:Folder"] ?? "muthu-medical/boxes").Trim().Trim('/');
        if (!string.IsNullOrWhiteSpace(folder)) _cloudinaryFolder = folder;

        var hasAllCloudinaryKeys = !string.IsNullOrWhiteSpace(cloudName)
            && !string.IsNullOrWhiteSpace(apiKey)
            && !string.IsNullOrWhiteSpace(apiSecret);

        // R2 settings (kept intact for compatibility)
        var accountId = (config["R2:AccountId"] ?? string.Empty).Trim();
        var accessKeyId = (config["R2:AccessKeyId"] ?? string.Empty).Trim();
        var secretAccessKey = (config["R2:SecretAccessKey"] ?? string.Empty).Trim();
        var bucketName = (config["R2:BucketName"] ?? string.Empty).Trim();
        var publicBaseUrl = (config["R2:PublicBaseUrl"] ?? string.Empty).Trim().TrimEnd('/');
        var keyPrefix = (config["R2:KeyPrefix"] ?? "boxes").Trim().Trim('/');
        if (!string.IsNullOrWhiteSpace(keyPrefix)) _keyPrefix = keyPrefix;

        var hasAllR2Keys = !string.IsNullOrWhiteSpace(accountId)
            && !string.IsNullOrWhiteSpace(accessKeyId)
            && !string.IsNullOrWhiteSpace(secretAccessKey)
            && !string.IsNullOrWhiteSpace(bucketName)
            && !string.IsNullOrWhiteSpace(publicBaseUrl);

        if (provider.Equals("Cloudinary", StringComparison.OrdinalIgnoreCase))
        {
            if (!hasAllCloudinaryKeys)
            {
                throw new InvalidOperationException(
                    "ImageStorage:Provider is set to 'Cloudinary', but one or more Cloudinary settings are missing. " +
                    "Configure Cloudinary:CloudName, Cloudinary:ApiKey, and Cloudinary:ApiSecret via dotnet user-secrets or environment variables.");
            }
            _useCloudinary = true;
        }
        else if (provider.Equals("R2", StringComparison.OrdinalIgnoreCase))
        {
            if (!hasAllR2Keys)
            {
                throw new InvalidOperationException(
                    "ImageStorage:Provider is set to 'R2', but one or more R2 settings are missing " +
                    "(R2:AccountId, R2:AccessKeyId, R2:SecretAccessKey, R2:BucketName, R2:PublicBaseUrl).");
            }
            _useR2 = true;
        }
        else if (string.IsNullOrWhiteSpace(provider) && hasAllCloudinaryKeys)
        {
            _useCloudinary = true;
        }
        else if (string.IsNullOrWhiteSpace(provider) && hasAllR2Keys)
        {
            _useR2 = true;
        }

        if (_useCloudinary)
        {
            _cloudName = cloudName;
            var account = new Account(cloudName, apiKey, apiSecret);
            _cloudinary = new Cloudinary(account)
            {
                Api = { Secure = true }
            };
            _logger.LogInformation(
                "ImageStorageService initialized with Cloudinary cloud '{CloudName}' (folder '{Folder}').",
                _cloudName, _cloudinaryFolder);
        }
        else if (_useR2)
        {
            _bucketName = bucketName;
            _publicBaseUrl = publicBaseUrl;

            var s3Config = new AmazonS3Config
            {
                ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com",
                ForcePathStyle = true,
            };
            var creds = new BasicAWSCredentials(accessKeyId, secretAccessKey);
            _s3Client = new AmazonS3Client(creds, s3Config);

            _logger.LogInformation("ImageStorageService initialized with Cloudflare R2 bucket '{Bucket}'.", _bucketName);
        }
        else
        {
            _logger.LogInformation("ImageStorageService initialized with Local disk storage.");
        }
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

    /// <summary>
    /// Verifies live connectivity to Cloudinary (never exposes API keys or secrets).
    /// </summary>
    public async Task<StorageConnectionStatus> CheckConnectionAsync(CancellationToken ct = default)
    {
        if (!_useCloudinary || _cloudinary == null)
        {
            return new StorageConnectionStatus(
                ActiveProvider,
                true,
                null,
                ActiveProvider == "Local" ? "/uploads/boxes" : _keyPrefix,
                $"Using {ActiveProvider} storage mode.");
        }

        try
        {
            var ping = await _cloudinary.PingAsync(ct);
            if (ping.StatusCode == HttpStatusCode.OK && ping.Error == null)
            {
                return new StorageConnectionStatus(
                    "Cloudinary",
                    true,
                    _cloudName,
                    _cloudinaryFolder,
                    "Connected to Cloudinary successfully.");
            }

            var err = ping.Error?.Message ?? $"HTTP {(int)ping.StatusCode}";
            _logger.LogWarning("Cloudinary ping returned failure: {Error}", err);
            return new StorageConnectionStatus(
                "Cloudinary",
                false,
                _cloudName,
                _cloudinaryFolder,
                $"Cloudinary connection failed: {err}");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Cloudinary ping threw an exception.");
            return new StorageConnectionStatus(
                "Cloudinary",
                false,
                _cloudName,
                _cloudinaryFolder,
                "Could not reach Cloudinary. Please check credentials and internet connection.");
        }
    }

    /// <summary>
    /// Reads live Cloudinary storage & credit usage (never exposes API keys or secrets).
    /// </summary>
    public async Task<CloudUsageSummary> GetCloudUsageAsync(CancellationToken ct = default)
    {
        if (!_useCloudinary || _cloudinary == null)
        {
            return new CloudUsageSummary(
                ActiveProvider, false, null, 0, 0, 0, 0, 0,
                $"Cloud usage summary is only available in Cloudinary mode (current: {ActiveProvider}).");
        }

        try
        {
            var usage = await _cloudinary.GetUsageAsync(ct);
            if (usage.StatusCode != HttpStatusCode.OK || usage.Error != null)
            {
                var err = usage.Error?.Message ?? $"HTTP {(int)usage.StatusCode}";
                return new CloudUsageSummary(
                    "Cloudinary", false, null, 0, 0, 0, 0, 0,
                    $"Could not load Cloudinary usage: {err}");
            }

            var storageMb = Math.Round((usage.Storage?.Used ?? 0) / (1024d * 1024d), 2);
            var bandwidthMb = Math.Round((usage.Bandwidth?.Used ?? 0) / (1024d * 1024d), 2);
            var creditsUsed = Math.Round((double)(usage.Credits?.Used ?? 0), 2);
            var creditsLimit = (double)(usage.Credits?.Limit ?? 25);
            var objectsCount = usage.Objects?.Used ?? 0;

            return new CloudUsageSummary(
                Provider: "Cloudinary",
                Available: true,
                Plan: usage.Plan ?? "Free",
                StorageUsedMB: storageMb,
                BandwidthUsedMB: bandwidthMb,
                CreditsUsed: creditsUsed,
                CreditsLimit: creditsLimit,
                StoredObjectsCount: objectsCount,
                Message: "Live Cloudinary account usage loaded.");
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not fetch Cloudinary usage.");
            return new CloudUsageSummary(
                "Cloudinary", false, null, 0, 0, 0, 0, 0,
                "Could not fetch Cloudinary usage right now.");
        }
    }

    public async Task<string> SaveBoxImageAsync(IFormFile file, CancellationToken ct = default)
    {
        var result = await SaveBoxImageWithMetadataAsync(file, ct);
        return result.Url;
    }

    public async Task<StoredImageResult> SaveBoxImageWithMetadataAsync(IFormFile file, CancellationToken ct = default)
    {
        if (file == null || file.Length == 0)
            throw new InvalidOperationException("Please upload a valid storage box photograph.");

        if (file.Length > MaxFileBytes)
            throw new InvalidOperationException("Image file size must be 10 MB or smaller.");

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext))
            throw new InvalidOperationException("Allowed image formats: JPG, JPEG, PNG, WEBP, GIF.");

        if (!string.IsNullOrWhiteSpace(file.ContentType) && !AllowedContentTypes.Contains(file.ContentType))
            throw new InvalidOperationException("Invalid image MIME type. Allowed: JPEG, PNG, WEBP, GIF.");

        await ValidateImageMagicBytesAsync(file, ct);

        var normalizedExt = ext.ToLowerInvariant();
        var baseName = $"box_{Guid.NewGuid():N}";
        var safeFileName = $"{baseName}{normalizedExt}";

        if (_useCloudinary && _cloudinary != null)
        {
            await using var stream = file.OpenReadStream();
            var uploadParams = new ImageUploadParams
            {
                File = new FileDescription(safeFileName, stream),
                Folder = _cloudinaryFolder,
                PublicId = baseName,
                UseFilename = false,
                UniqueFilename = false,
                Overwrite = false,
                // Store the exact already-compressed image (10 KB–200 KB target) without inflating it via re-encoding
            };

            var uploadResult = await _cloudinary.UploadAsync(uploadParams, ct);
            if (uploadResult.Error != null || uploadResult.SecureUrl == null)
            {
                var errMsg = uploadResult.Error?.Message ?? "Unknown Cloudinary upload error.";
                _logger.LogError("Cloudinary upload failed: {Error}", errMsg);
                throw new InvalidOperationException($"Cloud image upload failed: {errMsg}");
            }

            return new StoredImageResult(
                Url: uploadResult.SecureUrl.ToString(),
                PublicId: uploadResult.PublicId,
                Format: uploadResult.Format,
                Width: uploadResult.Width > 0 ? uploadResult.Width : null,
                Height: uploadResult.Height > 0 ? uploadResult.Height : null,
                Bytes: uploadResult.Bytes > 0 ? uploadResult.Bytes : file.Length
            );
        }

        if (_useR2 && _s3Client != null)
        {
            var objectKey = $"{_keyPrefix}/{safeFileName}";
            var contentType = ResolveContentType(normalizedExt, file.ContentType);

            await using var stream = file.OpenReadStream();
            var putRequest = new PutObjectRequest
            {
                BucketName = _bucketName,
                Key = objectKey,
                InputStream = stream,
                ContentType = contentType,
                DisablePayloadSigning = true,
                DisableDefaultChecksumValidation = true,
            };

            await _s3Client.PutObjectAsync(putRequest, ct);
            return new StoredImageResult(
                Url: $"{_publicBaseUrl}/{objectKey}",
                PublicId: objectKey,
                Format: normalizedExt.TrimStart('.'),
                Width: null,
                Height: null,
                Bytes: file.Length
            );
        }

        var fullPath = Path.Combine(BoxesFolder, safeFileName);
        await using (var outStream = new FileStream(fullPath, FileMode.CreateNew))
        {
            await file.CopyToAsync(outStream, ct);
        }
        return new StoredImageResult(
            Url: $"/uploads/boxes/{safeFileName}",
            PublicId: null,
            Format: normalizedExt.TrimStart('.'),
            Width: null,
            Height: null,
            Bytes: file.Length
        );
    }

    public Task TryDeleteBoxImageAsync(string? imagePath, CancellationToken ct = default)
        => TryDeleteBoxImageAsync(imagePath, null, ct);

    public async Task TryDeleteBoxImageAsync(string? imagePath, string? publicId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(imagePath) && string.IsNullOrWhiteSpace(publicId)) return;

        // 1. Cloudinary asset cleanup (use explicit PublicId first, else safely verify URL belongs to our cloud)
        if (_useCloudinary && _cloudinary != null)
        {
            var idToDelete = !string.IsNullOrWhiteSpace(publicId)
                ? publicId
                : ExtractCloudinaryPublicId(imagePath);

            if (!string.IsNullOrWhiteSpace(idToDelete))
            {
                try
                {
                    var res = await _cloudinary.DestroyAsync(new DeletionParams(idToDelete)
                    {
                        ResourceType = ResourceType.Image,
                        Invalidate = true,
                    });
                    if (res.Error != null)
                    {
                        _logger.LogWarning("Cloudinary destroy returned error for '{PublicId}': {Error}",
                            idToDelete, res.Error.Message);
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Could not delete Cloudinary asset '{PublicId}'.", idToDelete);
                }
                return;
            }
        }

        if (string.IsNullOrWhiteSpace(imagePath)) return;

        // 2. Local uploaded file cleanup (never touch /sample-boxes/ or /categories/)
        if (imagePath.StartsWith("/uploads/boxes/", StringComparison.OrdinalIgnoreCase))
        {
            var fileName = Path.GetFileName(imagePath);
            if (string.IsNullOrWhiteSpace(fileName)) return;

            var fullPath = Path.Combine(BoxesFolder, fileName);
            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
            }
            return;
        }

        // 3. Cloudflare R2 object cleanup (ONLY delete objects belonging to our configured bucket URL + prefix)
        if (_useR2 && _s3Client != null &&
            imagePath.StartsWith($"{_publicBaseUrl}/{_keyPrefix}/", StringComparison.OrdinalIgnoreCase))
        {
            var objectKey = imagePath[(_publicBaseUrl.Length + 1)..];
            try
            {
                await _s3Client.DeleteObjectAsync(new DeleteObjectRequest
                {
                    BucketName = _bucketName,
                    Key = objectKey,
                }, ct);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not delete R2 object '{ObjectKey}'.", objectKey);
            }
        }
    }

    private string? ExtractCloudinaryPublicId(string? imageUrl)
    {
        if (string.IsNullOrWhiteSpace(imageUrl) || string.IsNullOrWhiteSpace(_cloudName))
            return null;

        var prefix = $"https://res.cloudinary.com/{_cloudName}/image/upload/";
        if (!imageUrl.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            return null;

        var rest = imageUrl[prefix.Length..];
        var parts = rest.Split('/', StringSplitOptions.RemoveEmptyEntries);
        var startIdx = 0;

        // Skip optional version segment (e.g. v1730000000)
        for (var i = 0; i < parts.Length; i++)
        {
            if (parts[i].Length > 1 && parts[i][0] == 'v' && parts[i][1..].All(char.IsDigit))
            {
                startIdx = i + 1;
                break;
            }
        }

        if (startIdx >= parts.Length) return null;
        var pathWithExt = string.Join('/', parts[startIdx..]);
        if (!pathWithExt.StartsWith($"{_cloudinaryFolder}/", StringComparison.OrdinalIgnoreCase))
            return null;

        var lastDot = pathWithExt.LastIndexOf('.');
        return lastDot > 0 ? pathWithExt[..lastDot] : pathWithExt;
    }

    private static async Task ValidateImageMagicBytesAsync(IFormFile file, CancellationToken ct)
    {
        var header = new byte[12];
        await using var stream = file.OpenReadStream();
        var read = await stream.ReadAsync(header.AsMemory(0, header.Length), ct);
        if (read < 4)
            throw new InvalidOperationException("Uploaded file is too small or corrupted.");

        var isJpeg = header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF;
        var isPng = read >= 8
            && header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47
            && header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A;
        var isGif = header[0] == 0x47 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x38;
        var isWebp = read >= 12
            && header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46
            && header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50;

        if (!isJpeg && !isPng && !isGif && !isWebp)
            throw new InvalidOperationException("The uploaded file is not a valid JPEG, PNG, WEBP, or GIF image.");
    }

    private static string ResolveContentType(string ext, string? fallback)
    {
        return ext switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".gif" => "image/gif",
            _ => string.IsNullOrWhiteSpace(fallback) ? "application/octet-stream" : fallback,
        };
    }

    public void Dispose()
    {
        _s3Client?.Dispose();
    }
}
