import { apiClient } from '../../api/apiClient';
import type { PagedResponse } from '../common/paged';
import type { NewsItem } from './api';

export type NewsListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  published?: boolean;
  sort?: string;
};

export type UpsertNewsPayload = {
  title: string;
  shortDescription: string;
  coverImageObjectKey?: string | null;
  externalUrl: string;
  isPublished: boolean;
};

function buildQuery(params: Record<string, string | number | boolean | undefined>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === '') return;
    query.set(key, String(value));
  });
  return query.toString();
}

export async function getLeaderNews(params: NewsListParams = {}): Promise<PagedResponse<NewsItem & { isPublished: boolean }>> {
  const qs = buildQuery({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
    search: params.search,
    published: params.published,
    sort: params.sort ?? 'dateDesc',
  });
  const { data } = await apiClient.get(`/api/v1/news?${qs}`);
  return data;
}

export async function getLeaderNewsItem(id: string) {
  const { data } = await apiClient.get(`/api/v1/news/${id}`);
  return data as NewsItem & { isPublished: boolean };
}

export async function createNews(payload: UpsertNewsPayload) {
  const { data } = await apiClient.post('/api/v1/news', payload);
  return data;
}

export async function updateNews(id: string, payload: UpsertNewsPayload) {
  const { data } = await apiClient.put(`/api/v1/news/${id}`, payload);
  return data;
}

export async function deleteNews(id: string) {
  await apiClient.delete(`/api/v1/news/${id}`);
}
