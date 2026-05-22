using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Api.Dtos;

public class UpsertEventRequest
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? CoverImageObjectKey { get; set; }
    public string Location { get; set; } = string.Empty;
    public DateTime StartDateTime { get; set; }
    public int EstimatedDurationMinutes { get; set; }
    public EventScope Scope { get; set; } = EventScope.University;
    public EventDirection Direction { get; set; } = EventDirection.EnvironmentalProtection;
    public string Rewards { get; set; } = "[]";
    public List<UpsertEventRequirementRequest>? Requirements { get; set; }
}

public class UpsertEventRequirementRequest
{
    public Guid? Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int RequiredQuantity { get; set; }
}
