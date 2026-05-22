import { apiClient } from '../../api/apiClient';
import type { PagedResponse } from '../common/paged';

export type Album = {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  coverImageObjectKey?: string | null;
  mediaCount: number;
  isEmpty?: boolean;
};

export type AlbumListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  dateFrom?: string;
  dateTo?: string;
};

function buildQuery(params: Record<string, string | number | boolean | undefined>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === '') return;
    query.set(key, String(value));
  });
  return query.toString();
}

export async function getAlbums(params: AlbumListParams & { hideEmpty?: boolean } = {}): Promise<PagedResponse<Album>> {
  const qs = buildQuery({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
    search: params.search,
    sort: params.sort ?? 'dateDesc',
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
    hideEmpty: params.hideEmpty ? 'true' : undefined,
  });
  const { data } = await apiClient.get(`/api/v1/public/albums?${qs}`);
  return data;
}

export async function updateAlbum(
  albumId: string,
  payload: { eventTitle?: string; coverImageObjectKey?: string | null }
) {
  const { data } = await apiClient.patch(`/api/v1/albums/${albumId}`, payload);
  return data;
}

export async function getAlbum(id: string) {
  const { data } = await apiClient.get(`/api/v1/albums/${id}`);
  return data;
}

export async function getLeaderAlbums(params: AlbumListParams = {}): Promise<PagedResponse<Album & { eventStatus?: string }>> {
  const qs = buildQuery({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
    search: params.search,
    sort: params.sort ?? 'dateDesc',
  });
  const { data } = await apiClient.get(`/api/v1/albums?${qs}`);
  return data;
}
