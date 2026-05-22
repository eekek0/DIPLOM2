using VolunteerPortal.Domain.Entities;
using VolunteerPortal.Infrastructure.Auth;

namespace VolunteerPortal.Api.Common;

public static class ListQueryExtensions
{
    public static IQueryable<AppUser> ApplyVolunteerFilters(
        this IQueryable<AppUser> query,
        string? search,
        string? faculty)
    {
        query = query.Where(x => !x.IsBlocked);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.FullName.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(faculty))
        {
            query = query.Where(x => x.Faculty == faculty);
        }

        return query;
    }

    public static IQueryable<AppUser> ApplyVolunteerSort(this IQueryable<AppUser> query, string? sort)
    {
        return sort switch
        {
            "nameDesc" => query.OrderByDescending(x => x.FullName),
            "facultyAsc" => query.OrderBy(x => x.Faculty).ThenBy(x => x.FullName),
            "facultyDesc" => query.OrderByDescending(x => x.Faculty).ThenBy(x => x.FullName),
            _ => query.OrderBy(x => x.FullName)
        };
    }

    public static IQueryable<NewsItem> ApplyNewsSort(this IQueryable<NewsItem> query, string? sort)
    {
        return sort switch
        {
            "dateAsc" => query.OrderBy(x => x.PublishedAt),
            "titleAsc" => query.OrderBy(x => x.Title),
            "titleDesc" => query.OrderByDescending(x => x.Title),
            _ => query.OrderByDescending(x => x.PublishedAt)
        };
    }

    public static IQueryable<DonationCampaign> ApplyDonationSort(this IQueryable<DonationCampaign> query, string? sort)
    {
        return sort switch
        {
            "dateAsc" => query.OrderBy(x => x.CreatedAt),
            "titleAsc" => query.OrderBy(x => x.Title),
            "titleDesc" => query.OrderByDescending(x => x.Title),
            "startAsc" => query.OrderBy(x => x.StartDate),
            "startDesc" => query.OrderByDescending(x => x.StartDate),
            "endAsc" => query.OrderBy(x => x.EndDate),
            "endDesc" => query.OrderByDescending(x => x.EndDate),
            _ => query.OrderByDescending(x => x.CreatedAt)
        };
    }
}
