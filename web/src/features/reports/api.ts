import axios from 'axios';
import { apiClient } from '../../api/apiClient';

export async function getReports() {
  const { data } = await apiClient.get('/api/v1/reports?page=1&pageSize=20');
  return data;
}

export type ReportEventOption = {
  id: string;
  title: string;
  startDateTime: string;
  status: string | number;
};

export async function getReportEvents(): Promise<ReportEventOption[]> {
  const { data } = await apiClient.get('/api/v1/reports/events');
  return data as ReportEventOption[];
}

async function parseApiError(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error) || !(error.response?.data instanceof Blob)) return fallback;
  try {
    const text = await error.response.data.text();
    if (text.trim().startsWith('{')) {
      const json = JSON.parse(text) as { title?: string; detail?: string };
      return json.detail ?? json.title ?? fallback;
    }
    return text || fallback;
  } catch {
    return fallback;
  }
}

export async function generateEventReport(eventId: string, format: 'Excel' | 'Pdf') {
  const formatParam = format === 'Pdf' ? 'Pdf' : 'Excel';
  try {
    const response = await apiClient.post(`/api/v1/reports/event/${eventId}?format=${formatParam}`, null, {
      responseType: 'blob',
    });
    return downloadBlob(response, `report.${format === 'Pdf' ? 'pdf' : 'xlsx'}`);
  } catch (error) {
    throw new Error(await parseApiError(error, 'Не удалось сформировать отчёт'));
  }
}

function downloadBlob(response: { data: Blob; headers: Record<string, unknown> }, fallbackName: string) {
  const contentDisposition = response.headers['content-disposition'] as string | undefined;
  const fileNameMatch = contentDisposition?.match(/filename="?([^"]+)"?/i);
  const fileName = fileNameMatch?.[1] ?? fallbackName;
  const fileUrl = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = fileUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(fileUrl);
  return fileName;
}

export async function generatePeriodReport(start: string, end: string) {
  const response = await apiClient.post(`/api/v1/reports/period?start=${start}&end=${end}`, null, {
    responseType: 'blob',
  });
  return downloadBlob(response, `period-${start}-${end}.xlsx`);
}

export async function downloadReport(reportId: string) {
  const response = await apiClient.get(`/api/v1/reports/${reportId}/download`, { responseType: 'blob' });
  return downloadBlob(response, `report-${reportId}.xlsx`);
}
