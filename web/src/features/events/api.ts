import { apiClient } from '../../api/apiClient';
import type { PagedResponse } from '../common/paged';

export type EventRequirementItem = {
  id: string;
  name: string;
  requiredQuantity: number;
  currentTaken: number;
};

export type EventItem = {
  id: string;
  title: string;
  description: string;
  coverImageObjectKey?: string | null;
  rewards?: string;
  requirements?: EventRequirementItem[];
  location: string;
  startDateTime: string;
  estimatedDurationMinutes: number;
  actualEndDateTime?: string | null;
  status: string | number;
  scope?: string | number;
  direction?: string | number;
  leaderName?: string;
};

export type EventListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  sort?: string;
  dateFrom?: string;
  dateTo?: string;
  hasRewards?: boolean;
  scope?: string;
  direction?: string;
};

export type UpsertEventPayload = {
  title: string;
  description: string;
  coverImageObjectKey?: string | null;
  location: string;
  startDateTime: string;
  estimatedDurationMinutes: number;
  scope: string;
  direction: string;
  rewards: string;
  requirements: Array<{ id?: string; name: string; requiredQuantity: number }>;
};

function buildQuery(params: Record<string, string | number | boolean | undefined>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === '') return;
    query.set(key, String(value));
  });
  return query.toString();
}

export async function getEvents(params: EventListParams = {}): Promise<PagedResponse<EventItem>> {
  const qs = buildQuery({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
    search: params.search,
    status: params.status,
    sort: params.sort ?? 'activeFirst',
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
    hasRewards: params.hasRewards,
    scope: params.scope,
    direction: params.direction,
  });
  const { data } = await apiClient.get(`/api/v1/public/events?${qs}`);
  return data;
}

export async function getLeaderEvents(params: EventListParams = {}): Promise<PagedResponse<EventItem>> {
  const qs = buildQuery({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 12,
    search: params.search,
    status: params.status,
    sort: params.sort ?? 'createdDesc',
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
    hasRewards: params.hasRewards,
    scope: params.scope,
    direction: params.direction,
  });
  const { data } = await apiClient.get(`/api/v1/events?${qs}`);
  return data;
}

export async function getEvent(id: string): Promise<EventItem> {
  const { data } = await apiClient.get(`/api/v1/public/events/${id}`);
  return data;
}

export async function getLeaderEvent(id: string): Promise<EventItem> {
  const { data } = await apiClient.get(`/api/v1/events/${id}`);
  return data;
}

export async function createEvent(payload: UpsertEventPayload) {
  const { data } = await apiClient.post('/api/v1/events', payload);
  return data;
}

export async function updateEvent(id: string, payload: UpsertEventPayload) {
  const { data } = await apiClient.put(`/api/v1/events/${id}`, payload);
  return data;
}

export async function publishEvent(id: string) {
  await apiClient.post(`/api/v1/events/${id}/publish`);
}

export async function cancelEvent(id: string) {
  await apiClient.post(`/api/v1/events/${id}/cancel`);
}

export async function closeEvent(id: string, attendance: Record<string, boolean>) {
  await apiClient.post(`/api/v1/events/${id}/close`, attendance);
}

export type EventParticipantRow = {
  userId: string;
  fullName?: string;
  activityStars?: number;
  participationDate?: string;
  attended?: boolean | null;
  withdrawalRequestedAt?: string | null;
  selectedRequirements?: Array<{ id: string; name: string }>;
};

export async function getEventParticipants(id: string) {
  const { data } = await apiClient.get(`/api/v1/public/events/${id}/participants`);
  return data as EventParticipantRow[];
}

export async function getEventAlbumId(eventId: string): Promise<string | null> {
  const { data } = await apiClient.get(`/api/v1/events/${eventId}/album`);
  return data?.id ?? null;
}

export type MyEventParticipation = {
  isParticipating: boolean;
  canCancel: boolean;
  isLateCancellationWindow?: boolean;
  cancelBlockedReason?: string | null;
  canRequestWithdrawal?: boolean;
  withdrawalRequested?: boolean;
};

export async function getMyEventParticipation(eventId: string): Promise<MyEventParticipation> {
  const { data } = await apiClient.get(`/api/v1/events/${eventId}/participation/me`);
  return data as MyEventParticipation;
}

export async function requestEventWithdrawal(eventId: string) {
  const { data } = await apiClient.post(`/api/v1/events/${eventId}/participation/request-withdrawal`);
  return data;
}

export async function removeEventParticipant(eventId: string, participantUserId: string) {
  await apiClient.delete(`/api/v1/events/${eventId}/participants/${participantUserId}`);
}
