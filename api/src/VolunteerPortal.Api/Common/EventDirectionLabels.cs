using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Api.Common;

public static class EventDirectionLabels
{
    public static string Format(EventDirection direction) => direction switch
    {
        EventDirection.OrphanagePatronage => "Патронат детских домов",
        EventDirection.ElderlyPatronage => "Патронат пожилых",
        EventDirection.SocialPsychLegalSupport => "Соц. и юрид. поддержка",
        EventDirection.EnvironmentalProtection => "Экология",
        EventDirection.IntellectualDevelopment => "Интеллект. развитие",
        EventDirection.SportsTourism => "Спорт и туризм",
        EventDirection.InformationSupport => "Информобеспечение",
        EventDirection.CreativeDevelopment => "Творчество",
        EventDirection.LeisureActivities => "Досуг",
        EventDirection.RestorationAssistance => "Реставрация",
        EventDirection.MilitaryGravesCare => "Уход за захоронениями",
        EventDirection.HeritageConservation => "Культурное наследие",
        _ => direction.ToString()
    };
}
