import { apiClient } from '../../api/apiClient';
import type { PagedResponse } from '../common/paged';

export type AppNotificationItem = {
  id: string;
  title: string;
  message: string;
  type: number | string;
  isRead: boolean;
  relatedEventId?: string | null;
  linkUrl?: string | null;
  createdAt: string;
};

export async function getNotifications(page = 1, pageSize = 20): Promise<PagedResponse<AppNotificationItem>> {
  const { data } = await apiClient.get(`/api/v1/me/notifications?page=${page}&pageSize=${pageSize}`);
  return data;
}

export async function getUnreadNotificationCount(): Promise<number> {
  const { data } = await apiClient.get('/api/v1/me/notifications/unread-count');
  return data.count as number;
}

export async function markNotificationRead(id: string) {
  await apiClient.patch(`/api/v1/me/notifications/${id}/read`);
}

export async function markAllNotificationsRead() {
  await apiClient.post('/api/v1/me/notifications/read-all');
}
