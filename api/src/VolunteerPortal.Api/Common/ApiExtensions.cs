using System.Security.Claims;
using VolunteerPortal.Domain.Common;

namespace VolunteerPortal.Api.Common;

public static class ApiExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal user)
    {
        var value = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return string.IsNullOrWhiteSpace(value) ? Guid.Empty : Guid.Parse(value);
    }

    public static PagedResult<T> ToPaged<T>(this IEnumerable<T> source, int page, int pageSize)
    {
        var list = source.ToList();
        var total = list.Count;
        var items = list.Skip((page - 1) * pageSize).Take(pageSize).ToList();
        var totalPages = (int)Math.Ceiling(total / (double)pageSize);
        return new PagedResult<T>(items, page, pageSize, total, totalPages);
    }
}
