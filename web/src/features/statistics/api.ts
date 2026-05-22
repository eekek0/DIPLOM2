import { apiClient } from '../../api/apiClient';

export async function getDashboard() { return (await apiClient.get('/api/v1/statistics/dashboard')).data; }
export async function getActivity() { return (await apiClient.get('/api/v1/statistics/activity')).data; }
export async function getByFaculty() { return (await apiClient.get('/api/v1/statistics/by-faculty')).data; }
export async function getTopVolunteers() { return (await apiClient.get('/api/v1/statistics/top-volunteers')).data; }
export async function getTopEvents() { return (await apiClient.get('/api/v1/statistics/top-events')).data; }
export async function getParticipationStatus() { return (await apiClient.get('/api/v1/statistics/participation-status')).data; }
export async function getEventsTrend() { return (await apiClient.get('/api/v1/statistics/events-trend')).data; }
export async function getDonationsProgress() { return (await apiClient.get('/api/v1/statistics/donations-progress')).data; }
export async function getEventsByStatus() { return (await apiClient.get('/api/v1/statistics/events-by-status')).data; }
export async function getCampaignsByType() { return (await apiClient.get('/api/v1/statistics/campaigns-by-type')).data; }
export async function getVolunteerHours() { return (await apiClient.get('/api/v1/statistics/volunteer-hours')).data; }
export async function getAttendanceOverview() { return (await apiClient.get('/api/v1/statistics/attendance-overview')).data; }
