import { apiClient } from '../../api/apiClient';
import { tokenStorage } from '../../api/tokens';
import type { PagedResponse } from '../common/paged';

export type Volunteer = {
  id: string;
  fullName: string;
  faculty?: string;
  group?: string;
  position?: string;
  department?: string;
  volunteerActivityState?: string | number;
  activityStars?: number;
};

export type VolunteerListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  faculty?: string;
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

export async function getVolunteers(params: VolunteerListParams = {}): Promise<PagedResponse<Volunteer>> {
  const qs = buildQuery({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
    search: params.search,
    faculty: params.faculty,
    sort: params.sort ?? 'nameAsc',
  });
  const isAuthenticated = Boolean(tokenStorage.getAccess());
  const path = isAuthenticated ? '/api/v1/volunteers' : '/api/v1/public/volunteers';
  const { data } = await apiClient.get(`${path}?${qs}`);
  return data;
}
