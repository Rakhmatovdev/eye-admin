import axios from 'axios';
import type { AxiosRequestConfig } from 'axios';
import { useAuthStore } from '../store/authStore';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

// Auth rides on the HttpOnly access_token/refresh_token cookies the backend
// sets on login/refresh (see backend's internal/auth/handler.go).
// withCredentials is what makes the browser actually attach/accept them on
// this cross-origin call (this panel calls the API directly, no proxy).
export const apiClient = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

export function apiErrorMessage(error: unknown, fallback = 'Request failed'): string {
  if (axios.isAxiosError(error)) {
    const message=error.response?.data?.error?.message || error.message || fallback;
    const requestID=error.response?.headers?.['x-request-id'];
    return typeof requestID==='string' && /^[A-Za-z0-9_-]{1,100}$/.test(requestID)?message+' · Request ID: '+requestID:message;
  }
  return error instanceof Error ? error.message : fallback;
}

type RetriableConfig = AxiosRequestConfig & { _retry?: boolean };

// Endpoints that must never trigger (or be retried through) a silent refresh —
// a 401 on these means the credentials/refresh token themselves are invalid.
export function isAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return (
    url.includes('/v1/auth/refresh') ||
    url.includes('/v1/auth/login') ||
    url.includes('/v1/auth/forgot-password') ||
    url.includes('/v1/auth/reset-password')
  );
}

// Single-flight refresh: concurrent 401s share one in-flight `/auth/refresh`
// call instead of each firing their own.
let refreshPromise: Promise<void> | null = null;

async function performRefresh(): Promise<void> {
    // No body, no response tokens to read — the browser sends the
    // refresh_token cookie automatically (scoped to Path=/api/v1/auth) and
    // the backend responds with fresh Set-Cookie headers for both cookies.
    // Plain axios (not apiClient) — avoids re-entering the response
    // interceptor below.
    await axios.post(`${API_URL}/api/v1/auth/refresh`, undefined, { withCredentials: true, timeout: 15000 });
}

function getRefreshedSession(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

function redirectToLogin() {
  useAuthStore.getState().logout();
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

// Response interceptor — silent refresh on 401, single-retry, then logout.
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as RetriableConfig | undefined;
    const status = error.response?.status;

    if (status !== 401) {
      return Promise.reject(error);
    }

    // Not retriable (no config), already retried once, or the failing call
    // *was* the login/refresh call itself — nothing left to do but log out.
    if (!originalRequest || originalRequest._retry || isAuthEndpoint(originalRequest.url)) {
      redirectToLogin();
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    try {
      await getRefreshedSession();
    } catch (refreshError) {
      if (axios.isAxiosError(refreshError) && refreshError.response?.status === 401) {
        redirectToLogin();
        return Promise.reject(error);
      }
      return Promise.reject(refreshError);
    }
    return apiClient(originalRequest);
  }
);

export default apiClient;
