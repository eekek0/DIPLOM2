using FluentAssertions;
using VolunteerPortal.Infrastructure.Storage;

namespace VolunteerPortal.UnitTests;

public class MediaUploadValidatorTests
{
    [Fact]
    public void ValidateAlbumFile_accepts_small_jpeg()
    {
        MediaUploadValidator.ValidateAlbumFile("photo.jpg", "image/jpeg", 1024)
            .Should().BeNull();
    }

    [Fact]
    public void ValidateAlbumFile_rejects_oversized_photo()
    {
        MediaUploadValidator.ValidateAlbumFile("photo.jpg", "image/jpeg", 11 * 1024 * 1024)
            .Should().Contain("10 MB");
    }

    [Fact]
    public void ValidateAlbumFile_accepts_mp4_within_limit()
    {
        MediaUploadValidator.ValidateAlbumFile("clip.mp4", "video/mp4", 50 * 1024 * 1024)
            .Should().BeNull();
    }
}
