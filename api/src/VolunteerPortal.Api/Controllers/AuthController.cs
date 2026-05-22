using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Api.Dtos;
using VolunteerPortal.Application.Abstractions;
using VolunteerPortal.Infrastructure.Auth;
using VolunteerPortal.Infrastructure.Data;

namespace VolunteerPortal.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController : ControllerBase
{
    private readonly UserManager<AppUser> _userManager;
    private readonly SignInManager<AppUser> _signInManager;
    private readonly AppDbContext _db;
    private readonly IJwtTokenService _jwt;

    public AuthController(UserManager<AppUser> userManager, SignInManager<AppUser> signInManager, AppDbContext db, IJwtTokenService jwt)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _db = db;
        _jwt = jwt;
    }

    [HttpPost("register/student")]
    [AllowAnonymous]
    public async Task<IActionResult> RegisterStudent([FromBody] StudentRegisterRequest request, CancellationToken ct)
    {
        if (!Regex.IsMatch(request.StudentBookNumber, @"^\d{5}$"))
            return BadRequest("Номер зачётной книжки должен состоять из 5 цифр");

        var university = await _db.UniversityStudents.FirstOrDefaultAsync(x => x.StudentBookNumber == request.StudentBookNumber, ct);
        if (university is null) return BadRequest("Студент с таким номером зачётной книжки не найден в базе вуза.");

        if (string.IsNullOrWhiteSpace(university.Email))
            return BadRequest("В базе вуза для этого студента не указан email. Обратитесь в деканат.");

        if (!string.Equals(university.Email.Trim(), request.Email.Trim(), StringComparison.OrdinalIgnoreCase))
            return BadRequest("Указанный email не совпадает с адресом, зарегистрированным в базе вуза для данного номера зачётки.");

        var user = new AppUser
        {
            UserName = request.Email,
            Email = request.Email,
            FullName = university.FullName,
            StudentBookNumber = university.StudentBookNumber,
            Faculty = university.Faculty,
            Group = university.Group,
            Course = university.Course,
            PhoneNumber = request.Phone,
            UserType = VolunteerPortal.Domain.Enums.UserType.Student,
            EmailConfirmed = true
        };

        var create = await _userManager.CreateAsync(user, request.Password);
        if (!create.Succeeded) return BadRequest(create.Errors);
        await _userManager.AddToRoleAsync(user, "Volunteer");
        return Ok(new { user.Id, user.UserType });
    }

    [HttpPost("register/employee")]
    [AllowAnonymous]
    public async Task<IActionResult> RegisterEmployee([FromBody] EmployeeRegisterRequest request)
    {
        var user = new AppUser
        {
            UserName = request.Email,
            Email = request.Email,
            FullName = request.FullName,
            Position = request.Position,
            Department = request.Department,
            PhoneNumber = request.Phone,
            UserType = VolunteerPortal.Domain.Enums.UserType.Employee,
            EmailConfirmed = true
        };

        var create = await _userManager.CreateAsync(user, request.Password);
        if (!create.Succeeded) return BadRequest(create.Errors);
        return Ok(new { user.Id, user.UserType });
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null) return Unauthorized();
        var signIn = await _signInManager.CheckPasswordSignInAsync(user, request.Password, false);
        if (!signIn.Succeeded) return Unauthorized();

        var roles = await _userManager.GetRolesAsync(user);
        var access = _jwt.CreateAccessToken(user.Id, user.Email!, roles);
        var refresh = _jwt.CreateRefreshToken();

        _db.RefreshTokens.Add(new RefreshToken { UserId = user.Id, Token = refresh, ExpiresAt = DateTime.UtcNow.AddDays(7) });
        user.LastLoginAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return Ok(new AuthResponse(access, refresh, DateTime.UtcNow.AddMinutes(30)));
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest request, CancellationToken ct)
    {
        var refresh = await _db.RefreshTokens.FirstOrDefaultAsync(x => x.Token == request.RefreshToken && !x.IsRevoked, ct);
        if (refresh is null || refresh.ExpiresAt <= DateTime.UtcNow) return Unauthorized();

        refresh.RevokedAt = DateTime.UtcNow;
        var user = await _userManager.FindByIdAsync(refresh.UserId.ToString());
        if (user is null) return Unauthorized();

        var roles = await _userManager.GetRolesAsync(user);
        var access = _jwt.CreateAccessToken(user.Id, user.Email!, roles);
        var next = _jwt.CreateRefreshToken();

        _db.RefreshTokens.Add(new RefreshToken { UserId = user.Id, Token = next, ExpiresAt = DateTime.UtcNow.AddDays(7) });
        await _db.SaveChangesAsync(ct);

        return Ok(new AuthResponse(access, next, DateTime.UtcNow.AddMinutes(30)));
    }

    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest request, CancellationToken ct)
    {
        var refresh = await _db.RefreshTokens.FirstOrDefaultAsync(x => x.Token == request.RefreshToken, ct);
        if (refresh is not null)
        {
            refresh.RevokedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
        }

        return NoContent();
    }

    [HttpPost("forgot-password")]
    [AllowAnonymous]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null) return NoContent();
        var token = await _userManager.GeneratePasswordResetTokenAsync(user);
        return Ok(new { token });
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null) return BadRequest();
        var result = await _userManager.ResetPasswordAsync(user, request.Token, request.NewPassword);
        return result.Succeeded ? NoContent() : BadRequest(result.Errors);
    }
}
