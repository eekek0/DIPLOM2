using VolunteerPortal.Domain.Entities;
using VolunteerPortal.Infrastructure.Data;

namespace VolunteerPortal.Api.Services;

public class AuditService
{
    private readonly AppDbContext _db;

    public AuditService(AppDbContext db) => _db = db;

    public Task LogAsync(
        Guid? actorUserId,
        string action,
        string entityType,
        string entityId,
        string details,
        CancellationToken cancellationToken = default)
    {
        _db.AuditLogs.Add(new AuditLog
        {
            UserId = actorUserId,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Details = details
        });
        return Task.CompletedTask;
    }
}
