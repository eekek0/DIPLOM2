import type { ReactNode } from 'react';
import { createContext, useContext, useMemo, useState } from 'react';
import { apiClient } from '../api/apiClient';
import { tokenStorage } from '../api/tokens';
import { queryClient } from '../app/queryClient';

export type AppRole = 'Volunteer' | 'VolunteerLeader' | 'AcademicSupervisor' | 'Administrator';

type AuthContextValue = {
  isAuthenticated: boolean;
  roles: AppRole[];
  userId: string | null;
  hasAnyRole: (...roles: AppRole[]) => boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function decodeTokenRoles(token: string | null): AppRole[] {
  if (!token) return [];

  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return [];

    const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
    const payloadJson = atob(padded);
    const payload = JSON.parse(payloadJson) as Record<string, unknown>;

    const fromRole = payload.role;
    const fromRoles = payload.roles;
    const fromClaimTypesRole = payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'];

    const allValues = [fromRole, fromRoles, fromClaimTypesRole].flatMap((value) => {
      if (Array.isArray(value)) return value;
      if (typeof value === 'string') return [value];
      return [];
    });

    const allowedRoles: AppRole[] = ['Volunteer', 'VolunteerLeader', 'AcademicSupervisor', 'Administrator'];
    return allValues.filter((role): role is AppRole => allowedRoles.includes(role as AppRole));
  } catch {
    return [];
  }
}

function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return true;
    const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (!payload.exp) return false;
    return Date.now() / 1000 >= payload.exp - 30;
  } catch {
    return true;
  }
}

function decodeUserId(token: string | null): string | null {
  if (!token) return null;
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return null;
    const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
    const payloadJson = atob(padded);
    const payload = JSON.parse(payloadJson) as Record<string, unknown>;

    const fromSub = payload.sub;
    const fromNameId = payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'];
    if (typeof fromSub === 'string' && fromSub.length > 0) return fromSub;
    if (typeof fromNameId === 'string' && fromNameId.length > 0) return fromNameId;
    return null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const storedToken = tokenStorage.getAccess();
  const initialToken = storedToken && !isTokenExpired(storedToken) ? storedToken : null;
  if (storedToken && !initialToken) tokenStorage.clear();

  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(initialToken));
  const [roles, setRoles] = useState<AppRole[]>(decodeTokenRoles(initialToken));
  const [userId, setUserId] = useState<string | null>(decodeUserId(initialToken));

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated,
      roles,
      userId,
      hasAnyRole: (...requiredRoles) => roles.some((role) => requiredRoles.includes(role)),
      login: async (email: string, password: string) => {
        const { data } = await apiClient.post('/api/v1/auth/login', { email, password });
        tokenStorage.setTokens(data.accessToken, data.refreshToken);
        queryClient.clear();
        setIsAuthenticated(true);
        setRoles(decodeTokenRoles(data.accessToken));
        setUserId(decodeUserId(data.accessToken));
      },
      logout: async () => {
        const refreshToken = tokenStorage.getRefresh();
        if (refreshToken) {
          try {
            await apiClient.post('/api/v1/auth/logout', { refreshToken });
          } catch {
            // Ignore network failures on logout and clear local session anyway.
          }
        }
        tokenStorage.clear();
        queryClient.clear();
        setIsAuthenticated(false);
        setRoles([]);
        setUserId(null);
      },
    }),
    [isAuthenticated, roles, userId]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}

