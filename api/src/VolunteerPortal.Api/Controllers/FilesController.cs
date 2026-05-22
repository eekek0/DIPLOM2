using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using VolunteerPortal.Application.Abstractions;
using VolunteerPortal.Infrastructure.Storage;

namespace VolunteerPortal.Api.Controllers;

[ApiController]
[Route("api/v1/files")]
public class FilesController : ControllerBase
{
    private readonly IObjectStorage _storage;
    private readonly IWebHostEnvironment _environment;

    public FilesController(IObjectStorage storage, IWebHostEnvironment environment)
    {
        _storage = storage;
        _environment = environment;
    }

    [HttpGet("{**objectKey}")]
    [AllowAnonymous]
    public async Task<IActionResult> Get(string objectKey, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(objectKey)) return BadRequest();

        if (objectKey.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
            || objectKey.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            return Redirect(objectKey);
        }

        var normalized = objectKey.TrimStart('/');

        if (normalized.StartsWith("uploads/", StringComparison.OrdinalIgnoreCase))
        {
            var legacyPath = Path.Combine(_environment.ContentRootPath, "wwwroot", normalized.Replace('/', Path.DirectorySeparatorChar));
            if (System.IO.File.Exists(legacyPath))
            {
                return PhysicalFile(legacyPath, GetContentTypeFromPath(legacyPath));
            }
        }

        var stored = await _storage.GetAsync(normalized, cancellationToken);
        if (stored is null) return NotFound();

        return File(stored.Content, stored.ContentType, enableRangeProcessing: true);
    }

    [HttpPost("upload")]
    [Authorize]
    [RequestSizeLimit(10_485_760)]
    public async Task<IActionResult> Upload(IFormFile file, [FromQuery] string folder = "covers", CancellationToken cancellationToken = default)
    {
        if (file is null || file.Length == 0) return BadRequest("No file was provided");

        var validationError = MediaUploadValidator.ValidateCoverFile(file.FileName, file.ContentType, file.Length);
        if (validationError is not null) return BadRequest(validationError);

        var extension = Path.GetExtension(file.FileName);
        var safeExtension = string.IsNullOrWhiteSpace(extension) ? ".bin" : extension.ToLowerInvariant();
        var safeFolder = string.IsNullOrWhiteSpace(folder) ? "covers" : folder.Trim().Trim('/');
        var objectKey = $"{safeFolder}/{Guid.NewGuid():N}{safeExtension}";

        await using var stream = file.OpenReadStream();
        await _storage.PutAsync(stream, objectKey, file.ContentType, file.Length, cancellationToken);

        return Ok(new
        {
            objectKey,
            url = $"/api/v1/files/{objectKey}"
        });
    }

    private static string GetContentTypeFromPath(string path)
    {
        var ext = Path.GetExtension(path).ToLowerInvariant();
        return ext switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".gif" => "image/gif",
            ".mp4" => "video/mp4",
            ".mov" => "video/quicktime",
            ".webm" => "video/webm",
            ".pdf" => "application/pdf",
            ".xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            _ => "application/octet-stream"
        };
    }
}
