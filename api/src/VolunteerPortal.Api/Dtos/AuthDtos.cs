using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Api.Dtos;

public sealed record StudentRegisterRequest(string Email, string Password, string StudentBookNumber, string Phone);
public sealed record EmployeeRegisterRequest(string Email, string Password, string FullName, string Position, string Department, string Phone);
public sealed record LoginRequest(string Email, string Password);
public sealed record AuthResponse(string AccessToken, string RefreshToken, DateTime ExpiresAt);
public sealed record RefreshRequest(string RefreshToken);
public sealed record ForgotPasswordRequest(string Email);
public sealed record ResetPasswordRequest(string Email, string Token, string NewPassword);
public sealed record UpdateProfileRequest(string? FullName, string? Phone, string? Telegram, string? About, string? Skills, string? AvatarObjectKey);
public sealed record UpdateActivityRequest(VolunteerActivityState State);
public sealed record UpdateRolesRequest(IReadOnlyCollection<string> Roles);
public sealed record UpdateBlockedRequest(bool IsBlocked);
