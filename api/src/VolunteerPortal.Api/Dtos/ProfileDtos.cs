using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Api.Dtos;

public sealed record MyVolunteerStatisticsResponse(
    int TotalRegistered,
    int EventsAttended,
    int EventsMissed,
    int EventsCancelled,
    int EventsPending,
    double TotalHours,
    int ActivityStars,
    IReadOnlyList<MonthlyHoursPoint> HoursByMonth,
    IReadOnlyList<ScopeCountPoint> EventsByScope,
    IReadOnlyList<AttendedEventHistoryItem> AttendedHistory);

public sealed record MonthlyHoursPoint(string Month, double Hours);

public sealed record ScopeCountPoint(string Scope, string ScopeLabel, int Count);

public sealed record AttendedEventHistoryItem(
    Guid EventId,
    string Title,
    DateTime StartDateTime,
    string Location,
    EventScope Scope,
    string ScopeLabel,
    double Hours,
    string Rewards);
