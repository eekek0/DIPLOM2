using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Domain.Entities;
using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Api.Common;

public static class EventQueryExtensions
{
    public static IQueryable<Event> ApplyEventFilters(
        this IQueryable<Event> query,
        string? search,
        EventStatus? status,
        DateTime? dateFrom,
        DateTime? dateTo,
        bool? hasRewards,
        EventScope? scope,
        EventDirection? direction,
        bool excludeDrafts)
    {
        if (excludeDrafts)
        {
            query = query.Where(x => x.Status != EventStatus.Draft);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x =>
                x.Title.ToLower().Contains(term) ||
                x.Description.ToLower().Contains(term) ||
                x.Location.ToLower().Contains(term));
        }

        if (status.HasValue)
        {
            query = query.Where(x => x.Status == status.Value);
        }

        if (dateFrom.HasValue)
        {
            var from = DateTime.SpecifyKind(dateFrom.Value, DateTimeKind.Utc);
            query = query.Where(x => x.StartDateTime >= from);
        }

        if (dateTo.HasValue)
        {
            var to = DateTime.SpecifyKind(dateTo.Value.Date.AddDays(1).AddTicks(-1), DateTimeKind.Utc);
            query = query.Where(x => x.StartDateTime <= to);
        }

        if (hasRewards == true)
        {
            query = query.Where(x => x.Rewards != "[]" && x.Rewards != "" && x.Rewards != "null");
        }
        else if (hasRewards == false)
        {
            query = query.Where(x => x.Rewards == "[]" || x.Rewards == "" || x.Rewards == "null");
        }

        if (scope.HasValue)
        {
            query = query.Where(x => x.Scope == scope.Value);
        }

        if (direction.HasValue)
        {
            query = query.Where(x => x.Direction == direction.Value);
        }

        return query;
    }

    public static IQueryable<Event> ApplyEventSort(this IQueryable<Event> query, string? sort)
    {
        return sort switch
        {
            "startAsc" => query.OrderBy(x => x.StartDateTime),
            "startDesc" => query.OrderByDescending(x => x.StartDateTime),
            "titleAsc" => query.OrderBy(x => x.Title),
            "titleDesc" => query.OrderByDescending(x => x.Title),
            "createdDesc" => query.OrderByDescending(x => x.CreatedAt),
            "createdAsc" => query.OrderBy(x => x.CreatedAt),
            "activeFirst" or _ => query
                .OrderBy(x => x.Status == EventStatus.Cancelled ? 4 :
                    x.Status == EventStatus.Closed ? 3 :
                    x.Status == EventStatus.Draft ? 2 : 1)
                .ThenBy(x => x.StartDateTime)
        };
    }
}
