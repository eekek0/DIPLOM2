import { apiClient } from '../../api/apiClient';
import type { PagedResponse } from '../common/paged';
import type { Campaign } from './api';

export type DonationNeedItem = {
  id?: string;
  name: string;
  requiredQuantity: number;
  currentQuantity?: number;
  comment?: string | null;
};

export type LeaderCampaign = Campaign & {
  startDate: string;
  endDate: string;
  moneyTargetAmount?: number | null;
  externalMoneyUrl?: string | null;
  paymentDetails?: string | null;
};

export type CampaignListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  type?: string;
  sort?: string;
};

export type UpsertCampaignPayload = {
  title: string;
  description: string;
  coverImageObjectKey?: string | null;
  campaignType: string;
  startDate: string;
  endDate: string;
  moneyTargetAmount?: number | null;
  externalMoneyUrl?: string | null;
  paymentDetails?: string | null;
  needs?: DonationNeedItem[];
};

function buildQuery(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === '') return;
    query.set(key, String(value));
  });
  return query.toString();
}

export async function getLeaderCampaigns(params: CampaignListParams = {}): Promise<PagedResponse<LeaderCampaign>> {
  const qs = buildQuery({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
    search: params.search,
    status: params.status,
    type: params.type,
    sort: params.sort ?? 'dateDesc',
  });
  const { data } = await apiClient.get(`/api/v1/donations/campaigns?${qs}`);
  return data;
}

export async function getLeaderCampaign(id: string) {
  const { data } = await apiClient.get(`/api/v1/donations/campaigns/${id}`);
  return data as { campaign: LeaderCampaign; needs: DonationNeedItem[] };
}

export async function createCampaign(payload: UpsertCampaignPayload) {
  const { data } = await apiClient.post('/api/v1/donations/campaigns', payload);
  return data;
}

export async function updateCampaign(id: string, payload: UpsertCampaignPayload) {
  const { data } = await apiClient.put(`/api/v1/donations/campaigns/${id}`, payload);
  return data;
}

export async function closeCampaign(id: string) {
  await apiClient.post(`/api/v1/donations/campaigns/${id}/close`);
}
