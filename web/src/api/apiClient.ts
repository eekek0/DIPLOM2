import axios from 'axios';
import { tokenStorage } from './tokens';

export const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:18080';

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  headers: { 'Content-Type': 'application/json' },
});

export function resolveAssetUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (path.startsWith('/api/v1/files/')) return `${apiBaseUrl}${path}`;
  const trimmed = path.replace(/^\/+/, '');
  if (trimmed.startsWith('uploads/')) {
    return `${apiBaseUrl}/${trimmed}`;
  }
  return `${apiBaseUrl}/api/v1/files/${trimmed.split('/').map(encodeURIComponent).join('/')}`;
}

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (!error.response || error.response.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    if (!refreshPromise) {
      refreshPromise = (async () => {
        try {
          const refreshToken = tokenStorage.getRefresh();
          if (!refreshToken) return null;

          const { data } = await axios.post(`${apiBaseUrl}/api/v1/auth/refresh`, { refreshToken });
          tokenStorage.setTokens(data.accessToken, data.refreshToken);
          return data.accessToken as string;
        } catch {
          tokenStorage.clear();
          return null;
        } finally {
          refreshPromise = null;
        }
      })();
    }

    const nextToken = await refreshPromise;
    if (!nextToken) {
      return Promise.reject(error);
    }

    originalRequest.headers.Authorization = `Bearer ${nextToken}`;
    return apiClient(originalRequest);
  }
);
