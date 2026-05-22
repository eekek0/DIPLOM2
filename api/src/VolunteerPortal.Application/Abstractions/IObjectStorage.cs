namespace VolunteerPortal.Application.Abstractions;

public sealed record StoredObject(Stream Content, string ContentType, long Size);

public interface IObjectStorage
{
    Task EnsureBucketAsync(CancellationToken cancellationToken = default);

    Task PutAsync(
        Stream content,
        string objectKey,
        string contentType,
        long size,
        CancellationToken cancellationToken = default);

    Task<StoredObject?> GetAsync(string objectKey, CancellationToken cancellationToken = default);

    Task DeleteAsync(string objectKey, CancellationToken cancellationToken = default);

    bool IsManagedKey(string? objectKey);
}
