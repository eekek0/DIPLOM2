using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Api.Common;
using VolunteerPortal.Api.Dtos;
using VolunteerPortal.Api.Services;
using VolunteerPortal.Domain.Entities;
using VolunteerPortal.Domain.Enums;
using VolunteerPortal.Infrastructure.Auth;
using VolunteerPortal.Infrastructure.Data;

namespace VolunteerPortal.Api.Controllers;

[ApiController]
[Route("api/v1/me")]
[Authorize]
public class MeController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly UserManager<AppUser> _userManager;
    public MeController(AppDbContext db, UserManager<AppUser> userManager) { _db = db; _userManager = userManager; }

    [HttpGet] public async Task<IActionResult> GetMe() => Ok(await _db.Users.FirstOrDefaultAsync(x => x.Id == User.GetUserId()));
    [HttpGet("profile")] public async Task<IActionResult> GetProfile() => Ok(await _db.Users.FirstOrDefaultAsync(x => x.Id == User.GetUserId()));

    [HttpPatch("profile")]
    public async Task<IActionResult> Patch([FromBody] UpdateProfileRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(x => x.Id == User.GetUserId());
        if (user is null) return NotFound();
        user.FullName = request.FullName ?? user.FullName;
        user.PhoneNumber = request.Phone ?? user.PhoneNumber;
        user.Telegram = request.Telegram ?? user.Telegram;
        user.About = request.About ?? user.About;
        user.Skills = request.Skills ?? user.Skills;
        user.AvatarObjectKey = request.AvatarObjectKey ?? user.AvatarObjectKey;
        await _db.SaveChangesAsync();
        return Ok(user);
    }

    [HttpPatch("volunteer-activity")]
    public async Task<IActionResult> UpdateActivity([FromBody] UpdateActivityRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(x => x.Id == User.GetUserId());
        if (user is null) return NotFound();
        user.VolunteerActivityState = request.State;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("participations")]
    public async Task<IActionResult> Participations([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        var userId = User.GetUserId();
        var rows = await _db.EventParticipations.AsNoTracking()
            .Where(x => x.UserId == userId)
            .Join(
                _db.Events.AsNoTracking().Where(e => !e.IsDeleted),
                p => p.EventId,
                e => e.Id,
                (p, e) => new
                {
                    p.Id,
                    p.EventId,
                    p.ParticipationDate,
                    p.Attended,
                    p.CancelledAt,
                    e.Title,
                    e.StartDateTime,
                    e.Location,
                    e.Scope,
                    e.EstimatedDurationMinutes,
                    e.Rewards,
                    e.Status
                })
            .OrderByDescending(x => x.StartDateTime)
            .ToListAsync();
        return Ok(rows.ToPaged(page, pageSize));
    }

    [HttpGet("statistics")]
    public async Task<IActionResult> Statistics()
    {
        var userId = User.GetUserId();
        var rows = await _db.EventParticipations.AsNoTracking()
            .Where(x => x.UserId == userId)
            .Join(
                _db.Events.AsNoTracking().Where(e => !e.IsDeleted),
                p => p.EventId,
                e => e.Id,
                (p, e) => new { p, e })
            .ToListAsync();

        var attended = rows.Where(x => x.p.Attended == true && x.p.CancelledAt == null).ToList();
        var totalMinutes = attended.Sum(x => x.e.EstimatedDurationMinutes);
        var now = DateTime.UtcNow;
        var start = DateTime.SpecifyKind(new DateTime(now.Year, now.Month, 1), DateTimeKind.Utc).AddMonths(-11);
        var months = Enumerable.Range(0, 12).Select(i => start.AddMonths(i)).ToList();

        var hoursByMonth = months.Select(month =>
        {
            var minutes = attended
                .Where(x => x.p.ParticipationDate.Year == month.Year && x.p.ParticipationDate.Month == month.Month)
                .Sum(x => x.e.EstimatedDurationMinutes);
            return new MonthlyHoursPoint($"{month:MM.yyyy}", Math.Round(minutes / 60.0, 1));
        }).ToList();

        var eventsByScope = attended
            .GroupBy(x => x.e.Scope)
            .Select(g => new ScopeCountPoint(
                g.Key.ToString(),
                EventScopeLabels.Format(g.Key),
                g.Count()))
            .OrderByDescending(x => x.Count)
            .ToList();

        var history = attended
            .OrderByDescending(x => x.e.StartDateTime)
            .Select(x => new AttendedEventHistoryItem(
                x.e.Id,
                x.e.Title,
                x.e.StartDateTime,
                x.e.Location,
                x.e.Scope,
                EventScopeLabels.Format(x.e.Scope),
                Math.Round(x.e.EstimatedDurationMinutes / 60.0, 1),
                x.e.Rewards))
            .ToList();

        var eventsAttended = attended.Count;
        var totalHours = Math.Round(totalMinutes / 60.0, 1);
        var response = new MyVolunteerStatisticsResponse(
            TotalRegistered: rows.Count(x => x.p.CancelledAt == null),
            EventsAttended: eventsAttended,
            EventsMissed: rows.Count(x => x.p.Attended == false),
            EventsCancelled: rows.Count(x => x.p.CancelledAt != null),
            EventsPending: rows.Count(x => x.p.CancelledAt == null && x.p.Attended == null),
            TotalHours: totalHours,
            ActivityStars: VolunteerActivityRating.CalculateStars(eventsAttended, totalHours),
            HoursByMonth: hoursByMonth,
            EventsByScope: eventsByScope,
            AttendedHistory: history);

        return Ok(response);
    }
}

[ApiController]
[Route("api/v1/university")]
public class UniversityController : ControllerBase
{
    private readonly AppDbContext _db;
    public UniversityController(AppDbContext db) => _db = db;

    [HttpGet("student-record/{studentBookNumber}")]
    public async Task<IActionResult> Get(string studentBookNumber)
    {
        var student = await _db.UniversityStudents.FirstOrDefaultAsync(x => x.StudentBookNumber == studentBookNumber);
        return student is null ? NotFound() : Ok(student);
    }
}

[ApiController]
[Route("api/v1/public")]
public class PublicController : ControllerBase
{
    private readonly AppDbContext _db;
    public PublicController(AppDbContext db) => _db = db;

    [HttpGet("events")]
    public async Task<IActionResult> Events(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        [FromQuery] string? search = null,
        [FromQuery] EventStatus? status = null,
        [FromQuery] string? sort = "activeFirst",
        [FromQuery] DateTime? dateFrom = null,
        [FromQuery] DateTime? dateTo = null,
        [FromQuery] bool? hasRewards = null,
        [FromQuery] EventScope? scope = null,
        [FromQuery] EventDirection? direction = null)
    {
        var query = _db.Events.AsNoTracking().Where(x => !x.IsDeleted);
        query = query.ApplyEventFilters(search, status, dateFrom, dateTo, hasRewards, scope, direction, excludeDrafts: true);
        query = query.ApplyEventSort(sort);
        var rows = await query
            .Select(x => new
            {
                x.Id,
                x.Title,
                x.Description,
                x.CoverImageObjectKey,
                x.Location,
                x.StartDateTime,
                x.EstimatedDurationMinutes,
                x.Status,
                x.Scope,
                x.Direction,
                x.Rewards,
                LeaderName = _db.Users.Where(u => u.Id == x.CreatedById).Select(u => u.FullName).FirstOrDefault() ?? "Руководитель"
            })
            .ToListAsync();
        return Ok(rows.ToPaged(page, pageSize));
    }

    [HttpGet("events/{id:guid}")]
    public async Task<IActionResult> Event(Guid id)
    {
        var item = await _db.Events.AsNoTracking()
            .Include(x => x.Requirements)
            .FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
        if (item is null) return NotFound();
        var leaderName = await _db.Users.Where(u => u.Id == item.CreatedById).Select(u => u.FullName).FirstOrDefaultAsync();
        return Ok(new
        {
            item.Id,
            item.Title,
            item.Description,
            item.CoverImageObjectKey,
            item.Location,
            item.StartDateTime,
            item.EstimatedDurationMinutes,
            item.ActualEndDateTime,
            item.Status,
            item.Scope,
            item.Direction,
            item.Rewards,
            item.Requirements,
            LeaderName = leaderName ?? "Руководитель"
        });
    }

    [HttpGet("events/{id:guid}/participants")]
    public async Task<IActionResult> EventParticipants(Guid id)
    {
        var exists = await _db.Events.AnyAsync(x => x.Id == id && !x.IsDeleted);
        if (!exists) return NotFound();
        return Ok(await EventParticipationHelper.GetActiveParticipantsAsync(_db, id));
    }

    [HttpGet("albums")]
    public async Task<IActionResult> Albums(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        [FromQuery] string? search = null,
        [FromQuery] string? sort = "dateDesc",
        [FromQuery] DateTime? dateFrom = null,
        [FromQuery] DateTime? dateTo = null,
        [FromQuery] bool hideEmpty = false)
    {
        var query = _db.EventAlbums
            .Join(_db.Events, album => album.EventId, evt => evt.Id, (album, evt) => new { album, evt })
            .Where(x => !x.evt.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.evt.Title.ToLower().Contains(term));
        }
        if (dateFrom.HasValue)
        {
            var from = DateTime.SpecifyKind(dateFrom.Value, DateTimeKind.Utc);
            query = query.Where(x => x.evt.StartDateTime >= from);
        }
        if (dateTo.HasValue)
        {
            var to = DateTime.SpecifyKind(dateTo.Value.Date.AddDays(1).AddTicks(-1), DateTimeKind.Utc);
            query = query.Where(x => x.evt.StartDateTime <= to);
        }

        var projected = query.Select(x => new
        {
            x.album.Id,
            x.album.EventId,
            EventTitle = x.evt.Title,
            EventDate = x.evt.StartDateTime,
            CoverImageObjectKey = x.evt.CoverImageObjectKey,
            MediaCount = _db.AlbumMedias.Count(m => m.AlbumId == x.album.Id)
        });

        projected = sort switch
        {
            "dateAsc" => projected.OrderBy(x => x.EventDate),
            "titleAsc" => projected.OrderBy(x => x.EventTitle),
            "titleDesc" => projected.OrderByDescending(x => x.EventTitle),
            "mediaDesc" => projected.OrderByDescending(x => x.MediaCount),
            "mediaAsc" => projected.OrderBy(x => x.MediaCount),
            _ => projected.OrderByDescending(x => x.EventDate)
        };

        var data = await projected.ToListAsync();
        var rows = data.Select(x => new
        {
            x.Id,
            x.EventId,
            x.EventTitle,
            x.EventDate,
            x.CoverImageObjectKey,
            x.MediaCount,
            IsEmpty = x.MediaCount == 0
        }).ToList();

        if (hideEmpty) rows = rows.Where(x => !x.IsEmpty).ToList();
        return Ok(rows.ToPaged(page, pageSize));
    }
    [HttpGet("albums/{id:guid}")]
    public async Task<IActionResult> Album(Guid id) => await AlbumDetailsHelper.GetAsync(_db, id);
    [HttpGet("news")]
    public async Task<IActionResult> News(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        [FromQuery] string? search = null,
        [FromQuery] string? sort = "dateDesc",
        [FromQuery] DateTime? dateFrom = null,
        [FromQuery] DateTime? dateTo = null)
    {
        var query = _db.NewsItems.AsNoTracking().Where(x => x.IsPublished && !x.IsDeleted);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.Title.ToLower().Contains(term) || x.ShortDescription.ToLower().Contains(term));
        }
        if (dateFrom.HasValue) query = query.Where(x => x.PublishedAt >= dateFrom.Value);
        if (dateTo.HasValue) query = query.Where(x => x.PublishedAt <= dateTo.Value.Date.AddDays(1));
        query = query.ApplyNewsSort(sort);
        var rows = await query.ToListAsync();
        return Ok(rows.ToPaged(page, pageSize));
    }

    [HttpGet("donations/campaigns")]
    public async Task<IActionResult> Campaigns(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        [FromQuery] string? search = null,
        [FromQuery] string? sort = "dateDesc",
        [FromQuery] DonationCampaignStatus? status = null,
        [FromQuery] DonationCampaignType? type = null)
    {
        var query = _db.DonationCampaigns.AsNoTracking().Where(x => !x.IsDeleted);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.Title.ToLower().Contains(term) || x.Description.ToLower().Contains(term));
        }
        if (status.HasValue) query = query.Where(x => x.Status == status.Value);
        else query = query.Where(x => x.Status == DonationCampaignStatus.Active);
        if (type.HasValue) query = query.Where(x => x.CampaignType == type.Value);
        query = query.ApplyDonationSort(sort);
        var rows = await query.ToListAsync();
        return Ok(rows.ToPaged(page, pageSize));
    }

    [HttpGet("donations/campaigns/{id:guid}")]
    public async Task<IActionResult> Campaign(Guid id)
    {
        var campaign = await _db.DonationCampaigns.FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
        if (campaign is null) return NotFound();
        var needs = await _db.DonationNeeds.Where(x => x.CampaignId == id).ToListAsync();
        return Ok(new { campaign, needs });
    }

    [HttpGet("events/{id:guid}/comments")]
    public async Task<IActionResult> EventComments(Guid id)
        => Ok(await _db.EventComments.Where(x => x.EventId == id).OrderByDescending(x => x.CreatedAt).ToListAsync());

    [HttpGet("volunteers")]
    public async Task<IActionResult> Volunteers(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        [FromQuery] string? search = null,
        [FromQuery] string? faculty = null,
        [FromQuery] string? sort = "nameAsc")
    {
        var query = _db.Users.AsNoTracking().ApplyVolunteerFilters(search, faculty).ApplyVolunteerSort(sort);
        var rows = await query.Select(x => new { x.Id, x.FullName, x.Faculty, x.Department, x.VolunteerActivityState }).ToListAsync();
        var aggregates = await VolunteerActivityRating.GetAggregatesAsync(_db, rows.Select(x => x.Id));
        var enriched = rows.Select(x => new
        {
            x.Id,
            x.FullName,
            x.Faculty,
            x.Department,
            x.VolunteerActivityState,
            activityStars = VolunteerActivityRating.GetStars(aggregates, x.Id)
        }).ToList();
        return Ok(enriched.ToPaged(page, pageSize));
    }
}

[ApiController]
[Route("api/v1/events")]
public class EventsController : ControllerBase
{
    private readonly AppDbContext _db;
    public EventsController(AppDbContext db) => _db = db;

    [HttpGet]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        [FromQuery] string? search = null,
        [FromQuery] EventStatus? status = null,
        [FromQuery] string? sort = "createdDesc",
        [FromQuery] DateTime? dateFrom = null,
        [FromQuery] DateTime? dateTo = null,
        [FromQuery] bool? hasRewards = null,
        [FromQuery] EventScope? scope = null,
        [FromQuery] EventDirection? direction = null)
    {
        var query = _db.Events.AsNoTracking().Where(x => !x.IsDeleted);
        query = query.ApplyEventFilters(search, status, dateFrom, dateTo, hasRewards, scope, direction, excludeDrafts: false);
        query = query.ApplyEventSort(sort);
        var rows = await query
            .Select(x => new
            {
                x.Id,
                x.Title,
                x.Description,
                x.CoverImageObjectKey,
                x.Location,
                x.StartDateTime,
                x.EstimatedDurationMinutes,
                x.Status,
                x.Scope,
                x.Direction,
                x.Rewards,
                x.CreatedAt,
                LeaderName = _db.Users.Where(u => u.Id == x.CreatedById).Select(u => u.FullName).FirstOrDefault() ?? "Руководитель"
            })
            .ToListAsync();
        return Ok(rows.ToPaged(page, pageSize));
    }

    [HttpPost]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> Create([FromBody] UpsertEventRequest request)
    {
        var item = new Event
        {
            Id = Guid.NewGuid(),
            Title = request.Title,
            Description = request.Description,
            CoverImageObjectKey = request.CoverImageObjectKey,
            Location = request.Location,
            StartDateTime = DateTime.SpecifyKind(request.StartDateTime, DateTimeKind.Utc),
            EstimatedDurationMinutes = request.EstimatedDurationMinutes,
            Scope = request.Scope,
            Direction = request.Direction,
            Rewards = string.IsNullOrWhiteSpace(request.Rewards) ? "[]" : request.Rewards,
            Status = EventStatus.Draft,
            CreatedById = User.GetUserId()
        };
        if (request.Requirements?.Count > 0)
        {
            foreach (var req in request.Requirements)
            {
                item.Requirements.Add(new EventRequirement
                {
                    Id = Guid.NewGuid(),
                    Name = req.Name,
                    RequiredQuantity = req.RequiredQuantity
                });
            }
        }
        _db.Events.Add(item);
        _db.EventAlbums.Add(new EventAlbum { EventId = item.Id });
        await _db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> Get(Guid id)
    {
        var item = await _db.Events.Include(x => x.Requirements).FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpsertEventRequest request)
    {
        var item = await _db.Events.Include(x => x.Requirements).FirstOrDefaultAsync(x => x.Id == id);
        if (item is null) return NotFound();
        item.Title = request.Title;
        item.Description = request.Description;
        item.CoverImageObjectKey = request.CoverImageObjectKey;
        item.Location = request.Location;
        item.StartDateTime = DateTime.SpecifyKind(request.StartDateTime, DateTimeKind.Utc);
        item.EstimatedDurationMinutes = request.EstimatedDurationMinutes;
        item.Scope = request.Scope;
        item.Direction = request.Direction;
        item.Rewards = string.IsNullOrWhiteSpace(request.Rewards) ? "[]" : request.Rewards;

        if (request.Requirements is not null)
        {
            var existing = item.Requirements.ToList();
            var incomingIds = request.Requirements.Where(x => x.Id.HasValue).Select(x => x.Id!.Value).ToHashSet();
            foreach (var old in existing.Where(x => !incomingIds.Contains(x.Id)).ToList())
            {
                _db.EventRequirements.Remove(old);
            }
            foreach (var req in request.Requirements)
            {
                if (req.Id.HasValue)
                {
                    var current = existing.FirstOrDefault(x => x.Id == req.Id.Value);
                    if (current is null) continue;
                    current.Name = req.Name;
                    current.RequiredQuantity = req.RequiredQuantity;
                }
                else
                {
                    item.Requirements.Add(new EventRequirement
                    {
                        Id = Guid.NewGuid(),
                        Name = req.Name,
                        RequiredQuantity = req.RequiredQuantity
                    });
                }
            }
        }

        await _db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpPost("{id:guid}/publish")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> Publish(Guid id) => await SetStatus(id, EventStatus.Published);

    [HttpPost("{id:guid}/cancel")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> Cancel(Guid id) => await SetStatus(id, EventStatus.Cancelled);

    [HttpPost("{id:guid}/close")]
    [Authorize(Policy = "CanCloseEvents")]
    public async Task<IActionResult> Close(Guid id, [FromBody] Dictionary<Guid, bool> attendance)
    {
        var item = await _db.Events.FirstOrDefaultAsync(x => x.Id == id);
        if (item is null) return NotFound();
        item.Status = EventStatus.Closed;
        item.ActualEndDateTime = DateTime.UtcNow;
        var participants = await _db.EventParticipations.Where(x => x.EventId == id && x.CancelledAt == null).ToListAsync();
        foreach (var p in participants)
        {
            p.Attended = attendance.TryGetValue(p.UserId, out var attended) ? attended : true;
        }
        await _db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpGet("{id:guid}/participants")]
    [Authorize]
    public async Task<IActionResult> Participants(Guid id)
    {
        var exists = await _db.Events.AnyAsync(x => x.Id == id && !x.IsDeleted);
        if (!exists) return NotFound();
        return Ok(await EventParticipationHelper.GetActiveParticipantsAsync(_db, id));
    }

    [HttpGet("{id:guid}/requirements")]
    public async Task<IActionResult> Requirements(Guid id) => Ok(await _db.EventRequirements.Where(x => x.EventId == id).ToListAsync());

    private async Task<IActionResult> SetStatus(Guid id, EventStatus status)
    {
        var item = await _db.Events.FirstOrDefaultAsync(x => x.Id == id);
        if (item is null) return NotFound();
        item.Status = status;
        await _db.SaveChangesAsync();
        return Ok(item);
    }
}

[ApiController]
[Route("api/v1/events/{id:guid}")]
[Authorize]
public class ParticipationsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly NotificationService _notifications;

    public ParticipationsController(AppDbContext db, NotificationService notifications)
    {
        _db = db;
        _notifications = notifications;
    }

    [HttpGet("participation/me")]
    [Authorize(Roles = "Volunteer")]
    public async Task<IActionResult> MyParticipation(Guid id)
    {
        var eventItem = await _db.Events.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (eventItem is null) return NotFound();

        var userId = User.GetUserId();
        var activeParticipation = await _db.EventParticipations
            .FirstOrDefaultAsync(x => x.EventId == id && x.UserId == userId && x.CancelledAt == null);

        var isParticipating = activeParticipation is not null;
        var isLateCancellationWindow = EventParticipationHelper.IsLateCancellationWindow(eventItem.StartDateTime);
        var eventUnavailable = eventItem.Status is EventStatus.Closed or EventStatus.Cancelled;

        var canCancel = isParticipating
            && !eventUnavailable
            && eventItem.StartDateTime > DateTime.UtcNow
            && !isLateCancellationWindow;

        string? cancelBlockedReason = null;
        if (isParticipating && !canCancel)
        {
            cancelBlockedReason = eventUnavailable
                ? "Мероприятие завершено или отменено"
                : isLateCancellationWindow
                    ? "Менее 2 часов до начала — отправьте запрос руководителю на выписку"
                    : "Нельзя отменить участие после начала мероприятия";
        }

        var withdrawalRequested = activeParticipation?.WithdrawalRequestedAt != null;
        var canRequestWithdrawal = isParticipating
            && !eventUnavailable
            && eventItem.StartDateTime > DateTime.UtcNow
            && isLateCancellationWindow
            && !withdrawalRequested;

        return Ok(new
        {
            isParticipating,
            canCancel,
            isLateCancellationWindow,
            cancelBlockedReason,
            canRequestWithdrawal,
            withdrawalRequested
        });
    }

    [HttpPost("participation")]
    [Authorize(Roles = "Volunteer")]
    public async Task<IActionResult> Participate(Guid id, [FromBody] List<Guid> requirementIds)
    {
        var eventItem = await _db.Events.FirstOrDefaultAsync(x => x.Id == id);
        if (eventItem is null) return NotFound();
        if (eventItem.Status is EventStatus.Closed or EventStatus.Cancelled) return BadRequest("Мероприятие недоступно для записи");

        await using var tx = await _db.Database.BeginTransactionAsync();
        var reqs = await _db.EventRequirements.Where(x => x.EventId == id && requirementIds.Contains(x.Id)).ToListAsync();
        foreach (var req in reqs)
        {
            if (req.CurrentTaken >= req.RequiredQuantity)
            {
                await tx.RollbackAsync();
                return Conflict($"Requirement limit reached: {req.Name}");
            }

            req.CurrentTaken++;
        }

        var existingActive = await _db.EventParticipations.AnyAsync(x => x.EventId == id && x.UserId == User.GetUserId() && x.CancelledAt == null);
        if (existingActive)
        {
            await tx.RollbackAsync();
            return Conflict("You are already participating in this event");
        }

        var participation = new EventParticipation
        {
            EventId = id,
            UserId = User.GetUserId(),
            SelectedRequirementIdsJson = JsonSerializer.Serialize(requirementIds)
        };
        _db.EventParticipations.Add(participation);
        await _db.SaveChangesAsync();
        await tx.CommitAsync();

        var volunteerName = await _db.Users.Where(u => u.Id == participation.UserId).Select(u => u.FullName).FirstOrDefaultAsync()
            ?? "Волонтёр";
        if (eventItem.CreatedById != participation.UserId)
        {
            await _notifications.CreateIfRecipientActiveAsync(
                eventItem.CreatedById,
                "Новая запись на мероприятие",
                $"{volunteerName} записался на «{eventItem.Title}».",
                NotificationType.EventNewParticipant,
                eventItem.Id,
                $"/events/{eventItem.Id}");
            await _db.SaveChangesAsync();
        }

        return Ok(participation);
    }

    [HttpDelete("participation")]
    [Authorize(Roles = "Volunteer")]
    public async Task<IActionResult> Cancel(Guid id)
    {
        var participation = await _db.EventParticipations.FirstOrDefaultAsync(x => x.EventId == id && x.UserId == User.GetUserId() && x.CancelledAt == null);
        if (participation is null) return NotFound();
        var eventItem = await _db.Events.FirstAsync(x => x.Id == id);
        if (eventItem.Status is EventStatus.Closed or EventStatus.Cancelled)
            return BadRequest("Мероприятие завершено или отменено");
        if (eventItem.StartDateTime <= DateTime.UtcNow)
            return BadRequest("Нельзя отменить участие после начала мероприятия");
        if (EventParticipationHelper.IsLateCancellationWindow(eventItem.StartDateTime))
            return BadRequest("Менее 2 часов до начала — отправьте запрос руководителю на выписку");

        await ReleaseRequirementsAsync(participation);
        participation.CancelledAt = DateTime.UtcNow;
        participation.CancellationReason = "Cancelled by user";
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("participation/request-withdrawal")]
    [Authorize(Roles = "Volunteer")]
    public async Task<IActionResult> RequestWithdrawal(Guid id)
    {
        var eventItem = await _db.Events.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (eventItem is null) return NotFound();
        if (eventItem.Status is EventStatus.Closed or EventStatus.Cancelled)
            return BadRequest("Мероприятие завершено или отменено");
        if (eventItem.StartDateTime <= DateTime.UtcNow)
            return BadRequest("Нельзя запросить выписку после начала мероприятия");
        if (!EventParticipationHelper.IsLateCancellationWindow(eventItem.StartDateTime))
            return BadRequest("Запрос на выписку доступен менее чем за 2 часа до начала");

        var userId = User.GetUserId();
        var participation = await _db.EventParticipations
            .FirstOrDefaultAsync(x => x.EventId == id && x.UserId == userId && x.CancelledAt == null);
        if (participation is null) return BadRequest("Вы не записаны на это мероприятие");
        if (participation.WithdrawalRequestedAt.HasValue) return Conflict("Запрос на выписку уже отправлен");

        var volunteerName = await _db.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstOrDefaultAsync()
            ?? "Волонтёр";
        participation.WithdrawalRequestedAt = DateTime.UtcNow;

        await _notifications.CreateIfRecipientActiveAsync(
            eventItem.CreatedById,
            "Запрос на выписку",
            $"{volunteerName} просит снять его с мероприятия «{eventItem.Title}» (менее 2 часов до начала).",
            NotificationType.EventWithdrawalRequest,
            eventItem.Id,
            $"/events/{eventItem.Id}");

        await _db.SaveChangesAsync();
        return Ok(new { requested = true });
    }

    [HttpDelete("participants/{userId:guid}")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> CancelByLeader(Guid id, Guid userId)
    {
        var eventItem = await _db.Events.FirstOrDefaultAsync(x => x.Id == id);
        if (eventItem is null) return NotFound();
        if (eventItem.Status is EventStatus.Closed or EventStatus.Cancelled)
            return BadRequest("Нельзя изменять участников завершённого мероприятия");

        var participation = await _db.EventParticipations.FirstOrDefaultAsync(x => x.EventId == id && x.UserId == userId && x.CancelledAt == null);
        if (participation is null) return NotFound();

        await ReleaseRequirementsAsync(participation);
        participation.CancelledAt = DateTime.UtcNow;
        participation.CancellationReason = "Removed by manager";
        await _db.SaveChangesAsync();

        var volunteerName = await _db.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstOrDefaultAsync()
            ?? "Волонтёр";
        await _notifications.CreateIfRecipientActiveAsync(
            userId,
            "Снятие с мероприятия",
            $"Руководитель снял вас с мероприятия «{eventItem.Title}».",
            NotificationType.General,
            eventItem.Id,
            $"/events/{eventItem.Id}");
        await _db.SaveChangesAsync();

        return NoContent();
    }

    private async Task ReleaseRequirementsAsync(EventParticipation participation)
    {
        List<Guid> requirementIds;
        try
        {
            requirementIds = JsonSerializer.Deserialize<List<Guid>>(participation.SelectedRequirementIdsJson) ?? [];
        }
        catch
        {
            requirementIds = [];
        }

        if (requirementIds.Count == 0) return;

        var requirements = await _db.EventRequirements
            .Where(x => x.EventId == participation.EventId && requirementIds.Contains(x.Id))
            .ToListAsync();
        foreach (var req in requirements)
        {
            if (req.CurrentTaken > 0) req.CurrentTaken--;
        }
    }
}

[ApiController]
[Route("api/v1/events/{id:guid}/comments")]
public class CommentsController : ControllerBase
{
    private readonly AppDbContext _db;
    public CommentsController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> List(Guid id) => Ok(await _db.EventComments.Where(x => x.EventId == id).OrderByDescending(x => x.CreatedAt).ToListAsync());

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Add(Guid id, [FromBody] string text)
    {
        var comment = new EventComment { EventId = id, UserId = User.GetUserId(), Text = text };
        _db.EventComments.Add(comment);
        await _db.SaveChangesAsync();
        return Ok(comment);
    }

    [HttpDelete("{commentId:guid}")]
    [Authorize]
    public async Task<IActionResult> Delete(Guid id, Guid commentId)
    {
        var comment = await _db.EventComments.FirstOrDefaultAsync(x => x.Id == commentId && x.EventId == id);
        if (comment is null) return NotFound();
        if (comment.UserId != User.GetUserId() && !User.IsInRole("VolunteerLeader") && !User.IsInRole("Administrator")) return Forbid();
        _db.EventComments.Remove(comment);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
