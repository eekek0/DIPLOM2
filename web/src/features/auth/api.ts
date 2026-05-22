import { apiClient } from '../../api/apiClient';

export type UniversityStudent = {
  studentBookNumber: string;
  email: string;
  fullName: string;
  faculty: string;
  group: string;
  course: number;
};

export async function lookupStudent(studentBookNumber: string): Promise<UniversityStudent> {
  const { data } = await apiClient.get(`/api/v1/university/student-record/${encodeURIComponent(studentBookNumber)}`);
  return data;
}

export async function registerStudent(payload: {
  email: string;
  password: string;
  studentBookNumber: string;
  phone: string;
}) {
  await apiClient.post('/api/v1/auth/register/student', payload);
}

export async function registerEmployee(payload: {
  email: string;
  password: string;
  fullName: string;
  position: string;
  department: string;
  phone: string;
}) {
  await apiClient.post('/api/v1/auth/register/employee', payload);
}

export async function forgotPassword(email: string): Promise<string | null> {
  const { data } = await apiClient.post<{ token?: string }>('/api/v1/auth/forgot-password', { email });
  return data.token ?? null;
}

export async function resetPassword(payload: { email: string; token: string; newPassword: string }) {
  await apiClient.post('/api/v1/auth/reset-password', payload);
}
