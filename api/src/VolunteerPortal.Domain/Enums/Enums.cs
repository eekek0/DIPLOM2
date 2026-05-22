namespace VolunteerPortal.Domain.Enums;

public enum UserType { Student = 1, Employee = 2 }
public enum VolunteerActivityState { Active = 1, Inactive = 2 }
public enum EventStatus { Draft = 1, Published = 2, InProgress = 3, Closed = 4, Cancelled = 5 }
public enum EventScope { University = 1, InterUniversity = 2, City = 3, International = 4, Republican = 5 }
public enum EventDirection
{
    OrphanagePatronage = 1,
    ElderlyPatronage = 2,
    SocialPsychLegalSupport = 3,
    EnvironmentalProtection = 4,
    IntellectualDevelopment = 5,
    SportsTourism = 6,
    InformationSupport = 7,
    CreativeDevelopment = 8,
    LeisureActivities = 9,
    RestorationAssistance = 10,
    MilitaryGravesCare = 11,
    HeritageConservation = 12
}
public enum MediaType { Photo = 1, Video = 2 }
public enum DonationCampaignType { Money = 1, InKind = 2, Mixed = 3 }
public enum DonationCampaignStatus { Draft = 1, Active = 2, Closed = 3 }
public enum ReportType { EventReport = 1, PeriodReport = 2 }
public enum ReportFormat { Excel = 1, Pdf = 2 }
public enum NotificationType
{
    EventLateCancellation = 1,
    EventNewParticipant = 2,
    EventCancelled = 3,
    ReportGenerated = 4,
    General = 5,
    EventWithdrawalRequest = 6
}
