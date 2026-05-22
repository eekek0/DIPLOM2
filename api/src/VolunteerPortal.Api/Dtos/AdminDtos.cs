using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Api.Dtos;

public sealed record AdminUserListItemDto(
    Guid Id,
    string FullName,
    string? Email,
    bool IsBlocked,
    UserType UserType,
    IReadOnlyList<string> Roles,
    int ActivityStars);

public sealed record AdminAuditLogDto(
    Guid Id,
    Guid? UserId,
    string? ActorName,
    string Action,
    string EntityType,
    string EntityId,
    string Details,
    DateTime CreatedAt);
