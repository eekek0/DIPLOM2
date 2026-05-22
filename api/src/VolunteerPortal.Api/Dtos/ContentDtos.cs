using VolunteerPortal.Domain.Enums;

namespace VolunteerPortal.Api.Dtos;

public class UpsertNewsRequest
{
    public string Title { get; set; } = string.Empty;
    public string ShortDescription { get; set; } = string.Empty;
    public string? CoverImageObjectKey { get; set; }
    public string ExternalUrl { get; set; } = string.Empty;
    public bool IsPublished { get; set; } = true;
}

public class UpsertDonationNeedRequest
{
    public Guid? Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int RequiredQuantity { get; set; }
    public string? Comment { get; set; }
}

public class UpsertDonationCampaignRequest
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? CoverImageObjectKey { get; set; }
    public DonationCampaignType CampaignType { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal? MoneyTargetAmount { get; set; }
    public string? ExternalMoneyUrl { get; set; }
    public string? PaymentDetails { get; set; }
    public List<UpsertDonationNeedRequest>? Needs { get; set; }
}

public class UpdateAlbumRequest
{
    public string? EventTitle { get; set; }
    public string? CoverImageObjectKey { get; set; }
}

public class CreatePledgeRequest
{
    public int Quantity { get; set; } = 1;
    public DateOnly DeliveryDate { get; set; }
    public string? Comment { get; set; }
}
