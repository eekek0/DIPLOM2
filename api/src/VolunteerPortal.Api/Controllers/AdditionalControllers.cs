using ClosedXML.Excel;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Api.Common;
using VolunteerPortal.Api.Dtos;
using VolunteerPortal.Api.Services;
using VolunteerPortal.Domain.Entities;
using VolunteerPortal.Domain.Enums;
using VolunteerPortal.Application.Abstractions;
using VolunteerPortal.Infrastructure.Auth;
using VolunteerPortal.Infrastructure.Data;
using VolunteerPortal.Infrastructure.Storage;

namespace VolunteerPortal.Api.Controllers;

[ApiController]
public class AlbumsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IObjectStorage _storage;

    public AlbumsController(AppDbContext db, IObjectStorage storage)
    {
        _db = db;
        _storage = storage;
    }

    [HttpGet("api/v1/events/{id:guid}/album")]
    public async Task<IActionResult> EventAlbum(Guid id) => Ok(await _db.EventAlbums.FirstOrDefaultAsync(x => x.EventId == id));

    [HttpGet("api/v1/albums")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] string? sort = "dateDesc")
    {
        var query = _db.EventAlbums
            .Join(_db.Events, album => album.EventId, evt => evt.Id, (album, evt) => new { album, evt })
            .Where(x => !x.evt.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.evt.Title.ToLower().Contains(term));
        }

        var projected = query.Select(x => new
        {
            x.album.Id,
            x.album.EventId,
            EventTitle = x.evt.Title,
            EventDate = x.evt.StartDateTime,
            EventStatus = x.evt.Status,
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
            x.EventStatus,
            x.CoverImageObjectKey,
            x.MediaCount,
            IsEmpty = x.MediaCount == 0
        });
        return Ok(rows.ToPaged(page, pageSize));
    }

    [HttpGet("api/v1/albums/{albumId:guid}")]
    public Task<IActionResult> GetAlbum(Guid albumId) => AlbumDetailsHelper.GetAsync(_db, albumId);

    [HttpPost("api/v1/albums/{albumId:guid}/media")]
    [Authorize]
    [RequestSizeLimit(120_000_000)]
    public async Task<IActionResult> Upload(Guid albumId, List<IFormFile> files)
    {
        if (files is null || files.Count == 0) return BadRequest("No files were provided");

        var albumExists = await _db.EventAlbums.AnyAsync(x => x.Id == albumId);
        if (!albumExists) return NotFound("Album not found");

        var uploaded = new List<AlbumMedia>();
        foreach (var file in files)
        {
            var validationError = MediaUploadValidator.ValidateAlbumFile(file.FileName, file.ContentType, file.Length);
            if (validationError is not null) return BadRequest(validationError);

            var isVideo = MediaUploadValidator.IsVideo(file.FileName, file.ContentType);
            var extension = Path.GetExtension(file.FileName);
            var safeExtension = string.IsNullOrWhiteSpace(extension) ? ".bin" : extension.ToLowerInvariant();
            var objectKey = $"albums/{albumId}/{Guid.NewGuid():N}{safeExtension}";

            await using (var stream = file.OpenReadStream())
            {
                await _storage.PutAsync(stream, objectKey, file.ContentType, file.Length, HttpContext.RequestAborted);
            }

            uploaded.Add(new AlbumMedia
            {
                AlbumId = albumId,
                FileName = file.FileName,
                FileSize = file.Length,
                MimeType = file.ContentType,
                MediaType = isVideo ? MediaType.Video : MediaType.Photo,
                ObjectKey = objectKey,
                ThumbnailObjectKey = null,
                UploadedById = User.GetUserId()
            });
        }

        _db.AlbumMedias.AddRange(uploaded);
        await _db.SaveChangesAsync();
        return Ok(uploaded);
    }

    [HttpPatch("api/v1/albums/{albumId:guid}")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> UpdateAlbum(Guid albumId, [FromBody] UpdateAlbumRequest request)
    {
        var album = await _db.EventAlbums.FirstOrDefaultAsync(x => x.Id == albumId);
        if (album is null) return NotFound();

        var evt = await _db.Events.FirstOrDefaultAsync(x => x.Id == album.EventId && !x.IsDeleted);
        if (evt is null) return NotFound();

        if (!string.IsNullOrWhiteSpace(request.EventTitle)) evt.Title = request.EventTitle.Trim();
        if (request.CoverImageObjectKey is not null) evt.CoverImageObjectKey = request.CoverImageObjectKey;

        await _db.SaveChangesAsync();
        var mediaCount = await _db.AlbumMedias.CountAsync(x => x.AlbumId == albumId);
        return Ok(new
        {
            album.Id,
            album.EventId,
            EventTitle = evt.Title,
            EventDate = evt.StartDateTime,
            CoverImageObjectKey = evt.CoverImageObjectKey,
            MediaCount = mediaCount,
            IsEmpty = mediaCount == 0
        });
    }

    [HttpDelete("api/v1/albums/{albumId:guid}/media/{mediaId:guid}")]
    [Authorize]
    public async Task<IActionResult> Delete(Guid albumId, Guid mediaId)
    {
        var media = await _db.AlbumMedias.FirstOrDefaultAsync(x => x.Id == mediaId && x.AlbumId == albumId);
        if (media is null) return NotFound();
        var userId = User.GetUserId();
        var isManager = User.IsInRole("VolunteerLeader") || User.IsInRole("Administrator");
        if (media.UploadedById != userId && !isManager) return Forbid();

        if (_storage.IsManagedKey(media.ObjectKey))
        {
            await _storage.DeleteAsync(media.ObjectKey, HttpContext.RequestAborted);
        }

        if (!string.IsNullOrWhiteSpace(media.ThumbnailObjectKey) && _storage.IsManagedKey(media.ThumbnailObjectKey))
        {
            await _storage.DeleteAsync(media.ThumbnailObjectKey, HttpContext.RequestAborted);
        }

        _db.AlbumMedias.Remove(media);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

[ApiController]
[Route("api/v1/news")]
public class NewsController : ControllerBase
{
    private readonly AppDbContext _db;
    public NewsController(AppDbContext db) => _db = db;

    [HttpGet]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] bool? published = null,
        [FromQuery] string? sort = "dateDesc")
    {
        var query = _db.NewsItems.Where(x => !x.IsDeleted);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.Title.ToLower().Contains(term) || x.ShortDescription.ToLower().Contains(term));
        }
        if (published.HasValue) query = query.Where(x => x.IsPublished == published.Value);
        query = query.ApplyNewsSort(sort);
        var rows = await query.ToListAsync();
        return Ok(rows.ToPaged(page, pageSize));
    }

    [HttpPost]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> Create([FromBody] UpsertNewsRequest request)
    {
        var item = new NewsItem
        {
            Id = Guid.NewGuid(),
            Title = request.Title,
            ShortDescription = request.ShortDescription,
            CoverImageObjectKey = request.CoverImageObjectKey,
            ExternalUrl = request.ExternalUrl,
            IsPublished = request.IsPublished,
            PublishedAt = DateTime.UtcNow,
            CreatedById = User.GetUserId()
        };
        _db.NewsItems.Add(item);
        await _db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> Get(Guid id)
    {
        var item = await _db.NewsItems.FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPatch("{id:guid}")]
    [Authorize(Policy = "CanManageEvents")]
    public Task<IActionResult> Patch(Guid id, [FromBody] UpsertNewsRequest request) => Update(id, request);

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpsertNewsRequest request)
    {
        var item = await _db.NewsItems.FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
        if (item is null) return NotFound();
        item.Title = request.Title;
        item.ShortDescription = request.ShortDescription;
        item.CoverImageObjectKey = request.CoverImageObjectKey;
        item.ExternalUrl = request.ExternalUrl;
        item.IsPublished = request.IsPublished;
        if (request.IsPublished && item.PublishedAt == default) item.PublishedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Policy = "CanManageEvents")]
    public async Task<IActionResult> Delete(Guid id)
    {
        var item = await _db.NewsItems.FirstOrDefaultAsync(x => x.Id == id);
        if (item is null) return NotFound();
        item.IsDeleted = true;
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

[ApiController]
[Route("api/v1/donations")]
public class DonationsController : ControllerBase
{
    private readonly AppDbContext _db;
    public DonationsController(AppDbContext db) => _db = db;

    [HttpGet("campaigns")]
    [Authorize(Policy = "CanManageDonations")]
    public async Task<IActionResult> Campaigns(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] DonationCampaignStatus? status = null,
        [FromQuery] DonationCampaignType? type = null,
        [FromQuery] string? sort = "dateDesc")
    {
        var query = _db.DonationCampaigns.Where(x => !x.IsDeleted);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.Title.ToLower().Contains(term) || x.Description.ToLower().Contains(term));
        }
        if (status.HasValue) query = query.Where(x => x.Status == status.Value);
        if (type.HasValue) query = query.Where(x => x.CampaignType == type.Value);
        query = query.ApplyDonationSort(sort);
        var rows = await query.ToListAsync();
        return Ok(rows.ToPaged(page, pageSize));
    }

    [HttpPost("campaigns")]
    [Authorize(Policy = "CanManageDonations")]
    public async Task<IActionResult> CreateCampaign([FromBody] UpsertDonationCampaignRequest request)
    {
        if (request.EndDate < request.StartDate)
        {
            return BadRequest(new { message = "Дата окончания не может быть раньше даты начала." });
        }

        var campaign = new DonationCampaign
        {
            Id = Guid.NewGuid(),
            Title = request.Title,
            Description = request.Description,
            CoverImageObjectKey = request.CoverImageObjectKey,
            CampaignType = request.CampaignType,
            Status = DonationCampaignStatus.Active,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            MoneyTargetAmount = request.MoneyTargetAmount,
            ExternalMoneyUrl = request.ExternalMoneyUrl,
            PaymentDetails = request.PaymentDetails,
            CreatedById = User.GetUserId()
        };
        _db.DonationCampaigns.Add(campaign);
        if (request.Needs?.Count > 0)
        {
            foreach (var need in request.Needs)
            {
                _db.DonationNeeds.Add(new DonationNeed
                {
                    Id = Guid.NewGuid(),
                    CampaignId = campaign.Id,
                    Name = need.Name,
                    RequiredQuantity = need.RequiredQuantity,
                    Comment = need.Comment
                });
            }
        }
        await _db.SaveChangesAsync();
        return Ok(campaign);
    }

    [HttpGet("campaigns/{id:guid}")]
    public async Task<IActionResult> Campaign(Guid id)
    {
        var campaign = await _db.DonationCampaigns.FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
        if (campaign is null) return NotFound();
        var needs = await _db.DonationNeeds.Where(x => x.CampaignId == id).ToListAsync();
        return Ok(new { campaign, needs });
    }

    [HttpPatch("campaigns/{id:guid}")]
    [Authorize(Policy = "CanManageDonations")]
    public Task<IActionResult> PatchCampaign(Guid id, [FromBody] UpsertDonationCampaignRequest request) => UpdateCampaign(id, request);

    [HttpPut("campaigns/{id:guid}")]
    [Authorize(Policy = "CanManageDonations")]
    public async Task<IActionResult> UpdateCampaign(Guid id, [FromBody] UpsertDonationCampaignRequest request)
    {
        var item = await _db.DonationCampaigns.FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);
        if (item is null) return NotFound();
        item.Title = request.Title;
        item.Description = request.Description;
        item.CoverImageObjectKey = request.CoverImageObjectKey;
        item.CampaignType = request.CampaignType;
        item.StartDate = request.StartDate;
        item.EndDate = request.EndDate;
        item.ExternalMoneyUrl = request.ExternalMoneyUrl;
        item.PaymentDetails = request.PaymentDetails;
        item.MoneyTargetAmount = request.MoneyTargetAmount;

        if (request.Needs is not null)
        {
            var existing = await _db.DonationNeeds.Where(x => x.CampaignId == id).ToListAsync();
            var incomingIds = request.Needs.Where(x => x.Id.HasValue).Select(x => x.Id!.Value).ToHashSet();
            foreach (var removed in existing.Where(x => !incomingIds.Contains(x.Id)))
            {
                _db.DonationNeeds.Remove(removed);
            }
            foreach (var needReq in request.Needs)
            {
                if (needReq.Id.HasValue)
                {
                    var need = existing.FirstOrDefault(x => x.Id == needReq.Id.Value);
                    if (need is null) continue;
                    need.Name = needReq.Name;
                    need.RequiredQuantity = needReq.RequiredQuantity;
                    need.Comment = needReq.Comment;
                }
                else
                {
                    _db.DonationNeeds.Add(new DonationNeed
                    {
                        Id = Guid.NewGuid(),
                        CampaignId = id,
                        Name = needReq.Name,
                        RequiredQuantity = needReq.RequiredQuantity,
                        Comment = needReq.Comment
                    });
                }
            }
        }

        await _db.SaveChangesAsync();
        var needs = await _db.DonationNeeds.Where(x => x.CampaignId == id).ToListAsync();
        return Ok(new { campaign = item, needs });
    }

    [HttpPost("campaigns/{id:guid}/close")]
    [Authorize(Policy = "CanManageDonations")]
    public async Task<IActionResult> CloseCampaign(Guid id)
    {
        var item = await _db.DonationCampaigns.FirstOrDefaultAsync(x => x.Id == id);
        if (item is null) return NotFound();
        item.Status = DonationCampaignStatus.Closed;
        await _db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpPost("campaigns/{id:guid}/needs")]
    [Authorize(Policy = "CanManageDonations")]
    public async Task<IActionResult> AddNeed(Guid id, [FromBody] DonationNeed need)
    {
        need.Id = Guid.NewGuid();
        need.CampaignId = id;
        _db.DonationNeeds.Add(need);
        await _db.SaveChangesAsync();
        return Ok(need);
    }

    [HttpPost("needs/{needId:guid}/pledge")]
    [Authorize(Roles = "Volunteer")]
    public async Task<IActionResult> Pledge(Guid needId, [FromBody] CreatePledgeRequest request)
    {
        if (request.Quantity < 1) return BadRequest("Укажите количество больше нуля");

        var need = await _db.DonationNeeds.FirstOrDefaultAsync(x => x.Id == needId);
        if (need is null) return NotFound();

        var campaign = await _db.DonationCampaigns.FirstOrDefaultAsync(x => x.Id == need.CampaignId && !x.IsDeleted);
        if (campaign is null) return NotFound();
        if (campaign.Status != DonationCampaignStatus.Active)
            return BadRequest("Кампания не принимает новые намерения");
        if (need.CurrentQuantity + request.Quantity > need.RequiredQuantity)
            return BadRequest("Превышен остаток по выбранной нужде");

        var pledge = new InKindPledge
        {
            Id = Guid.NewGuid(),
            DonationNeedId = needId,
            UserId = User.GetUserId(),
            Quantity = request.Quantity,
            DeliveryDate = request.DeliveryDate,
            Comment = request.Comment
        };
        _db.InKindPledges.Add(pledge);
        need.CurrentQuantity += request.Quantity;
        await _db.SaveChangesAsync();
        return Ok(pledge);
    }

    [HttpGet("campaigns/{id:guid}/pledges")]
    [Authorize(Policy = "CanManageDonations")]
    public async Task<IActionResult> Pledges(Guid id)
    {
        var needIds = await _db.DonationNeeds.Where(x => x.CampaignId == id).Select(x => x.Id).ToListAsync();
        var pledges = await _db.InKindPledges.Where(x => needIds.Contains(x.DonationNeedId)).ToListAsync();
        return Ok(pledges);
    }
}

[ApiController]
[Route("api/v1/reports")]
[Authorize(Policy = "CanViewAllReports")]
public class ReportsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly NotificationService _notifications;
    private readonly IObjectStorage _storage;

    public ReportsController(AppDbContext db, NotificationService notifications, IObjectStorage storage)
    {
        _db = db;
        _notifications = notifications;
        _storage = storage;
    }

    [HttpPost("event/{eventId:guid}")]
    public async Task<IActionResult> EventReport(Guid eventId, [FromQuery] ReportFormat format = ReportFormat.Excel)
    {
        var reportData = await EventReportBuilder.LoadAsync(_db, eventId);
        if (reportData is null) return NotFound();

        var safeTitle = string.Join('_', reportData.Event.Title.Split(Path.GetInvalidFileNameChars(), StringSplitOptions.RemoveEmptyEntries)).Trim();
        if (string.IsNullOrWhiteSpace(safeTitle)) safeTitle = "event";
        safeTitle = safeTitle.Length > 60 ? safeTitle[..60] : safeTitle;

        if (format == ReportFormat.Excel)
        {
            var bytes = EventReportBuilder.BuildExcel(reportData);
            var objectKey = $"reports/{Guid.NewGuid():N}.xlsx";
            await using (var stream = new MemoryStream(bytes))
            {
                await _storage.PutAsync(
                    stream,
                    objectKey,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    bytes.Length,
                    HttpContext.RequestAborted);
            }

            var report = new Report
            {
                ReportType = ReportType.EventReport,
                EventId = eventId,
                Format = format,
                GeneratedById = User.GetUserId(),
                ObjectKey = objectKey
            };
            _db.Reports.Add(report);
            await _db.SaveChangesAsync();
            await NotifySupervisorsAboutReportAsync(
                "Сформирован отчёт по мероприятию",
                $"Доступен отчёт по мероприятию «{reportData.Event.Title}».",
                eventId);
            return File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"{safeTitle}-report.xlsx");
        }

        var pdf = EventReportBuilder.BuildPdf(reportData);
        var pdfObjectKey = $"reports/{Guid.NewGuid():N}.pdf";
        await using (var pdfStream = new MemoryStream(pdf))
        {
            await _storage.PutAsync(
                pdfStream,
                pdfObjectKey,
                "application/pdf",
                pdf.Length,
                HttpContext.RequestAborted);
        }

        var reportPdf = new Report
        {
            ReportType = ReportType.EventReport,
            EventId = eventId,
            Format = format,
            GeneratedById = User.GetUserId(),
            ObjectKey = pdfObjectKey
        };
        _db.Reports.Add(reportPdf);
        await _db.SaveChangesAsync();
        await NotifySupervisorsAboutReportAsync(
            "Сформирован отчёт по мероприятию",
            $"Доступен отчёт по мероприятию «{reportData.Event.Title}».",
            eventId);
        return File(pdf, "application/pdf", $"{safeTitle}-report.pdf");
    }

    private async Task NotifySupervisorsAboutReportAsync(string title, string message, Guid? eventId)
    {
        var supervisorIds = await (
            from userRole in _db.UserRoles
            join role in _db.Roles on userRole.RoleId equals role.Id
            where role.Name == "AcademicSupervisor"
            select userRole.UserId).ToListAsync();

        var link = eventId.HasValue ? $"/events/{eventId.Value}" : "/reports";
        foreach (var supervisorId in supervisorIds)
        {
            await _notifications.CreateIfRecipientActiveAsync(
                supervisorId,
                title,
                message,
                NotificationType.ReportGenerated,
                eventId,
                link);
        }

        if (supervisorIds.Count > 0) await _db.SaveChangesAsync();
    }

    [HttpPost("period")]
    public async Task<IActionResult> PeriodReport([FromQuery] DateOnly start, [FromQuery] DateOnly end)
    {
        if (end < start) return BadRequest("End date must be after start date");

        var startDt = start.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var endDt = end.ToDateTime(new TimeOnly(23, 59, 59), DateTimeKind.Utc);

        var eventsInPeriod = await _db.Events.CountAsync(x => !x.IsDeleted && x.StartDateTime >= startDt && x.StartDateTime <= endDt);
        var closedInPeriod = await _db.Events.CountAsync(x => !x.IsDeleted && x.Status == EventStatus.Closed && x.StartDateTime >= startDt && x.StartDateTime <= endDt);
        var participations = await _db.EventParticipations.CountAsync(x => x.ParticipationDate >= startDt && x.ParticipationDate <= endDt);
        var attended = await _db.EventParticipations.CountAsync(x => x.Attended == true && x.ParticipationDate >= startDt && x.ParticipationDate <= endDt);
        var activeCampaigns = await _db.DonationCampaigns.CountAsync(x => !x.IsDeleted && x.StartDate <= end && x.EndDate >= start);

        using var wb = new XLWorkbook();
        var ws = wb.Worksheets.Add("Сводка");
        ws.Cell(1, 1).Value = "Показатель";
        ws.Cell(1, 2).Value = "Значение";
        ws.Cell(2, 1).Value = "Период";
        ws.Cell(2, 2).Value = $"{start:dd.MM.yyyy} — {end:dd.MM.yyyy}";
        ws.Cell(3, 1).Value = "Мероприятий в периоде";
        ws.Cell(3, 2).Value = eventsInPeriod;
        ws.Cell(4, 1).Value = "Закрытых мероприятий";
        ws.Cell(4, 2).Value = closedInPeriod;
        ws.Cell(5, 1).Value = "Записей на участие";
        ws.Cell(5, 2).Value = participations;
        ws.Cell(6, 1).Value = "Подтверждённых посещений";
        ws.Cell(6, 2).Value = attended;
        ws.Cell(7, 1).Value = "Активных кампаний пожертвований";
        ws.Cell(7, 2).Value = activeCampaigns;
        ws.Columns().AdjustToContents();

        using var ms = new MemoryStream();
        wb.SaveAs(ms);
        var bytes = ms.ToArray();
        var periodObjectKey = $"reports/period-{Guid.NewGuid():N}.xlsx";
        ms.Position = 0;
        await _storage.PutAsync(
            ms,
            periodObjectKey,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            bytes.Length,
            HttpContext.RequestAborted);

        var report = new Report
        {
            ReportType = ReportType.PeriodReport,
            PeriodStart = start,
            PeriodEnd = end,
            Format = ReportFormat.Excel,
            GeneratedById = User.GetUserId(),
            ObjectKey = periodObjectKey
        };
        _db.Reports.Add(report);
        await _db.SaveChangesAsync();
        return File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"period-{start:yyyyMMdd}-{end:yyyyMMdd}.xlsx");
    }

    [HttpGet("events")]
    public async Task<IActionResult> EventsForReports()
    {
        var rows = await _db.Events.AsNoTracking()
            .Where(x => !x.IsDeleted)
            .OrderByDescending(x => x.StartDateTime)
            .Select(x => new { x.Id, x.Title, x.StartDateTime, x.Status })
            .Take(500)
            .ToListAsync();
        return Ok(rows);
    }

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        => Ok((await _db.Reports.OrderByDescending(x => x.GeneratedAt).ToListAsync()).ToPaged(page, pageSize));

    [HttpGet("{id:guid}/download")]
    public async Task<IActionResult> Download(Guid id)
    {
        var report = await _db.Reports.FirstOrDefaultAsync(x => x.Id == id);
        if (report is null) return NotFound();

        if (_storage.IsManagedKey(report.ObjectKey))
        {
            var stored = await _storage.GetAsync(report.ObjectKey, HttpContext.RequestAborted);
            if (stored is not null)
            {
                var fileName = Path.GetFileName(report.ObjectKey);
                return File(stored.Content, stored.ContentType, fileName);
            }
        }

        if (report.ReportType == ReportType.EventReport && report.EventId.HasValue)
        {
            var reportData = await EventReportBuilder.LoadAsync(_db, report.EventId.Value);
            if (reportData is null) return NotFound();

            if (report.Format == ReportFormat.Pdf)
            {
                var pdf = EventReportBuilder.BuildPdf(reportData);
                return File(pdf, "application/pdf", $"report-{report.EventId}.pdf");
            }

            var excel = EventReportBuilder.BuildExcel(reportData);
            return File(excel, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"report-{report.EventId}.xlsx");
        }

        return NotFound("Report file is not available in storage");
    }
}

[ApiController]
[Route("api/v1/volunteers")]
public class VolunteersController : ControllerBase
{
    private readonly AppDbContext _db;
    public VolunteersController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] string? faculty = null,
        [FromQuery] string? sort = "nameAsc")
    {
        var query = _db.Users.AsNoTracking().ApplyVolunteerFilters(search, faculty).ApplyVolunteerSort(sort);
        var isLeader = User.Identity?.IsAuthenticated == true
            && (User.IsInRole("VolunteerLeader") || User.IsInRole("Administrator"));

        if (isLeader)
        {
            var leaderData = await query.Select(x => new
            {
                x.Id,
                x.FullName,
                x.Faculty,
                x.Group,
                x.Position,
                x.Department,
                x.VolunteerActivityState,
                x.Telegram,
                x.PhoneNumber,
                x.Email
            }).ToListAsync();
            var leaderAggregates = await VolunteerActivityRating.GetAggregatesAsync(_db, leaderData.Select(x => x.Id));
            var leaderEnriched = leaderData.Select(x => new
            {
                x.Id,
                x.FullName,
                x.Faculty,
                x.Group,
                x.Position,
                x.Department,
                x.VolunteerActivityState,
                x.Telegram,
                x.PhoneNumber,
                x.Email,
                activityStars = VolunteerActivityRating.GetStars(leaderAggregates, x.Id)
            }).ToList();
            return Ok(leaderEnriched.ToPaged(page, pageSize));
        }

        var data = await query.Select(x => new
        {
            x.Id,
            x.FullName,
            x.Faculty,
            x.Group,
            x.Department,
            x.VolunteerActivityState
        }).ToListAsync();

        var aggregates = await VolunteerActivityRating.GetAggregatesAsync(_db, data.Select(x => x.Id));
        var enriched = data.Select(x => new
        {
            x.Id,
            x.FullName,
            x.Faculty,
            x.Group,
            x.Department,
            x.VolunteerActivityState,
            activityStars = VolunteerActivityRating.GetStars(aggregates, x.Id)
        }).ToList();

        return Ok(enriched.ToPaged(page, pageSize));
    }

    [HttpGet("{id:guid}")]
    [Authorize]
    public async Task<IActionResult> Details(Guid id)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id && !x.IsBlocked);
        if (user is null) return NotFound();

        var isLeader = User.IsInRole("VolunteerLeader") || User.IsInRole("Administrator");
        if (isLeader)
        {
            return Ok(new
            {
                user.Id,
                user.FullName,
                user.Faculty,
                user.Group,
                user.Course,
                user.Position,
                user.Department,
                user.VolunteerActivityState,
                user.Telegram,
                user.PhoneNumber,
                user.Email,
                user.About,
                user.Skills
            });
        }

        return Ok(new
        {
            user.Id,
            user.FullName,
            user.Faculty,
            user.Group,
            user.Department,
            user.VolunteerActivityState
        });
    }
}

[ApiController]
[Route("api/v1/statistics")]
[Authorize(Policy = "CanViewAnalytics")]
public class StatisticsController : ControllerBase
{
    private readonly AppDbContext _db;
    public StatisticsController(AppDbContext db) => _db = db;

    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard() => Ok(new
    {
        users = await _db.Users.CountAsync(),
        events = await _db.Events.CountAsync(),
        closedEvents = await _db.Events.CountAsync(x => x.Status == EventStatus.Closed),
        activeCampaigns = await _db.DonationCampaigns.CountAsync(x => x.Status == DonationCampaignStatus.Active)
    });

    [HttpGet("activity")]
    public async Task<IActionResult> Activity()
    {
        var now = DateTime.UtcNow;
        var start = DateTime.SpecifyKind(new DateTime(now.Year, now.Month, 1), DateTimeKind.Utc).AddMonths(-11);
        var months = Enumerable.Range(0, 12).Select(i => start.AddMonths(i)).ToList();

        var participationTimeline = await _db.EventParticipations.AsNoTracking()
            .Where(x => x.CreatedAt >= start)
            .Select(x => new { x.CreatedAt.Year, x.CreatedAt.Month, x.UserId })
            .ToListAsync();

        return Ok(months.Select(month => new
        {
            Month = $"{month:MM.yyyy}",
            Registrations = participationTimeline.Count(x => x.Year == month.Year && x.Month == month.Month),
            Volunteers = participationTimeline
                .Where(x => x.Year == month.Year && x.Month == month.Month)
                .Select(x => x.UserId)
                .Distinct()
                .Count()
        }));
    }

    [HttpGet("volunteer-hours")]
    public async Task<IActionResult> VolunteerHours()
    {
        var rows = await _db.EventParticipations.AsNoTracking()
            .Where(x => x.Attended == true && x.CancelledAt == null)
            .Join(
                _db.Events.AsNoTracking(),
                p => p.EventId,
                e => e.Id,
                (p, e) => new { p.ParticipationDate, e.EstimatedDurationMinutes })
            .ToListAsync();

        var totalMinutes = rows.Sum(x => x.EstimatedDurationMinutes);
        var byMonth = rows
            .GroupBy(x => new { x.ParticipationDate.Year, x.ParticipationDate.Month })
            .OrderBy(x => x.Key.Year).ThenBy(x => x.Key.Month)
            .Take(12)
            .Select(x => new
            {
                Month = $"{x.Key.Month:00}.{x.Key.Year}",
                Hours = Math.Round(x.Sum(v => v.EstimatedDurationMinutes) / 60.0, 1)
            });

        return Ok(new { totalHours = Math.Round(totalMinutes / 60.0, 1), byMonth });
    }

    [HttpGet("attendance-overview")]
    public async Task<IActionResult> AttendanceOverview()
    {
        var attended = await _db.EventParticipations.CountAsync(x => x.Attended == true);
        var missed = await _db.EventParticipations.CountAsync(x => x.Attended == false);
        var cancelled = await _db.EventParticipations.CountAsync(x => x.CancelledAt != null);
        var pending = await _db.EventParticipations.CountAsync(x => x.CancelledAt == null && x.Attended == null);
        return Ok(new[]
        {
            new { Name = "Посетили", Count = attended },
            new { Name = "Не пришли", Count = missed },
            new { Name = "Отменили", Count = cancelled },
            new { Name = "Ожидают", Count = pending }
        }.Where(x => x.Count > 0));
    }

    [HttpGet("events-by-status")]
    public async Task<IActionResult> EventsByStatus()
    {
        var rows = await _db.Events.Where(x => !x.IsDeleted)
            .GroupBy(x => x.Status)
            .Select(x => new { Status = x.Key, Count = x.Count() })
            .ToListAsync();
        return Ok(rows.Select(x => new
        {
            Name = x.Status switch
            {
                EventStatus.Draft => "Черновик",
                EventStatus.Published => "Опубликовано",
                EventStatus.InProgress => "В процессе",
                EventStatus.Closed => "Завершено",
                EventStatus.Cancelled => "Отменено",
                _ => x.Status.ToString()
            },
            Count = x.Count
        }));
    }

    [HttpGet("campaigns-by-type")]
    public async Task<IActionResult> CampaignsByType()
    {
        var rows = await _db.DonationCampaigns.Where(x => !x.IsDeleted)
            .GroupBy(x => x.CampaignType)
            .Select(x => new { Type = x.Key, Count = x.Count() })
            .ToListAsync();
        return Ok(rows.Select(x => new
        {
            Name = x.Type switch
            {
                DonationCampaignType.Money => "Денежные",
                DonationCampaignType.InKind => "Вещевые",
                DonationCampaignType.Mixed => "Смешанные",
                _ => x.Type.ToString()
            },
            Count = x.Count
        }));
    }

    [HttpGet("by-faculty")]
    public async Task<IActionResult> ByFaculty() => Ok(await _db.Users.Where(x => x.Faculty != null).GroupBy(x => x.Faculty!).Select(x => new { Faculty = x.Key, Count = x.Count() }).ToListAsync());

    [HttpGet("top-volunteers")]
    public async Task<IActionResult> TopVolunteers()
    {
        var grouped = await _db.EventParticipations
            .Where(x => x.Attended == true && x.CancelledAt == null)
            .GroupBy(x => x.UserId)
            .Select(x => new { UserId = x.Key, Count = x.Count() })
            .OrderByDescending(x => x.Count)
            .Take(10)
            .ToListAsync();

        var aggregates = await VolunteerActivityRating.GetAggregatesAsync(_db, grouped.Select(x => x.UserId));
        var names = await _db.Users.AsNoTracking()
            .Where(u => grouped.Select(g => g.UserId).Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => u.FullName);

        return Ok(grouped.Select(x => new
        {
            x.UserId,
            x.Count,
            fullName = names.TryGetValue(x.UserId, out var name) ? name : "Пользователь",
            totalHours = aggregates.TryGetValue(x.UserId, out var stats) ? stats.TotalHours : 0,
            activityStars = VolunteerActivityRating.GetStars(aggregates, x.UserId)
        }));
    }

    [HttpGet("top-events")]
    public async Task<IActionResult> TopEvents()
        => Ok(await _db.EventParticipations
            .GroupBy(x => x.EventId)
            .Select(x => new
            {
                EventId = x.Key,
                Count = x.Count(),
                EventTitle = _db.Events.Where(e => e.Id == x.Key).Select(e => e.Title).FirstOrDefault() ?? "Мероприятие"
            })
            .OrderByDescending(x => x.Count)
            .Take(10)
            .ToListAsync());

    [HttpGet("participation-status")]
    public async Task<IActionResult> ParticipationStatus()
    {
        var total = await _db.EventParticipations.CountAsync();
        var cancelled = await _db.EventParticipations.CountAsync(x => x.CancelledAt != null);
        var attended = await _db.EventParticipations.CountAsync(x => x.Attended == true);
        var missed = await _db.EventParticipations.CountAsync(x => x.Attended == false);
        var active = await _db.EventParticipations.CountAsync(x => x.CancelledAt == null && x.Attended == null);
        return Ok(new[]
        {
            new { Name = "Активные", Count = active, Total = total },
            new { Name = "Отмененные", Count = cancelled, Total = total },
            new { Name = "Посетили", Count = attended, Total = total },
            new { Name = "Не посетили", Count = missed, Total = total }
        });
    }

    [HttpGet("events-trend")]
    public async Task<IActionResult> EventsTrend()
    {
        var now = DateTime.UtcNow;
        var start = DateTime.SpecifyKind(new DateTime(now.Year, now.Month, 1), DateTimeKind.Utc).AddMonths(-11);
        var months = Enumerable.Range(0, 12).Select(i => start.AddMonths(i)).ToList();

        var created = await _db.Events
            .Where(x => x.StartDateTime >= start)
            .GroupBy(x => new { x.StartDateTime.Year, x.StartDateTime.Month })
            .Select(x => new { x.Key.Year, x.Key.Month, Count = x.Count() })
            .ToListAsync();

        var closed = await _db.Events
            .Where(x => x.StartDateTime >= start && x.Status == EventStatus.Closed)
            .GroupBy(x => new { x.StartDateTime.Year, x.StartDateTime.Month })
            .Select(x => new { x.Key.Year, x.Key.Month, Count = x.Count() })
            .ToListAsync();

        var rows = months.Select(month => new
        {
            Month = $"{month:MM.yyyy}",
            Created = created.FirstOrDefault(x => x.Year == month.Year && x.Month == month.Month)?.Count ?? 0,
            Closed = closed.FirstOrDefault(x => x.Year == month.Year && x.Month == month.Month)?.Count ?? 0
        });
        return Ok(rows);
    }

    [HttpGet("donations-progress")]
    public async Task<IActionResult> DonationsProgress()
    {
        var campaignRows = await _db.DonationCampaigns
            .Where(x => !x.IsDeleted)
            .OrderByDescending(x => x.CreatedAt)
            .Take(10)
            .Select(c => new
            {
                c.Id,
                c.Title,
                c.MoneyTargetAmount,
                c.MoneyCollectedAmount
            })
            .ToListAsync();

        var campaignIds = campaignRows.Select(x => x.Id).ToList();
        var needs = await _db.DonationNeeds.Where(x => campaignIds.Contains(x.CampaignId)).ToListAsync();
        var result = campaignRows.Select(row =>
        {
            var campaignNeeds = needs.Where(x => x.CampaignId == row.Id).ToList();
            var required = campaignNeeds.Sum(x => x.RequiredQuantity);
            var current = campaignNeeds.Sum(x => x.CurrentQuantity);
            return new
            {
                row.Title,
                MoneyTarget = row.MoneyTargetAmount ?? 0,
                MoneyCollected = row.MoneyCollectedAmount,
                InKindTarget = required,
                InKindCollected = current
            };
        });

        return Ok(result);
    }
}

[ApiController]
[Route("api/v1/admin")]
[Authorize(Policy = "CanManageUsers")]
public class AdminController : ControllerBase
{
    private static readonly HashSet<string> AllowedRoles =
    [
        "Volunteer",
        "VolunteerLeader",
        "AcademicSupervisor",
        "Administrator"
    ];

    private readonly AppDbContext _db;
    private readonly UserManager<AppUser> _userManager;
    private readonly AuditService _audit;

    public AdminController(AppDbContext db, UserManager<AppUser> userManager, AuditService audit)
    {
        _db = db;
        _userManager = userManager;
        _audit = audit;
    }

    [HttpGet("users")]
    public async Task<IActionResult> Users(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] string? sort = "nameAsc")
    {
        var query = _db.Users.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x =>
                x.FullName.ToLower().Contains(term)
                || (x.Email != null && x.Email.ToLower().Contains(term)));
        }

        query = sort switch
        {
            "nameDesc" => query.OrderByDescending(x => x.FullName),
            "emailAsc" => query.OrderBy(x => x.Email),
            "emailDesc" => query.OrderByDescending(x => x.Email),
            "blockedFirst" => query.OrderByDescending(x => x.IsBlocked).ThenBy(x => x.FullName),
            "blockedLast" => query.OrderBy(x => x.IsBlocked).ThenBy(x => x.FullName),
            _ => query.OrderBy(x => x.FullName)
        };

        var total = await query.CountAsync();
        var users = await query.Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        var userIds = users.Select(x => x.Id).ToList();

        var roleRows = await (
            from userRole in _db.UserRoles.AsNoTracking()
            join role in _db.Roles.AsNoTracking() on userRole.RoleId equals role.Id
            where userIds.Contains(userRole.UserId)
            select new { userRole.UserId, RoleName = role.Name! }).ToListAsync();

        var rolesByUser = roleRows
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.RoleName).OrderBy(x => x).ToList());

        var aggregates = await VolunteerActivityRating.GetAggregatesAsync(_db, userIds);

        var items = users.Select(user => new AdminUserListItemDto(
            user.Id,
            user.FullName,
            user.Email,
            user.IsBlocked,
            user.UserType,
            rolesByUser.TryGetValue(user.Id, out var roles) ? roles : [],
            VolunteerActivityRating.GetStars(aggregates, user.Id))).ToList();

        return Ok(new
        {
            items,
            page,
            pageSize,
            totalCount = total,
            totalPages = (int)Math.Ceiling(total / (double)pageSize)
        });
    }

    [HttpGet("users/{id:guid}")]
    public async Task<IActionResult> UserById(Guid id)
    {
        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user is null) return NotFound();
        var roles = await _userManager.GetRolesAsync(user);
        var aggregates = await VolunteerActivityRating.GetAggregatesAsync(_db, [user.Id]);
        return Ok(new AdminUserListItemDto(
            user.Id,
            user.FullName,
            user.Email,
            user.IsBlocked,
            user.UserType,
            roles.ToList(),
            VolunteerActivityRating.GetStars(aggregates, user.Id)));
    }

    [HttpPatch("users/{id:guid}/roles")]
    public async Task<IActionResult> Roles(Guid id, [FromBody] UpdateRolesRequest? request)
    {
        if (request?.Roles is null || request.Roles.Count == 0)
            return BadRequest("Укажите хотя бы одну роль");

        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user is null) return NotFound();

        var newRoles = request.Roles
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var invalid = newRoles.Where(r => !AllowedRoles.Contains(r)).ToList();
        if (invalid.Count > 0)
            return BadRequest($"Недопустимые роли: {string.Join(", ", invalid)}");

        if (user.UserType == UserType.Student
            && !newRoles.Contains("Volunteer", StringComparer.OrdinalIgnoreCase))
        {
            newRoles.Add("Volunteer");
        }

        var existing = (await _userManager.GetRolesAsync(user)).ToList();
        var toRemove = existing.Except(newRoles, StringComparer.OrdinalIgnoreCase).ToList();
        var toAdd = newRoles.Except(existing, StringComparer.OrdinalIgnoreCase).ToList();

        if (toRemove.Count > 0)
        {
            var removeResult = await _userManager.RemoveFromRolesAsync(user, toRemove);
            if (!removeResult.Succeeded)
                return BadRequest(string.Join("; ", removeResult.Errors.Select(x => x.Description)));
        }

        if (toAdd.Count > 0)
        {
            var addResult = await _userManager.AddToRolesAsync(user, toAdd);
            if (!addResult.Succeeded)
                return BadRequest(string.Join("; ", addResult.Errors.Select(x => x.Description)));
        }

        var finalRoles = (await _userManager.GetRolesAsync(user)).OrderBy(x => x).ToList();
        await _audit.LogAsync(
            User.GetUserId(),
            "RolesUpdated",
            "User",
            id.ToString(),
            $"Пользователь {user.Email}: [{string.Join(", ", existing)}] → [{string.Join(", ", finalRoles)}]",
            HttpContext.RequestAborted);
        await _db.SaveChangesAsync(HttpContext.RequestAborted);

        return Ok(new { roles = finalRoles });
    }

    [HttpPatch("users/{id:guid}/status")]
    public async Task<IActionResult> Status(Guid id, [FromBody] UpdateBlockedRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(x => x.Id == id);
        if (user is null) return NotFound();
        if (user.Id == User.GetUserId() && request.IsBlocked)
            return BadRequest("Нельзя заблокировать самого себя");

        var wasBlocked = user.IsBlocked;
        user.IsBlocked = request.IsBlocked;
        await _audit.LogAsync(
            User.GetUserId(),
            request.IsBlocked ? "UserBlocked" : "UserUnblocked",
            "User",
            id.ToString(),
            $"Пользователь {user.Email}: {(wasBlocked ? "заблокирован" : "активен")} → {(request.IsBlocked ? "заблокирован" : "активен")}",
            HttpContext.RequestAborted);
        await _db.SaveChangesAsync(HttpContext.RequestAborted);
        return Ok(new { user.IsBlocked });
    }

    [HttpGet("audit-logs")]
    public async Task<IActionResult> Audit(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        [FromQuery] string? sort = "dateDesc")
    {
        var query = _db.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x =>
                x.Action.ToLower().Contains(term)
                || x.EntityType.ToLower().Contains(term)
                || x.Details.ToLower().Contains(term)
                || x.EntityId.ToLower().Contains(term));
        }

        query = sort == "dateAsc"
            ? query.OrderBy(x => x.CreatedAt)
            : query.OrderByDescending(x => x.CreatedAt);

        var total = await query.CountAsync();
        var logs = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        var actorIds = logs.Where(x => x.UserId.HasValue).Select(x => x.UserId!.Value).Distinct().ToList();
        var actorNames = await _db.Users.AsNoTracking()
            .Where(x => actorIds.Contains(x.Id))
            .Select(x => new { x.Id, x.FullName })
            .ToDictionaryAsync(x => x.Id, x => x.FullName);

        var items = logs.Select(log => new AdminAuditLogDto(
            log.Id,
            log.UserId,
            log.UserId.HasValue && actorNames.TryGetValue(log.UserId.Value, out var name) ? name : null,
            log.Action,
            log.EntityType,
            log.EntityId,
            log.Details,
            log.CreatedAt)).ToList();

        return Ok(new
        {
            items,
            page,
            pageSize,
            totalCount = total,
            totalPages = (int)Math.Ceiling(total / (double)pageSize)
        });
    }

    [HttpGet("settings")]
    public async Task<IActionResult> Settings() => Ok(await _db.AppSettings.OrderBy(x => x.Key).ToListAsync());

    [HttpPut("settings")]
    public async Task<IActionResult> PutSettings([FromBody] Dictionary<string, string> updates)
    {
        foreach (var pair in updates)
        {
            var current = await _db.AppSettings.FirstOrDefaultAsync(x => x.Key == pair.Key);
            if (current is null)
            {
                _db.AppSettings.Add(new AppSetting { Key = pair.Key, Value = pair.Value });
            }
            else
            {
                current.Value = pair.Value;
            }
        }

        await _audit.LogAsync(
            User.GetUserId(),
            "SettingsUpdated",
            "AppSetting",
            "bulk",
            $"Обновлены ключи: {string.Join(", ", updates.Keys.OrderBy(x => x))}",
            HttpContext.RequestAborted);
        await _db.SaveChangesAsync(HttpContext.RequestAborted);
        return NoContent();
    }
}
