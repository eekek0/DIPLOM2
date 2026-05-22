namespace VolunteerPortal.Infrastructure.Storage;

public static class MediaUploadValidator
{
    private const long MaxPhotoBytes = 10 * 1024 * 1024;
    private const long MaxVideoBytes = 100 * 1024 * 1024;
    private const long MaxCoverBytes = 10 * 1024 * 1024;

    private static readonly HashSet<string> PhotoContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg", "image/png", "image/webp", "image/gif"
    };

    private static readonly HashSet<string> VideoContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "video/mp4", "video/quicktime", "video/webm"
    };

    private static readonly HashSet<string> CoverContentTypes = PhotoContentTypes;

    private static readonly HashSet<string> VideoExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".mp4", ".mov", ".webm"
    };

    public static bool IsVideo(string fileName, string contentType)
    {
        if (VideoContentTypes.Contains(contentType)) return true;
        var ext = Path.GetExtension(fileName);
        return !string.IsNullOrEmpty(ext) && VideoExtensions.Contains(ext);
    }

    public static string? ValidateAlbumFile(string fileName, string contentType, long length)
    {
        var isVideo = IsVideo(fileName, contentType);
        if (isVideo)
        {
            if (length > MaxVideoBytes) return $"Max video size is 100 MB: {fileName}";
            if (!VideoContentTypes.Contains(contentType) && !VideoExtensions.Contains(Path.GetExtension(fileName)))
                return $"Unsupported video format: {fileName}";
            return null;
        }

        if (length > MaxPhotoBytes) return $"Max photo size is 10 MB: {fileName}";
        if (!PhotoContentTypes.Contains(contentType))
            return $"Unsupported image format: {fileName}";
        return null;
    }

    public static string? ValidateCoverFile(string fileName, string contentType, long length)
    {
        if (length > MaxCoverBytes) return $"Max file size is 10 MB: {fileName}";
        if (!CoverContentTypes.Contains(contentType))
            return $"Only JPEG, PNG, WEBP or GIF images are allowed: {fileName}";
        return null;
    }
}
