using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Domain.Entities;

public abstract class BaseEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public bool IsDeleted { get; set; }
}

public class UniversityStudent
{
    public string StudentBookNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Faculty { get; set; } = string.Empty;
    public string Group { get; set; } = string.Empty;
    public int Course { get; set; }
    public string Specialty { get; set; } = string.Empty;
    public DateTime? DateOfBirth { get; set; }
}

public class Event : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? CoverImageObjectKey { get; set; }
    public string Location { get; set; } = string.Empty;
    public DateTime StartDateTime { get; set; }
    public int EstimatedDurationMinutes { get; set; }
    public DateTime? ActualEndDateTime { get; set; }
    public EventStatus Status { get; set; } = EventStatus.Draft;
    public EventScope Scope { get; set; } = EventScope.University;
    public EventDirection Direction { get; set; } = EventDirection.EnvironmentalProtection;
    public Guid CreatedById { get; set; }
    public string Rewards { get; set; } = "[]";
    public ICollection<EventRequirement> Requirements { get; set; } = new List<EventRequirement>();
}

public class EventRequirement : BaseEntity
{
    public Guid EventId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int RequiredQuantity { get; set; }
    public int CurrentTaken { get; set; }
}

public class EventParticipation : BaseEntity
{
    public Guid EventId { get; set; }
    public Guid UserId { get; set; }
    public DateTime ParticipationDate { get; set; } = DateTime.UtcNow;
    public DateTime? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }
    public bool? Attended { get; set; }
    /// <summary>JSON array of selected EventRequirement ids at signup.</summary>
    public string SelectedRequirementIdsJson { get; set; } = "[]";
    public bool LeaderNotifiedAboutLateCancel { get; set; }
    public DateTime? WithdrawalRequestedAt { get; set; }
}

public class AppNotification : BaseEntity
{
    public Guid UserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public NotificationType Type { get; set; }
    public bool IsRead { get; set; }
    public Guid? RelatedEventId { get; set; }
    public string? LinkUrl { get; set; }
}

public class EventComment : BaseEntity
{
    public Guid EventId { get; set; }
    public Guid UserId { get; set; }
    public string Text { get; set; } = string.Empty;
}

public class EventAlbum : BaseEntity { public Guid EventId { get; set; } }

public class AlbumMedia : BaseEntity
{
    public Guid AlbumId { get; set; }
    public MediaType MediaType { get; set; }
    public string ObjectKey { get; set; } = string.Empty;
    public string? ThumbnailObjectKey { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public string MimeType { get; set; } = string.Empty;
    public Guid UploadedById { get; set; }
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
}

public class NewsItem : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string ShortDescription { get; set; } = string.Empty;
    public string? CoverImageObjectKey { get; set; }
    public string ExternalUrl { get; set; } = string.Empty;
    public Guid CreatedById { get; set; }
    public DateTime PublishedAt { get; set; } = DateTime.UtcNow;
    public bool IsPublished { get; set; } = true;
}

public class DonationCampaign : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? CoverImageObjectKey { get; set; }
    public DonationCampaignType CampaignType { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal? MoneyTargetAmount { get; set; }
    public decimal MoneyCollectedAmount { get; set; }
    public string? ExternalMoneyUrl { get; set; }
    public string? PaymentDetails { get; set; }
    public Guid CreatedById { get; set; }
    public DonationCampaignStatus Status { get; set; } = DonationCampaignStatus.Active;
}

public class DonationNeed : BaseEntity
{
    public Guid CampaignId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int RequiredQuantity { get; set; }
    public int CurrentQuantity { get; set; }
    public string? Comment { get; set; }
}

public class InKindPledge : BaseEntity
{
    public Guid DonationNeedId { get; set; }
    public Guid UserId { get; set; }
    public int Quantity { get; set; }
    public DateOnly DeliveryDate { get; set; }
    public string? Comment { get; set; }
}

public class Report : BaseEntity
{
    public ReportType ReportType { get; set; }
    public Guid? EventId { get; set; }
    public DateOnly? PeriodStart { get; set; }
    public DateOnly? PeriodEnd { get; set; }
    public string ObjectKey { get; set; } = string.Empty;
    public ReportFormat Format { get; set; }
    public Guid GeneratedById { get; set; }
    public DateTime GeneratedAt { get; set; } = DateTime.UtcNow;
}

public class AuditLog : BaseEntity
{
    public Guid? UserId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public string EntityId { get; set; } = string.Empty;
    public string Details { get; set; } = string.Empty;
}

public class AppSetting : BaseEntity
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
}
