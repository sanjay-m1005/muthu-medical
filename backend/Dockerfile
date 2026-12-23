# Production Dockerfile for MUTHU MEDICAL ASP.NET Core Web API (.NET 11)
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src
COPY MuthuMedical.Api.csproj ./
RUN dotnet restore
COPY . ./
RUN dotnet publish -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS final
WORKDIR /app
RUN mkdir -p /app/wwwroot/uploads/boxes
COPY --from=build /app/publish .
# Honors dynamic PORT env var injected by Render/Railway/Cloud Run; defaults to 8080
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080
CMD ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT:-8080} exec dotnet MuthuMedical.Api.dll"]
