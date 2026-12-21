using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using MuthuMedical.Api.Data;
using MuthuMedical.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// 1. Controllers & OpenAPI
builder.Services.AddControllers();
builder.Services.AddOpenApi();

// 2. SQL Server (EF Core)
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is missing.");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(connectionString));

// 3. Application Services
builder.Services.AddSingleton<PasswordService>();
builder.Services.AddSingleton<TokenService>();
builder.Services.AddSingleton<ImageStorageService>();

// 4. JWT Authentication & Authorization (real backend protection for Staff & Admin endpoints)
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Jwt:Key is missing.");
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

// 5. CORS for React Frontend
var allowedOrigins = builder.Configuration.GetSection("AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173"];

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
app.UseStaticFiles(); // Serves uploaded storage box images from /uploads/boxes/...

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Health check endpoint (anonymous)
app.MapGet("/api/health", () => Results.Ok(new { status = "healthy", service = "MUTHU MEDICAL API" }));

// Apply migrations & seed initial hashed passwords, 17 categories, and sample boxes
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var passwords = scope.ServiceProvider.GetRequiredService<PasswordService>();
    await DbInitializer.SeedAsync(db, passwords);
}

app.Run();
