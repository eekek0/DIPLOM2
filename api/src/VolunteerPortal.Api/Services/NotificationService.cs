using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Domain.Entities;
using VolunteerPortal.Domain.Enums;
using VolunteerPortal.Infrastructure.Auth;
using VolunteerPortal.Infrastructure.Data;

namespace VolunteerPortal.Api.Services;

public class NotificationService
{
    private readonly AppDbContext _db;

    public NotificationService(AppDbContext db) => _db = db;

    public async Task<AppNotification?> CreateIfRecipientActiveAsync(
        Guid recipientUserId,
        string title,
        string message,
        NotificationType type,
        Guid? relatedEventId = null,
        string? linkUrl = null,
        CancellationToken ct = default)
    {
        var recipient = await _db.Users.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == recipientUserId && !x.IsBlocked, ct);
        if (recipient is null || recipient.VolunteerActivityState == VolunteerActivityState.Inactive)
            return null;

        var notification = new AppNotification
        {
            UserId = recipientUserId,
            Title = title,
            Message = message,
            Type = type,
            RelatedEventId = relatedEventId,
            LinkUrl = linkUrl
        };
        _db.AppNotifications.Add(notification);
        return notification;
    }
}
