using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Infrastructure.Data;

namespace VolunteerPortal.Api.Common;

public static class AlbumDetailsHelper
{
    public static async Task<IActionResult> GetAsync(AppDbContext db, Guid albumId)
    {
        var album = await db.EventAlbums.FirstOrDefaultAsync(x => x.Id == albumId);
        if (album is null) return new NotFoundResult();

        var eventItem = await db.Events.FirstOrDefaultAsync(x => x.Id == album.EventId);
        var media = await db.AlbumMedias
            .Where(x => x.AlbumId == albumId)
            .OrderByDescending(x => x.UploadedAt)
            .Select(x => new
            {
                x.Id,
                x.AlbumId,
                x.MediaType,
                x.ObjectKey,
                x.ThumbnailObjectKey,
                x.FileName,
                x.FileSize,
                x.MimeType,
                x.UploadedById,
                x.UploadedAt
            })
            .ToListAsync();

        return new OkObjectResult(new { album, eventItem, media });
    }
}
