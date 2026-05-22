import { apiClient } from '../../api/apiClient';
import type { PagedResponse } from '../common/paged';

export type Campaign = {
  id: string;
  title: string;
  description: string;
  coverImageObjectKey?: string | null;
  campaignType: string | number;
  status: string | number;
  externalMoneyUrl?: string | null;
  paymentDetails?: string | null;
  moneyTargetAmount?: number | null;
  moneyCollectedAmount?: number;
};

export type CampaignListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  status?: string;
  type?: string;
};

function buildQuery(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === '') return;
    query.set(key, String(value));
  });
  return query.toString();
}

export async function getCampaigns(params: CampaignListParams = {}): Promise<PagedResponse<Campaign>> {
  const qs = buildQuery({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
    search: params.search,
    sort: params.sort ?? 'dateDesc',
    status: params.status,
    type: params.type,
  });
  const { data } = await apiClient.get(`/api/v1/public/donations/campaigns?${qs}`);
  return data;
}

export async function getCampaign(id: string) {
  const { data } = await apiClient.get(`/api/v1/public/donations/campaigns/${id}`);
  return data as { campaign: Campaign; needs: Array<{ id: string; name: string; requiredQuantity: number; currentQuantity: number }> };
}
