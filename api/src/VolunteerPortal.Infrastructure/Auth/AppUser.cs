using Microsoft.AspNetCore.Identity;
using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Infrastructure.Auth;

public class AppUser : IdentityUser<Guid>
{
    public UserType UserType { get; set; }
    public string? StudentBookNumber { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? Faculty { get; set; }
    public string? Group { get; set; }
    public int? Course { get; set; }
    public string? Position { get; set; }
    public string? Department { get; set; }
    public string? AvatarObjectKey { get; set; }
    public string? Telegram { get; set; }
    public string? About { get; set; }
    public string? Skills { get; set; }
    public VolunteerActivityState VolunteerActivityState { get; set; } = VolunteerActivityState.Active;
    public bool IsBlocked { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastLoginAt { get; set; }
}
