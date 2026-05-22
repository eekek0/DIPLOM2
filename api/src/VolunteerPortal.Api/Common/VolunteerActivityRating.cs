using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Infrastructure.Data;

namespace VolunteerPortal.Api.Common;

public sealed record VolunteerActivityAggregate(int EventsAttended, double TotalHours);

public static class VolunteerActivityRating
{
    /// <summary>
    /// 0 — нет посещённых мероприятий; 1–5 — по мероприятиям и часам (берётся максимум из двух шкал).
    /// </summary>
    public static int CalculateStars(int eventsAttended, double totalHours)
    {
        if (eventsAttended <= 0) return 0;

        var byEvents = eventsAttended switch
        {
            1 => 1,
            <= 3 => 2,
            <= 6 => 3,
            <= 10 => 4,
            _ => 5
        };

        var byHours = totalHours switch
        {
            < 10 => 1,
            < 30 => 2,
            < 60 => 3,
            < 100 => 4,
            _ => 5
        };

        return Math.Max(byEvents, byHours);
    }

    public static async Task<Dictionary<Guid, VolunteerActivityAggregate>> GetAggregatesAsync(
        AppDbContext db,
        IEnumerable<Guid> userIds,
        CancellationToken ct = default)
    {
        var idList = userIds.Distinct().ToList();
        var result = idList.ToDictionary(id => id, _ => new VolunteerActivityAggregate(0, 0));
        if (idList.Count == 0) return result;

        var rows = await db.EventParticipations.AsNoTracking()
            .Where(p => idList.Contains(p.UserId) && p.Attended == true && p.CancelledAt == null)
            .Join(
                db.Events.AsNoTracking().Where(e => !e.IsDeleted),
                p => p.EventId,
                e => e.Id,
                (p, e) => new { p.UserId, e.EstimatedDurationMinutes })
            .GroupBy(x => x.UserId)
            .Select(g => new
            {
                UserId = g.Key,
                Events = g.Count(),
                Minutes = g.Sum(x => x.EstimatedDurationMinutes)
            })
            .ToListAsync(ct);

        foreach (var row in rows)
        {
            result[row.UserId] = new VolunteerActivityAggregate(
                row.Events,
                Math.Round(row.Minutes / 60.0, 1));
        }

        return result;
    }

    public static int GetStars(Dictionary<Guid, VolunteerActivityAggregate> aggregates, Guid userId)
    {
        if (!aggregates.TryGetValue(userId, out var stats)) return 0;
        return CalculateStars(stats.EventsAttended, stats.TotalHours);
    }
}
