import { apiClient } from '../../api/apiClient';
import type { PagedResponse } from '../common/paged';

export type NewsItem = {
  id: string;
  title: string;
  shortDescription: string;
  coverImageObjectKey?: string | null;
  externalUrl: string;
  publishedAt: string;
};

export type NewsListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
};

function buildQuery(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === '') return;
    query.set(key, String(value));
  });
  return query.toString();
}

export async function getNews(params: NewsListParams = {}): Promise<PagedResponse<NewsItem>> {
  const qs = buildQuery({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
    search: params.search,
    sort: params.sort ?? 'dateDesc',
  });
  const { data } = await apiClient.get(`/api/v1/public/news?${qs}`);
  return data;
}
