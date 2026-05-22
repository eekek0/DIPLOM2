import { apiClient } from '../../api/apiClient';

export type MyVolunteerStatistics = {
  totalRegistered: number;
  eventsAttended: number;
  eventsMissed: number;
  eventsCancelled: number;
  eventsPending: number;
  totalHours: number;
  activityStars: number;
  hoursByMonth: Array<{ month: string; hours: number }>;
  eventsByScope: Array<{ scope: string; scopeLabel: string; count: number }>;
  attendedHistory: Array<{
    eventId: string;
    title: string;
    startDateTime: string;
    location: string;
    scope: string | number;
    scopeLabel: string;
    hours: number;
    rewards: string;
  }>;
};

export async function getMyProfile() {
  const { data } = await apiClient.get('/api/v1/me/profile');
  return data;
}

export async function updateMyProfile(payload: Record<string, unknown>) {
  const { data } = await apiClient.patch('/api/v1/me/profile', payload);
  return data;
}

export async function getMyStatistics(): Promise<MyVolunteerStatistics> {
  const { data } = await apiClient.get('/api/v1/me/statistics');
  return data;
}
