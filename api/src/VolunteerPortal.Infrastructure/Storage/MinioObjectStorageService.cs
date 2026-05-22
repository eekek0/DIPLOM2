using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Minio;
using Minio.DataModel.Args;
using Minio.Exceptions;
using VolunteerPortal.Application.Abstractions;

namespace VolunteerPortal.Infrastructure.Storage;

public sealed class MinioObjectStorageService : IObjectStorage
{
    private readonly IMinioClient _client;
    private readonly MinioOptions _options;
    private readonly ILogger<MinioObjectStorageService> _logger;

    public MinioObjectStorageService(IOptions<MinioOptions> options, ILogger<MinioObjectStorageService> logger)
    {
        _options = options.Value;
        _logger = logger;
        _client = new MinioClient()
            .WithEndpoint(_options.Endpoint)
            .WithCredentials(_options.AccessKey, _options.SecretKey)
            .WithSSL(_options.UseSsl)
            .Build();
    }

    public bool IsManagedKey(string? objectKey)
    {
        if (string.IsNullOrWhiteSpace(objectKey)) return false;
        if (objectKey.StartsWith("http://", StringComparison.OrdinalIgnoreCase)) return false;
        if (objectKey.StartsWith("https://", StringComparison.OrdinalIgnoreCase)) return false;
        return true;
    }

    public async Task EnsureBucketAsync(CancellationToken cancellationToken = default)
    {
        for (var attempt = 1; attempt <= 10; attempt++)
        {
            try
            {
                var exists = await _client.BucketExistsAsync(
                    new BucketExistsArgs().WithBucket(_options.BucketName),
                    cancellationToken);
                if (!exists)
                {
                    await _client.MakeBucketAsync(
                        new MakeBucketArgs().WithBucket(_options.BucketName),
                        cancellationToken);
                    _logger.LogInformation("Created MinIO bucket {Bucket}", _options.BucketName);
                }

                return;
            }
            catch (Exception ex) when (attempt < 10)
            {
                _logger.LogWarning(ex, "MinIO not ready (attempt {Attempt}/10), retrying...", attempt);
                await Task.Delay(TimeSpan.FromSeconds(2), cancellationToken);
            }
        }
    }

    public async Task PutAsync(
        Stream content,
        string objectKey,
        string contentType,
        long size,
        CancellationToken cancellationToken = default)
    {
        var key = NormalizeKey(objectKey);
        await _client.PutObjectAsync(
            new PutObjectArgs()
                .WithBucket(_options.BucketName)
                .WithObject(key)
                .WithStreamData(content)
                .WithObjectSize(size)
                .WithContentType(contentType),
            cancellationToken);
    }

    public async Task<StoredObject?> GetAsync(string objectKey, CancellationToken cancellationToken = default)
    {
        if (!IsManagedKey(objectKey)) return null;

        var key = NormalizeKey(objectKey);
        try
        {
            var stat = await _client.StatObjectAsync(
                new StatObjectArgs().WithBucket(_options.BucketName).WithObject(key),
                cancellationToken);

            var buffer = new MemoryStream();
            await _client.GetObjectAsync(
                new GetObjectArgs()
                    .WithBucket(_options.BucketName)
                    .WithObject(key)
                    .WithCallbackStream(async (stream, ct) =>
                    {
                        await stream.CopyToAsync(buffer, ct);
                    }),
                cancellationToken);
            buffer.Position = 0;
            return new StoredObject(buffer, stat.ContentType ?? "application/octet-stream", stat.Size);
        }
        catch (ObjectNotFoundException)
        {
            return null;
        }
    }

    public async Task DeleteAsync(string objectKey, CancellationToken cancellationToken = default)
    {
        if (!IsManagedKey(objectKey)) return;

        var key = NormalizeKey(objectKey);
        try
        {
            await _client.RemoveObjectAsync(
                new RemoveObjectArgs().WithBucket(_options.BucketName).WithObject(key),
                cancellationToken);
        }
        catch (ObjectNotFoundException)
        {
            // already removed
        }
    }

    private static string NormalizeKey(string objectKey) => objectKey.Trim().TrimStart('/');
}
