using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Api.Common;
using VolunteerPortal.Infrastructure.Data;

namespace VolunteerPortal.Api.Controllers;

[ApiController]
[Route("api/v1/me/notifications")]
[Authorize]
public class NotificationsController : ControllerBase
{
    private readonly AppDbContext _db;

    public NotificationsController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        var userId = User.GetUserId();
        var query = _db.AppNotifications.AsNoTracking()
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAt);
        var rows = await query.ToListAsync();
        return Ok(rows.ToPaged(page, pageSize));
    }

    [HttpGet("unread-count")]
    public async Task<IActionResult> UnreadCount()
    {
        var userId = User.GetUserId();
        var count = await _db.AppNotifications.CountAsync(x => x.UserId == userId && !x.IsRead);
        return Ok(new { count });
    }

    [HttpPatch("{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id)
    {
        var userId = User.GetUserId();
        var item = await _db.AppNotifications.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId);
        if (item is null) return NotFound();
        item.IsRead = true;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllRead()
    {
        var userId = User.GetUserId();
        var items = await _db.AppNotifications.Where(x => x.UserId == userId && !x.IsRead).ToListAsync();
        foreach (var item in items) item.IsRead = true;
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
