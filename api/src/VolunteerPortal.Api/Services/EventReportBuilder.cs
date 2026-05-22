using ClosedXML.Excel;
using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using VolunteerPortal.Domain.Entities;
using VolunteerPortal.Domain.Enums;
using VolunteerPortal.Infrastructure.Data;

namespace VolunteerPortal.Api.Services;

public sealed class EventReportData
{
    public required Event Event { get; init; }
    public string LeaderName { get; init; } = "";
    public List<ParticipantRow> Participants { get; init; } = [];
    public List<EventRequirement> Requirements { get; init; } = [];
    public List<MediaRow> Media { get; init; } = [];
    public int CommentsCount { get; init; }
}

public sealed record ParticipantRow(
    string FullName,
    string? Email,
    DateTime RegisteredAt,
    bool? Attended,
    DateTime? CancelledAt,
    string? CancellationReason);

public sealed record MediaRow(string FileName, string MediaType, string ObjectKey, long FileSize, DateTime UploadedAt);

public static class EventReportBuilder
{
    public static async Task<EventReportData?> LoadAsync(AppDbContext db, Guid eventId, CancellationToken ct = default)
    {
        var evt = await db.Events.AsNoTracking()
            .Include(x => x.Requirements)
            .FirstOrDefaultAsync(x => x.Id == eventId && !x.IsDeleted, ct);
        if (evt is null) return null;

        var leaderName = await db.Users.AsNoTracking()
            .Where(u => u.Id == evt.CreatedById)
            .Select(u => u.FullName)
            .FirstOrDefaultAsync(ct) ?? "—";

        var participationRows = await db.EventParticipations.AsNoTracking()
            .Where(x => x.EventId == eventId)
            .Join(
                db.Users.AsNoTracking(),
                p => p.UserId,
                u => u.Id,
                (p, u) => new
                {
                    u.FullName,
                    u.Email,
                    p.ParticipationDate,
                    p.Attended,
                    p.CancelledAt,
                    p.CancellationReason
                })
            .ToListAsync(ct);

        var participants = participationRows
            .Select(x => new ParticipantRow(
                x.FullName,
                x.Email,
                x.ParticipationDate,
                x.Attended,
                x.CancelledAt,
                x.CancellationReason))
            .OrderBy(x => x.FullName)
            .ToList();

        var album = await db.EventAlbums.AsNoTracking().FirstOrDefaultAsync(x => x.EventId == eventId, ct);
        var media = album is null
            ? []
            : await db.AlbumMedias.AsNoTracking()
                .Where(m => m.AlbumId == album.Id)
                .OrderByDescending(m => m.UploadedAt)
                .Select(m => new MediaRow(m.FileName, m.MediaType.ToString(), m.ObjectKey, m.FileSize, m.UploadedAt))
                .ToListAsync(ct);

        var commentsCount = await db.EventComments.CountAsync(x => x.EventId == eventId, ct);

        return new EventReportData
        {
            Event = evt,
            LeaderName = leaderName,
            Participants = participants,
            Requirements = evt.Requirements.OrderBy(r => r.Name).ToList(),
            Media = media,
            CommentsCount = commentsCount
        };
    }

    public static byte[] BuildExcel(EventReportData data)
    {
        using var wb = new XLWorkbook();

        var info = wb.Worksheets.Add("Мероприятие");
        WriteInfoSheet(info, data);

        var participants = wb.Worksheets.Add("Участники");
        participants.Cell(1, 1).Value = "ФИО";
        participants.Cell(1, 2).Value = "Email";
        participants.Cell(1, 3).Value = "Дата записи";
        participants.Cell(1, 4).Value = "Присутствие";
        participants.Cell(1, 5).Value = "Отмена";
        participants.Cell(1, 6).Value = "Причина отмены";
        var row = 2;
        foreach (var p in data.Participants)
        {
            participants.Cell(row, 1).Value = p.FullName;
            participants.Cell(row, 2).Value = p.Email ?? "";
            participants.Cell(row, 3).Value = p.RegisteredAt.ToString("dd.MM.yyyy HH:mm");
            participants.Cell(row, 4).Value = AttendanceLabel(p);
            participants.Cell(row, 5).Value = p.CancelledAt.HasValue ? p.CancelledAt.Value.ToString("dd.MM.yyyy HH:mm") : "";
            participants.Cell(row, 6).Value = p.CancellationReason ?? "";
            row++;
        }
        participants.Columns().AdjustToContents();

        var requirements = wb.Worksheets.Add("Требования");
        requirements.Cell(1, 1).Value = "Название";
        requirements.Cell(1, 2).Value = "Нужно";
        requirements.Cell(1, 3).Value = "Взято";
        row = 2;
        foreach (var r in data.Requirements)
        {
            requirements.Cell(row, 1).Value = r.Name;
            requirements.Cell(row, 2).Value = r.RequiredQuantity;
            requirements.Cell(row, 3).Value = r.CurrentTaken;
            row++;
        }
        requirements.Columns().AdjustToContents();

        var media = wb.Worksheets.Add("Медиа");
        media.Cell(1, 1).Value = "Файл";
        media.Cell(1, 2).Value = "Тип";
        media.Cell(1, 3).Value = "Размер (КБ)";
        media.Cell(1, 4).Value = "Путь";
        media.Cell(1, 5).Value = "Загружено";
        row = 2;
        foreach (var m in data.Media)
        {
            media.Cell(row, 1).Value = m.FileName;
            media.Cell(row, 2).Value = m.MediaType;
            media.Cell(row, 3).Value = Math.Round(m.FileSize / 1024.0, 1);
            media.Cell(row, 4).Value = m.ObjectKey;
            media.Cell(row, 5).Value = m.UploadedAt.ToString("dd.MM.yyyy HH:mm");
            row++;
        }
        media.Columns().AdjustToContents();

        using var ms = new MemoryStream();
        wb.SaveAs(ms);
        return ms.ToArray();
    }

    public static byte[] BuildPdf(EventReportData data)
    {
        var evt = data.Event;
        var attended = data.Participants.Count(p => p.Attended == true);
        var cancelled = data.Participants.Count(p => p.CancelledAt != null);
        var active = data.Participants.Count(p => p.CancelledAt == null && p.Attended == null);

        return Document.Create(document =>
        {
            document.Page(page =>
            {
                page.Margin(32);
                page.Header().Text("Отчёт по мероприятию").FontSize(18).Bold();
                page.Content().Column(col =>
                {
                    col.Spacing(8);
                    col.Item().Text(evt.Title).FontSize(16).Bold();
                    col.Item().Text($"Статус: {StatusLabel(evt.Status)}");
                    col.Item().Text($"Руководитель: {data.LeaderName}");
                    col.Item().Text($"Место: {evt.Location}");
                    col.Item().Text($"Начало: {evt.StartDateTime:dd.MM.yyyy HH:mm}");
                    col.Item().Text($"Длительность: {evt.EstimatedDurationMinutes} мин.");
                    if (evt.ActualEndDateTime.HasValue)
                        col.Item().Text($"Фактическое окончание: {evt.ActualEndDateTime:dd.MM.yyyy HH:mm}");
                    col.Item().PaddingTop(8).Text("Описание").Bold();
                    col.Item().Text(evt.Description);
                    col.Item().PaddingTop(8).Text("Награды").Bold();
                    col.Item().Text(string.IsNullOrWhiteSpace(evt.Rewards) ? "—" : evt.Rewards);
                    col.Item().PaddingTop(8).Text("Сводка участия").Bold();
                    col.Item().Text($"Всего записей: {data.Participants.Count}; активных: {active}; посетили: {attended}; не посетили: {data.Participants.Count(p => p.Attended == false)}; отменили: {cancelled}");
                    col.Item().Text($"Комментариев: {data.CommentsCount}; файлов в альбоме: {data.Media.Count}");
                });
                page.Footer().AlignCenter().Text(x =>
                {
                    x.Span("Сформировано ");
                    x.Span(DateTime.UtcNow.ToString("dd.MM.yyyy HH:mm")).Bold();
                });
            });

            document.Page(page =>
            {
                page.Margin(32);
                page.Header().Text("Участники").FontSize(14).Bold();
                page.Content().Table(table =>
                {
                    table.ColumnsDefinition(c =>
                    {
                        c.RelativeColumn(3);
                        c.RelativeColumn(2);
                        c.RelativeColumn(0.8f);
                    });
                    table.Header(h =>
                    {
                        h.Cell().Background(Colors.Grey.Lighten2).Padding(4).Text("ФИО").Bold();
                        h.Cell().Background(Colors.Grey.Lighten2).Padding(4).Text("Запись").Bold();
                        h.Cell().Background(Colors.Grey.Lighten2).Padding(4).Text("Статус").Bold();
                    });
                    foreach (var p in data.Participants)
                    {
                        table.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten3).Padding(4).Text(p.FullName);
                        table.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten3).Padding(4).Text(p.RegisteredAt.ToString("dd.MM.yyyy"));
                        table.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten3).Padding(4).Text(AttendanceLabel(p));
                    }
                });
            });

            if (data.Requirements.Count > 0)
            {
                document.Page(page =>
                {
                    page.Margin(32);
                    page.Header().Text("Требования к участию").FontSize(14).Bold();
                    page.Content().Table(table =>
                    {
                        table.ColumnsDefinition(c =>
                        {
                            c.RelativeColumn(3);
                            c.ConstantColumn(60);
                            c.ConstantColumn(60);
                        });
                        table.Header(h =>
                        {
                            h.Cell().Background(Colors.Grey.Lighten2).Padding(4).Text("Название").Bold();
                            h.Cell().Background(Colors.Grey.Lighten2).Padding(4).Text("Нужно").Bold();
                            h.Cell().Background(Colors.Grey.Lighten2).Padding(4).Text("Взято").Bold();
                        });
                        foreach (var r in data.Requirements)
                        {
                            table.Cell().Padding(4).Text(r.Name);
                            table.Cell().Padding(4).Text(r.RequiredQuantity.ToString());
                            table.Cell().Padding(4).Text(r.CurrentTaken.ToString());
                        }
                    });
                });
            }

            if (data.Media.Count > 0)
            {
                document.Page(page =>
                {
                    page.Margin(32);
                    page.Header().Text("Медиафайлы альбома").FontSize(14).Bold();
                    page.Content().Column(col =>
                    {
                        col.Spacing(4);
                        foreach (var m in data.Media)
                        {
                            col.Item().Text($"{m.FileName} ({m.MediaType}, {m.FileSize / 1024} КБ) — {m.ObjectKey}");
                        }
                    });
                });
            }
        }).GeneratePdf();
    }

    private static void WriteInfoSheet(IXLWorksheet ws, EventReportData data)
    {
        var evt = data.Event;
        var rows = new (string Label, string Value)[]
        {
            ("Название", evt.Title),
            ("Статус", StatusLabel(evt.Status)),
            ("Руководитель", data.LeaderName),
            ("Место", evt.Location),
            ("Начало", evt.StartDateTime.ToString("dd.MM.yyyy HH:mm")),
            ("Длительность (мин)", evt.EstimatedDurationMinutes.ToString()),
            ("Фактическое окончание", evt.ActualEndDateTime?.ToString("dd.MM.yyyy HH:mm") ?? "—"),
            ("Описание", evt.Description),
            ("Награды", evt.Rewards),
            ("Комментариев", data.CommentsCount.ToString()),
            ("Участников (всего)", data.Participants.Count.ToString()),
            ("Посетили", data.Participants.Count(p => p.Attended == true).ToString()),
            ("Не посетили", data.Participants.Count(p => p.Attended == false).ToString()),
            ("Отменили участие", data.Participants.Count(p => p.CancelledAt != null).ToString()),
            ("Файлов в альбоме", data.Media.Count.ToString()),
        };

        for (var i = 0; i < rows.Length; i++)
        {
            ws.Cell(i + 1, 1).Value = rows[i].Label;
            ws.Cell(i + 1, 1).Style.Font.Bold = true;
            ws.Cell(i + 1, 2).Value = rows[i].Value;
        }
        ws.Column(1).Width = 28;
        ws.Column(2).Width = 80;
    }

    private static string StatusLabel(EventStatus status) => status switch
    {
        EventStatus.Draft => "Черновик",
        EventStatus.Published => "Опубликовано",
        EventStatus.InProgress => "В процессе",
        EventStatus.Closed => "Завершено",
        EventStatus.Cancelled => "Отменено",
        _ => status.ToString()
    };

    private static string AttendanceLabel(ParticipantRow p)
    {
        if (p.CancelledAt.HasValue) return "Отменил запись";
        if (p.Attended == true) return "Посетил";
        if (p.Attended == false) return "Не посетил";
        return "Ожидается";
    }
}
