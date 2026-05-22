using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Domain.Entities;
using VolunteerPortal.Domain.Enums;
using VolunteerPortal.Infrastructure.Auth;

namespace VolunteerPortal.Infrastructure.Data;

public static class SeedData
{
    private static readonly string[] Faculties = ["ФАИС", "ЭФ", "ГЭФ", "МТФ", "МСФ", "ЗФ"];

    private static string FacultyForIndex(int index) => Faculties[index % Faculties.Length];

    private static EventDirection DirectionForIndex(int index) => (EventDirection)((index % 12) + 1);

    public static async Task SeedAsync(AppDbContext db, UserManager<AppUser> userManager, RoleManager<IdentityRole<Guid>> roleManager, CancellationToken ct = default)
    {
        var roles = new[] { "Volunteer", "VolunteerLeader", "AcademicSupervisor", "Administrator" };
        foreach (var role in roles)
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                await roleManager.CreateAsync(new IdentityRole<Guid>(role));
            }
        }

        if (!await db.UniversityStudents.AnyAsync(ct))
        {
            var universityStudents = Enumerable.Range(1, 30).Select(i => new UniversityStudent
            {
                StudentBookNumber = i.ToString("00000"),
                Email = $"student{i}@university.local",
                FullName = $"Студент {i}",
                Faculty = FacultyForIndex(i),
                Group = $"GR-{(i % 6) + 1}",
                Course = (i % 4) + 1,
                Specialty = "Волонтерская деятельность"
            });
            await db.UniversityStudents.AddRangeAsync(universityStudents, ct);
            await db.SaveChangesAsync(ct);
        }

        async Task<AppUser> EnsureUser(string email, string fullName, UserType type, string role, string? studentBook = null)
        {
            var existing = await userManager.FindByEmailAsync(email);
            if (existing != null) return existing;
            var user = new AppUser
            {
                UserName = email,
                Email = email,
                FullName = fullName,
                UserType = type,
                StudentBookNumber = studentBook,
                EmailConfirmed = true,
                PhoneNumber = "+375290000000"
            };
            var result = await userManager.CreateAsync(user, "Pass123$");
            if (!result.Succeeded)
            {
                throw new InvalidOperationException(string.Join(';', result.Errors.Select(x => x.Description)));
            }
            await userManager.AddToRoleAsync(user, role);
            if (type == UserType.Student)
            {
                await userManager.AddToRoleAsync(user, "Volunteer");
            }
            return user;
        }

        var admin = await EnsureUser("admin@portal.local", "Системный администратор", UserType.Employee, "Administrator");
        var leader1 = await EnsureUser("leader1@portal.local", "Руководитель 1", UserType.Employee, "VolunteerLeader");
        var leader2 = await EnsureUser("leader2@portal.local", "Руководитель 2", UserType.Employee, "VolunteerLeader");
        _ = await EnsureUser("supervisor@portal.local", "Академический куратор", UserType.Employee, "AcademicSupervisor");
        var students = new List<AppUser>();
        for (var i = 1; i <= 20; i++)
        {
            students.Add(await EnsureUser($"student{i}@portal.local", $"Студент {i}", UserType.Student, "Volunteer", i.ToString("00000")));
        }

        await NormalizeStudentBookNumbersAsync(db, ct);

        var campaignsWithoutStatus = await db.DonationCampaigns.Where(x => !x.IsDeleted && (int)x.Status == 0).ToListAsync(ct);
        foreach (var campaign in campaignsWithoutStatus)
        {
            campaign.Status = campaign.EndDate < DateOnly.FromDateTime(DateTime.UtcNow)
                ? DonationCampaignStatus.Closed
                : DonationCampaignStatus.Active;
        }
        if (campaignsWithoutStatus.Count > 0) await db.SaveChangesAsync(ct);

        if (!await db.AppNotifications.AnyAsync(ct))
        {
            var sampleEvent = await db.Events.OrderBy(x => x.StartDateTime).FirstOrDefaultAsync(ct);
            var leaderUser = await userManager.FindByEmailAsync("leader1@portal.local");
            var firstStudent = await userManager.FindByEmailAsync("student1@portal.local");
            if (sampleEvent is not null && leaderUser is not null && firstStudent is not null)
            {
                await db.AppNotifications.AddRangeAsync(
                [
                    new AppNotification
                    {
                        UserId = leaderUser.Id,
                        Title = "Новая запись на мероприятие",
                        Message = $"Студент 1 записался на «{sampleEvent.Title}».",
                        Type = NotificationType.EventNewParticipant,
                        RelatedEventId = sampleEvent.Id,
                        LinkUrl = $"/events/{sampleEvent.Id}"
                    },
                    new AppNotification
                    {
                        UserId = firstStudent.Id,
                        Title = "Добро пожаловать",
                        Message = "Вы успешно зарегистрированы в волонтёрском портале. Записывайтесь на мероприятия в разделе «Мероприятия».",
                        Type = NotificationType.General,
                        IsRead = true
                    }
                ], ct);
                await db.SaveChangesAsync(ct);
            }
        }

        if (!await db.Events.AnyAsync(ct))
        {
            var now = DateTime.UtcNow;
            var events = new List<Event>
            {
                new()
                {
                    Title = "Весенняя уборка парка",
                    Description = "Командная уборка территории городского парка, сортировка мусора и высадка декоративных растений.",
                    CoverImageObjectKey = "https://picsum.photos/seed/event-cleanup/1280/720",
                    Location = "Центральный городской парк",
                    StartDateTime = now.AddDays(-18),
                    EstimatedDurationMinutes = 180,
                    ActualEndDateTime = now.AddDays(-18).AddHours(3),
                    Status = EventStatus.Closed,
                    Scope = EventScope.City,
                    Direction = EventDirection.EnvironmentalProtection,
                    CreatedById = leader1.Id,
                    Rewards = "[\"certificate\",\"bonus\"]",
                    Requirements =
                    {
                        new EventRequirement { Name = "Перчатки", RequiredQuantity = 30, CurrentTaken = 12 },
                        new EventRequirement { Name = "Пакеты для мусора", RequiredQuantity = 50, CurrentTaken = 18 }
                    }
                },
                new()
                {
                    Title = "День донора в университете",
                    Description = "Сопровождение доноров, регистрация участников и помощь медицинской бригаде в логистике.",
                    CoverImageObjectKey = "https://picsum.photos/seed/event-donor/1280/720",
                    Location = "Главный корпус, холл 1 этажа",
                    StartDateTime = now.AddDays(-10),
                    EstimatedDurationMinutes = 240,
                    ActualEndDateTime = now.AddDays(-10).AddHours(4),
                    Status = EventStatus.Closed,
                    Scope = EventScope.University,
                    Direction = EventDirection.SocialPsychLegalSupport,
                    CreatedById = leader2.Id,
                    Rewards = "[\"certificate\"]",
                    Requirements =
                    {
                        new EventRequirement { Name = "Бейджи", RequiredQuantity = 40, CurrentTaken = 20 },
                        new EventRequirement { Name = "Бутылки воды", RequiredQuantity = 60, CurrentTaken = 25 }
                    }
                },
                new()
                {
                    Title = "Открытая лекция для школьников",
                    Description = "Организация встречи абитуриентов: регистрация, навигация по аудиториям и сопровождение гостей.",
                    CoverImageObjectKey = "https://picsum.photos/seed/event-lecture/1280/720",
                    Location = "Корпус Б, актовый зал",
                    StartDateTime = now.AddDays(-2),
                    EstimatedDurationMinutes = 150,
                    Status = EventStatus.InProgress,
                    Scope = EventScope.University,
                    Direction = EventDirection.IntellectualDevelopment,
                    CreatedById = leader1.Id,
                    Rewards = "[\"letter\"]",
                    Requirements =
                    {
                        new EventRequirement { Name = "Навигационные таблички", RequiredQuantity = 15, CurrentTaken = 6 },
                        new EventRequirement { Name = "Раздаточные материалы", RequiredQuantity = 100, CurrentTaken = 32 }
                    }
                },
                new()
                {
                    Title = "Сбор канцелярии для детского дома",
                    Description = "Сбор и сортировка канцелярских товаров, упаковка и подготовка к отправке.",
                    CoverImageObjectKey = "https://picsum.photos/seed/event-charity/1280/720",
                    Location = "Волонтерский центр",
                    StartDateTime = now.AddDays(3),
                    EstimatedDurationMinutes = 120,
                    Status = EventStatus.Published,
                    Scope = EventScope.University,
                    Direction = EventDirection.OrphanagePatronage,
                    CreatedById = leader2.Id,
                    Rewards = "[\"certificate\",\"merch\"]",
                    Requirements =
                    {
                        new EventRequirement { Name = "Коробки для упаковки", RequiredQuantity = 25, CurrentTaken = 4 },
                        new EventRequirement { Name = "Маркерные стикеры", RequiredQuantity = 30, CurrentTaken = 2 }
                    }
                },
                new()
                {
                    Title = "Тренинг новых волонтеров",
                    Description = "Вводное обучение для новых участников: роли, безопасность и коммуникация в командах.",
                    CoverImageObjectKey = "https://picsum.photos/seed/event-training/1280/720",
                    Location = "Онлайн / Teams",
                    StartDateTime = now.AddDays(8),
                    EstimatedDurationMinutes = 90,
                    Status = EventStatus.Draft,
                    Scope = EventScope.University,
                    Direction = EventDirection.InformationSupport,
                    CreatedById = leader1.Id,
                    Rewards = "[\"diploma\"]",
                    Requirements =
                    {
                        new EventRequirement { Name = "Презентации", RequiredQuantity = 2, CurrentTaken = 1 },
                        new EventRequirement { Name = "Список участников", RequiredQuantity = 1, CurrentTaken = 1 }
                    }
                },
                new()
                {
                    Title = "Осенняя ярмарка факультетов",
                    Description = "Поддержка зон факультетов, помощь гостям, координация интерактивных площадок.",
                    CoverImageObjectKey = "https://picsum.photos/seed/event-fair/1280/720",
                    Location = "Площадь перед главным корпусом",
                    StartDateTime = now.AddDays(14),
                    EstimatedDurationMinutes = 300,
                    Status = EventStatus.Published,
                    Scope = EventScope.InterUniversity,
                    Direction = EventDirection.CreativeDevelopment,
                    CreatedById = leader2.Id,
                    Rewards = "[\"certificate\",\"merch\"]",
                    Requirements =
                    {
                        new EventRequirement { Name = "Волонтерские жилеты", RequiredQuantity = 25, CurrentTaken = 9 },
                        new EventRequirement { Name = "Бутылки воды", RequiredQuantity = 80, CurrentTaken = 12 }
                    }
                }
            };

            // Add additional history events to provide richer trends/statistics.
            for (var i = 0; i < 8; i++)
            {
                events.Add(new Event
                {
                    Title = $"Архивное мероприятие {i + 1}",
                    Description = "Проведенное мероприятие для расширенной аналитики посещаемости и динамики по месяцам.",
                    CoverImageObjectKey = $"https://picsum.photos/seed/history-event-{i + 1}/1280/720",
                    Location = i % 2 == 0 ? "Спортивный комплекс" : "Дом культуры",
                    StartDateTime = now.AddMonths(-(i + 2)).AddDays(i),
                    EstimatedDurationMinutes = 120 + i * 10,
                    ActualEndDateTime = now.AddMonths(-(i + 2)).AddDays(i).AddHours(2),
                    Status = EventStatus.Closed,
                    Scope = (EventScope)((i % 5) + 1),
                    Direction = DirectionForIndex(i),
                    CreatedById = i % 2 == 0 ? leader1.Id : leader2.Id,
                    Rewards = "[\"certificate\",\"points\"]",
                    Requirements =
                    {
                        new EventRequirement { Name = "Волонтерские наборы", RequiredQuantity = 20 + i, CurrentTaken = 10 + i },
                        new EventRequirement { Name = "Бутылки воды", RequiredQuantity = 40 + i * 2, CurrentTaken = 20 + i }
                    }
                });
            }

            await db.Events.AddRangeAsync(events, ct);
            await db.SaveChangesAsync(ct);

            var albums = events.Select(x => new EventAlbum { EventId = x.Id }).ToList();
            await db.EventAlbums.AddRangeAsync(albums, ct);
            await db.SaveChangesAsync(ct);

            var albumMedia = new List<AlbumMedia>();
            foreach (var album in albums)
            {
                albumMedia.Add(new AlbumMedia
                {
                    AlbumId = album.Id,
                    MediaType = MediaType.Photo,
                    ObjectKey = $"https://picsum.photos/seed/{album.Id}-1/1200/800",
                    FileName = "cover-photo-1.jpg",
                    FileSize = 320_000,
                    MimeType = "image/jpeg",
                    UploadedById = leader1.Id
                });
                albumMedia.Add(new AlbumMedia
                {
                    AlbumId = album.Id,
                    MediaType = MediaType.Photo,
                    ObjectKey = $"https://picsum.photos/seed/{album.Id}-2/1200/800",
                    FileName = "cover-photo-2.jpg",
                    FileSize = 340_000,
                    MimeType = "image/jpeg",
                    UploadedById = leader2.Id
                });
            }
            await db.AlbumMedias.AddRangeAsync(albumMedia, ct);

            await db.NewsItems.AddRangeAsync(new[]
            {
                new NewsItem
                {
                    Title = "Портал запущен",
                    ShortDescription = "Первый релиз системы волонтерского портала и открытие регистрации команд.",
                    CoverImageObjectKey = "https://picsum.photos/seed/news-launch/1280/720",
                    ExternalUrl = "https://example.com/portal-launch",
                    CreatedById = leader1.Id
                },
                new NewsItem
                {
                    Title = "Неделя волонтерства",
                    ShortDescription = "Старт тематической недели с мастер-классами, выездами и социальной практикой.",
                    CoverImageObjectKey = "https://picsum.photos/seed/news-week/1280/720",
                    ExternalUrl = "https://example.com/volunteer-week",
                    CreatedById = leader2.Id
                },
                new NewsItem
                {
                    Title = "Итоги весеннего марафона добрых дел",
                    ShortDescription = "Более 200 участников и 14 реализованных инициатив по итогам весеннего цикла.",
                    CoverImageObjectKey = "https://picsum.photos/seed/news-spring/1280/720",
                    ExternalUrl = "https://example.com/spring-results",
                    CreatedById = leader1.Id
                }
            }, ct);

            var campaign = new DonationCampaign
            {
                Title = "Помощь приюту",
                Description = "Сбор необходимых ресурсов для приюта: пледы, корм и средства ухода.",
                CoverImageObjectKey = "https://picsum.photos/seed/donation-shelter/1280/720",
                CampaignType = DonationCampaignType.Mixed,
                StartDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-5)),
                EndDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(20)),
                ExternalMoneyUrl = "https://example.com/donate",
                PaymentDetails = "IBAN BY00...",
                CreatedById = admin.Id,
                MoneyTargetAmount = 5000,
                MoneyCollectedAmount = 1250,
                Status = DonationCampaignStatus.Active
            };
            var campaign2 = new DonationCampaign
            {
                Title = "Теплая зима для семей",
                Description = "Сбор теплых вещей и школьных наборов для поддержки семей в сложной жизненной ситуации.",
                CoverImageObjectKey = "https://picsum.photos/seed/donation-winter/1280/720",
                CampaignType = DonationCampaignType.InKind,
                StartDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-30)),
                EndDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-5)),
                ExternalMoneyUrl = null,
                PaymentDetails = "Пункт приема: волонтерский центр",
                CreatedById = leader2.Id,
                Status = DonationCampaignStatus.Closed
            };
            await db.DonationCampaigns.AddRangeAsync(new[] { campaign, campaign2 }, ct);
            await db.SaveChangesAsync(ct);

            await db.DonationNeeds.AddRangeAsync(new[]
            {
                new DonationNeed { CampaignId = campaign.Id, Name = "Пледы", RequiredQuantity = 40, CurrentQuantity = 11, Comment = "Подойдут в любом состоянии" },
                new DonationNeed { CampaignId = campaign.Id, Name = "Корм для собак", RequiredQuantity = 60, CurrentQuantity = 24, Comment = "Сухой корм в упаковке до 10 кг" },
                new DonationNeed { CampaignId = campaign2.Id, Name = "Зимние куртки", RequiredQuantity = 50, CurrentQuantity = 50, Comment = "Размеры XS-XL" }
            }, ct);

            var participationSeed = new List<EventParticipation>();
            var closedEvent = events[0];
            var closedEvent2 = events[1];
            var publishedEvent = events[3];
            for (var i = 0; i < students.Count; i++)
            {
                participationSeed.Add(new EventParticipation
                {
                    EventId = i % 2 == 0 ? closedEvent.Id : closedEvent2.Id,
                    UserId = students[i].Id,
                    ParticipationDate = now.AddDays(-20 + i),
                    Attended = i % 3 != 0
                });
            }

            // Historical participations for charts and trend analysis.
            var historicalEvents = events.Where(x => x.Title.StartsWith("Архивное мероприятие")).ToList();
            for (var i = 0; i < historicalEvents.Count; i++)
            {
                var eventItem = historicalEvents[i];
                var participantSlice = students.Skip(i).Take(8).ToList();
                for (var j = 0; j < participantSlice.Count; j++)
                {
                    participationSeed.Add(new EventParticipation
                    {
                        EventId = eventItem.Id,
                        UserId = participantSlice[j].Id,
                        ParticipationDate = eventItem.StartDateTime.AddDays(-2),
                        Attended = j % 4 != 0
                    });
                }
            }
            participationSeed.Add(new EventParticipation
            {
                EventId = publishedEvent.Id,
                UserId = students[0].Id,
                ParticipationDate = now.AddDays(-1),
                Attended = null
            });
            participationSeed.Add(new EventParticipation
            {
                EventId = publishedEvent.Id,
                UserId = students[1].Id,
                ParticipationDate = now.AddHours(-20),
                CancelledAt = now.AddHours(-8),
                CancellationReason = "Личные обстоятельства",
                Attended = null
            });
            await db.EventParticipations.AddRangeAsync(participationSeed, ct);

            await db.AppSettings.AddAsync(new AppSetting { Key = "PortalName", Value = "Университетский волонтерский портал" }, ct);
            await db.SaveChangesAsync(ct);
        }

        if (!await db.Events.AnyAsync(x => x.Title.StartsWith("Архивное мероприятие"), ct))
        {
            var now = DateTime.UtcNow;
            var historyEvents = new List<Event>();
            for (var i = 0; i < 8; i++)
            {
                historyEvents.Add(new Event
                {
                    Title = $"Архивное мероприятие {i + 1}",
                    Description = "Проведенное мероприятие для расширенной аналитики посещаемости и динамики по месяцам.",
                    CoverImageObjectKey = $"https://picsum.photos/seed/history-event-{i + 1}/1280/720",
                    Location = i % 2 == 0 ? "Спортивный комплекс" : "Дом культуры",
                    StartDateTime = now.AddMonths(-(i + 2)).AddDays(i),
                    EstimatedDurationMinutes = 120 + i * 10,
                    ActualEndDateTime = now.AddMonths(-(i + 2)).AddDays(i).AddHours(2),
                    Status = EventStatus.Closed,
                    Scope = (EventScope)((i % 5) + 1),
                    Direction = DirectionForIndex(i),
                    CreatedById = i % 2 == 0 ? leader1.Id : leader2.Id,
                    Rewards = "[\"certificate\",\"points\"]",
                    Requirements =
                    {
                        new EventRequirement { Name = "Волонтерские наборы", RequiredQuantity = 20 + i, CurrentTaken = 10 + i },
                        new EventRequirement { Name = "Бутылки воды", RequiredQuantity = 40 + i * 2, CurrentTaken = 20 + i }
                    }
                });
            }

            await db.Events.AddRangeAsync(historyEvents, ct);
            await db.SaveChangesAsync(ct);

            var historyAlbums = historyEvents.Select(x => new EventAlbum { EventId = x.Id }).ToList();
            await db.EventAlbums.AddRangeAsync(historyAlbums, ct);

            var historyParticipations = new List<EventParticipation>();
            for (var i = 0; i < historyEvents.Count; i++)
            {
                var eventItem = historyEvents[i];
                var participantSlice = students.Skip(i).Take(8).ToList();
                for (var j = 0; j < participantSlice.Count; j++)
                {
                    historyParticipations.Add(new EventParticipation
                    {
                        EventId = eventItem.Id,
                        UserId = participantSlice[j].Id,
                        ParticipationDate = eventItem.StartDateTime.AddDays(-2),
                        Attended = j % 4 != 0
                    });
                }
            }
            await db.EventParticipations.AddRangeAsync(historyParticipations, ct);
            await db.SaveChangesAsync(ct);
        }

        await NormalizeFacultiesAsync(db, ct);
        await EnsureUniversityStudentEmailsAsync(db, ct);
    }

    private static async Task EnsureUniversityStudentEmailsAsync(AppDbContext db, CancellationToken ct)
    {
        var rows = await db.UniversityStudents.ToListAsync(ct);
        var changed = false;
        foreach (var row in rows)
        {
            if (!string.IsNullOrWhiteSpace(row.Email)) continue;
            if (int.TryParse(row.StudentBookNumber, out var n) && n is >= 1 and <= 99999)
            {
                row.Email = $"student{n}@university.local";
            }
            else
            {
                row.Email = $"{row.StudentBookNumber.Trim().ToLowerInvariant()}@university.local";
            }
            changed = true;
        }

        if (changed) await db.SaveChangesAsync(ct);
    }

    private static async Task NormalizeFacultiesAsync(AppDbContext db, CancellationToken ct)
    {
        var universityRows = await db.UniversityStudents.OrderBy(x => x.StudentBookNumber).ToListAsync(ct);
        for (var i = 0; i < universityRows.Count; i++)
        {
            universityRows[i].Faculty = FacultyForIndex(i);
        }

        var universityByBook = universityRows.ToDictionary(x => x.StudentBookNumber, x => x.Faculty);
        var studentUsers = await db.Users
            .Where(x => x.UserType == UserType.Student)
            .OrderBy(x => x.StudentBookNumber)
            .ToListAsync(ct);

        for (var i = 0; i < studentUsers.Count; i++)
        {
            var user = studentUsers[i];
            if (user.StudentBookNumber is not null
                && universityByBook.TryGetValue(user.StudentBookNumber, out var faculty))
            {
                user.Faculty = faculty;
            }
            else
            {
                user.Faculty = FacultyForIndex(i);
            }
        }

        await db.SaveChangesAsync(ct);
    }

    private static async Task NormalizeStudentBookNumbersAsync(AppDbContext db, CancellationToken ct)
    {
        static string? ToFiveDigits(string value)
        {
            if (value.Length == 5 && value.All(char.IsDigit)) return value;
            if (value.StartsWith("SB", StringComparison.OrdinalIgnoreCase) &&
                int.TryParse(value[2..], out var legacy))
            {
                return legacy.ToString("00000");
            }
            return int.TryParse(value, out var n) && n is >= 0 and <= 99999 ? n.ToString("00000") : null;
        }

        var universityRows = await db.UniversityStudents.ToListAsync(ct);
        foreach (var row in universityRows)
        {
            var normalized = ToFiveDigits(row.StudentBookNumber);
            if (normalized is null || normalized == row.StudentBookNumber) continue;
            if (await db.UniversityStudents.AnyAsync(x => x.StudentBookNumber == normalized, ct)) continue;

            var replacement = new UniversityStudent
            {
                StudentBookNumber = normalized,
                Email = row.Email,
                FullName = row.FullName,
                Faculty = row.Faculty,
                Group = row.Group,
                Course = row.Course,
                Specialty = row.Specialty,
                DateOfBirth = row.DateOfBirth
            };
            db.UniversityStudents.Remove(row);
            await db.UniversityStudents.AddAsync(replacement, ct);
        }

        var users = await db.Users.Where(x => x.StudentBookNumber != null).ToListAsync(ct);
        foreach (var user in users)
        {
            var normalized = ToFiveDigits(user.StudentBookNumber!);
            if (normalized is not null) user.StudentBookNumber = normalized;
        }

        await db.SaveChangesAsync(ct);
    }
}
