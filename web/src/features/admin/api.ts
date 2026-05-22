import { apiClient } from '../../api/apiClient';

export type AdminUser = {
  id: string;
  fullName: string;
  email?: string;
  isBlocked: boolean;
  userType: number;
  roles: string[];
  activityStars?: number;
};

export type AdminUsersParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
};

export type PagedResponse<T> = {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

export type AdminAuditLog = {
  id: string;
  userId?: string;
  actorName?: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
};

export async function getAdminUsers(params: AdminUsersParams = {}): Promise<PagedResponse<AdminUser>> {
  const { data } = await apiClient.get('/api/v1/admin/users', { params });
  return data;
}

export async function updateUserRoles(userId: string, roles: string[]) {
  const { data } = await apiClient.patch(`/api/v1/admin/users/${userId}/roles`, { roles });
  return data as { roles: string[] };
}

export async function updateUserBlocked(userId: string, isBlocked: boolean) {
  const { data } = await apiClient.patch(`/api/v1/admin/users/${userId}/status`, { isBlocked });
  return data as { isBlocked: boolean };
}

export async function getAuditLogs(params: { page?: number; pageSize?: number; search?: string; sort?: string } = {}) {
  const { data } = await apiClient.get('/api/v1/admin/audit-logs', { params });
  return data as PagedResponse<AdminAuditLog>;
}
