import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import apiClient, { isAuthEndpoint } from './client';
import { useAuthStore } from '../store/authStore';

// Reach into axios's InterceptorManager internals (a plain `{handlers: []}`
// array — see node_modules/axios/lib/core/InterceptorManager.js) to grab the
// response interceptor registered by client.ts, since it isn't exported
// directly. There's no request interceptor anymore — auth rides on the
// HttpOnly access_token/refresh_token cookies the browser attaches
// automatically (withCredentials: true on the instance), not a header this
// code has to set.
const responseHandler = () => (apiClient.interceptors.response as any).handlers[0];

function makeAxiosError(status: number, config: Record<string, unknown>) {
  return {
    isAxiosError: true,
    response: { status, data: {} },
    config,
    message: `Request failed with status ${status}`,
  };
}

describe('isAuthEndpoint', () => {
  it('is true for the login and refresh endpoints', () => {
    expect(isAuthEndpoint('/v1/auth/login')).toBe(true);
    expect(isAuthEndpoint('http://localhost:8080/api/v1/auth/refresh')).toBe(true);
  });

  it('is false for other endpoints and for an undefined url', () => {
    expect(isAuthEndpoint('/v1/users/me')).toBe(false);
    expect(isAuthEndpoint('/v1/auth/mfa/verify')).toBe(false);
    expect(isAuthEndpoint(undefined)).toBe(false);
  });
});

describe('apiClient response interceptor (401 refresh/retry)', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    useAuthStore.setState({
      user: { id: '1', name: 'A', email: 'a@a.io', role: 'admin', clearance: 'SECRET' } as any,
      isAuthenticated: true,
      hasCheckedSession: true,
    });
    apiClient.defaults.adapter = vi.fn().mockResolvedValue({
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {},
    }) as any;
    // jsdom reports attempted full-page navigation as a console error. The
    // redirect is expected in the logout branches covered below.
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
    vi.restoreAllMocks();
  });

  it('passes non-401 errors through unchanged', async () => {
    const error = makeAxiosError(500, { url: '/v1/users', headers: {} });
    await expect(responseHandler().rejected(error)).rejects.toBe(error);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('logs out without attempting a refresh when the 401 comes from the login endpoint itself', async () => {
    const postSpy = vi.spyOn(axios, 'post');
    const error = makeAxiosError(401, { url: '/v1/auth/login', headers: {} });

    await expect(responseHandler().rejected(error)).rejects.toBe(error);

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('logs out without retrying again when the request has already been retried once', async () => {
    const postSpy = vi.spyOn(axios, 'post');
    const error = makeAxiosError(401, { url: '/v1/widgets', headers: {}, _retry: true });

    await expect(responseHandler().rejected(error)).rejects.toBe(error);

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('silently refreshes the session and retries the original request once on a 401', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: {} } } as any);
    const originalRequest = { url: '/v1/widgets', headers: {} };
    const error = makeAxiosError(401, originalRequest);

    const result = await responseHandler().rejected(error);

    expect(result.data).toEqual({ ok: true });
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('logs out when the refresh call itself fails (e.g. no valid refresh cookie)', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(makeAxiosError(401, { url: '/v1/auth/refresh' }));
    const error = makeAxiosError(401, { url: '/v1/widgets', headers: {} });

    await expect(responseHandler().rejected(error)).rejects.toBe(error);

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('single-flights concurrent 401s into a single refresh call', async () => {
    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: {} } } as any);

    const reqA = { url: '/v1/a', headers: {} };
    const reqB = { url: '/v1/b', headers: {} };

    const [resA, resB] = await Promise.all([
      responseHandler().rejected(makeAxiosError(401, reqA)),
      responseHandler().rejected(makeAxiosError(401, reqB)),
    ]);

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(resA.data).toEqual({ ok: true });
    expect(resB.data).toEqual({ ok: true });
  });

  it.each([500, 503, 429])('keeps the session when refresh returns %s', async (status) => {
    const refreshError = makeAxiosError(status, { url: '/v1/auth/refresh' });
    vi.spyOn(axios, 'post').mockRejectedValue(refreshError);
    await expect(responseHandler().rejected(makeAxiosError(401, { url: '/v1/users' }))).rejects.toBe(refreshError);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('preserves the session on timeout and allows the next request to recover', async () => {
    const timeout = { isAxiosError: true, code: 'ECONNABORTED' };
    const postSpy = vi.spyOn(axios, 'post').mockRejectedValueOnce(timeout).mockResolvedValueOnce({} as any);
    await expect(responseHandler().rejected(makeAxiosError(401, { url: '/v1/users' }))).rejects.toBe(timeout);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(postSpy).toHaveBeenCalledWith(expect.stringContaining('/auth/refresh'), undefined, expect.objectContaining({ timeout: 15000 }));
    await expect(responseHandler().rejected(makeAxiosError(401, { url: '/v1/users' }))).resolves.toMatchObject({ status: 200 });
  });
});
