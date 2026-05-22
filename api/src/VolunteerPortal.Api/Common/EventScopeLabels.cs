using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Api.Common;

public static class EventScopeLabels
{
    public static string Format(EventScope scope) => scope switch
    {
        EventScope.University => "Вузовское",
        EventScope.InterUniversity => "Межвузовское",
        EventScope.City => "Городское",
        EventScope.International => "Международное",
        EventScope.Republican => "Республиканское",
        _ => scope.ToString()
    };
}
