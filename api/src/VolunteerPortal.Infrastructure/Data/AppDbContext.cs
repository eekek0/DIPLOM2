using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using VolunteerPortal.Domain.Entities;
using VolunteerPortal.Infrastructure.Auth;

namespace VolunteerPortal.Infrastructure.Data;

public class AppDbContext : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<UniversityStudent> UniversityStudents => Set<UniversityStudent>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Event> Events => Set<Event>();
    public DbSet<EventRequirement> EventRequirements => Set<EventRequirement>();
    public DbSet<EventParticipation> EventParticipations => Set<EventParticipation>();
    public DbSet<EventComment> EventComments => Set<EventComment>();
    public DbSet<EventAlbum> EventAlbums => Set<EventAlbum>();
    public DbSet<AlbumMedia> AlbumMedias => Set<AlbumMedia>();
    public DbSet<NewsItem> NewsItems => Set<NewsItem>();
    public DbSet<DonationCampaign> DonationCampaigns => Set<DonationCampaign>();
    public DbSet<DonationNeed> DonationNeeds => Set<DonationNeed>();
    public DbSet<InKindPledge> InKindPledges => Set<InKindPledge>();
    public DbSet<Report> Reports => Set<Report>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<AppSetting> AppSettings => Set<AppSetting>();
    public DbSet<AppNotification> AppNotifications => Set<AppNotification>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.Entity<UniversityStudent>().HasKey(x => x.StudentBookNumber);
        builder.Entity<AppUser>().HasIndex(x => x.StudentBookNumber).IsUnique();
    }
}
