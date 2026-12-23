using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using MuthuMedical.Api.Data;
using MuthuMedical.Api.Services;

const string DevPlaceholderJwtPrefix = "DEV_ONLY_REPLACE_WITH_ENV_SECRET";

var builder = WebApplication.CreateBuilder(args);

// Support dynamic PORT injected by cloud hosts (Render, Railway, Cloud Run, Fly.io)
var portEnv = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(portEnv) && int.TryParse(portEnv, out var port))
{
    builder.WebHost.UseUrls($"http://+:{port}");
}

// 1. Controllers & OpenAPI
builder.Services.AddControllers();
builder.Services.AddOpenApi();

// 2. SQL Server (EF Core) with transient retry resilience for Azure SQL / cloud databases
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is missing.");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(connectionString, sql =>
    {
        sql.EnableRetryOnFailure(
            maxRetryCount: 5,
            maxRetryDelay: TimeSpan.FromSeconds(15),
            errorNumbersToAdd: null);
    }));

// 3. Application Services
builder.Services.AddSingleton<PasswordService>();
builder.Services.AddSingleton<TokenService>();
builder.Services.AddSingleton<ImageStorageService>();

// 4. JWT Authentication & Authorization (real backend protection for Staff & Admin endpoints)
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Jwt:Key is missing.");

if (builder.Environment.IsProduction() &&
    (jwtKey.Length < 32 || jwtKey.StartsWith(DevPlaceholderJwtPrefix, StringComparison.OrdinalIgnoreCase)))
{
    throw new InvalidOperationException(
        "Refusing to start in Production with a weak or placeholder Jwt:Key. " +
        "Set the Jwt__Key environment variable to a strong random secret (32+ characters).");
}

var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "MuthuMedicalApi";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "MuthuMedicalFrontend";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromMinutes(2),
        };
    });

builder.Services.AddAuthorization();

// 5. CORS for React Frontend (supports AllowedOrigins array OR comma-separated ALLOWED_ORIGINS env var)
var envOriginsRaw = Environment.GetEnvironmentVariable("ALLOWED_ORIGINS");
string[] allowedOrigins;
if (!string.IsNullOrWhiteSpace(envOriginsRaw))
{
    allowedOrigins = envOriginsRaw
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Select(o => o.TrimEnd('/'))
        .Distinct(StringComparer.OrdinalIgnoreCase)
        .ToArray();
}
else
{
    allowedOrigins = (builder.Configuration.GetSection("AllowedOrigins").Get<string[]>()
        ?? ["http://localhost:5173"])
        .Select(o => o.TrimEnd('/'))
        .ToArray();
}

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

// Eagerly validate ImageStorageService (fail fast at startup if R2 is selected with missing keys)
_ = app.Services.GetRequiredService<ImageStorageService>();

// Ensure wwwroot/uploads/boxes exists for local box photo storage
var webRoot = string.IsNullOrWhiteSpace(app.Environment.WebRootPath)
    ? Path.Combine(app.Environment.ContentRootPath, "wwwroot")
    : app.Environment.WebRootPath;
Directory.CreateDirectory(Path.Combine(webRoot, "uploads", "boxes"));

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("FrontendCors");
app.UseStaticFiles(); // Serves uploaded storage box images from /uploads/boxes/... when using Local mode

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Liveness health check (anonymous, fast — for host uptime probes)
app.MapGet("/api/health", (ImageStorageService images) => Results.Ok(new
{
    status = "healthy",
    service = "MUTHU MEDICAL API",
    storageProvider = images.ActiveProvider,
    environment = app.Environment.EnvironmentName,
}));

// Readiness check verifying live SQL Server connectivity
app.MapGet("/api/health/ready", async (AppDbContext db, ImageStorageService images, CancellationToken ct) =>
{
    var canConnect = await db.Database.CanConnectAsync(ct);
    if (!canConnect)
    {
        return Results.Json(new { status = "unhealthy", database = "unreachable" }, statusCode: 503);
    }

    var boxCount = await db.StorageBoxes.CountAsync(ct);
    var medCount = await db.Medicines.CountAsync(ct);
    var catCount = await db.Categories.CountAsync(ct);

    return Results.Ok(new
    {
        status = "ready",
        database = "connected",
        storageProvider = images.ActiveProvider,
        counts = new { boxes = boxCount, medicines = medCount, categories = catCount },
    });
});

// Apply migrations & seed initial hashed passwords, 17 categories, and sample boxes (idempotent)
var autoMigrate = builder.Configuration.GetValue("AutoMigrate", true);
if (autoMigrate)
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var passwords = scope.ServiceProvider.GetRequiredService<PasswordService>();
    await DbInitializer.SeedAsync(db, passwords);
}

app.Run();
