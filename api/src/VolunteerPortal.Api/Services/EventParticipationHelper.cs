using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Api.Common;
using VolunteerPortal.Infrastructure.Data;

namespace VolunteerPortal.Api.Services;

public static class EventParticipationHelper
{
    public static bool IsLateCancellationWindow(DateTime eventStartUtc)
        => eventStartUtc <= DateTime.UtcNow.AddHours(2);

    public static bool WasLateCancellationAt(DateTime eventStartUtc, DateTime cancelledAtUtc)
        => eventStartUtc <= cancelledAtUtc.AddHours(2);

    public static List<Guid> ParseRequirementIds(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<List<Guid>>(json) ?? [];
        }
        catch
        {
            return [];
        }
    }

    public static async Task<List<object>> GetActiveParticipantsAsync(AppDbContext db, Guid eventId, CancellationToken ct = default)
    {
        var participations = await db.EventParticipations.AsNoTracking()
            .Where(x => x.EventId == eventId && x.CancelledAt == null)
            .OrderBy(x => x.ParticipationDate)
            .ToListAsync(ct);

        if (participations.Count == 0) return [];

        var requirementNames = await db.EventRequirements.AsNoTracking()
            .Where(x => x.EventId == eventId)
            .ToDictionaryAsync(x => x.Id, x => x.Name, ct);

        var userIds = participations.Select(x => x.UserId).Distinct().ToList();
        var userNames = await db.Users.AsNoTracking()
            .Where(x => userIds.Contains(x.Id))
            .ToDictionaryAsync(x => x.Id, x => x.FullName, ct);
        var aggregates = await VolunteerActivityRating.GetAggregatesAsync(db, userIds, ct);

        return participations.Select(p =>
        {
            var selectedRequirements = ParseRequirementIds(p.SelectedRequirementIdsJson)
                .Select(reqId => new
                {
                    id = reqId,
                    name = requirementNames.TryGetValue(reqId, out var name) ? name : "Требование"
                })
                .ToList();

            return (object)new
            {
                p.UserId,
                fullName = userNames.TryGetValue(p.UserId, out var fullName) ? fullName : "Участник",
                activityStars = VolunteerActivityRating.GetStars(aggregates, p.UserId),
                p.ParticipationDate,
                p.Attended,
                p.WithdrawalRequestedAt,
                selectedRequirements
            };
        }).ToList();
    }
}
