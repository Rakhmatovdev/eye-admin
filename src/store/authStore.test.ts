import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from './authStore';
import type { AuthUser } from '../types';

const user: AuthUser = {
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@platform.io',
  role: 'admin',
  clearance: 'SECRET',
};

const INITIAL_STATE = {
  user: null,
  isAuthenticated: false,
  hasCheckedSession: false,
  isLoading: false,
  mfaRequired: false,
  mfaToken: null,
};

describe('authStore', () => {
  beforeEach(() => {
    useAuthStore.setState(INITIAL_STATE);
  });

  it('login() establishes an authenticated session — no client-visible token, the backend sets that as an HttpOnly cookie', () => {
    useAuthStore.getState().login(user);

    const state = useAuthStore.getState();
    expect(state.user).toEqual(user);
    expect(state.isAuthenticated).toBe(true);
    expect(state.hasCheckedSession).toBe(true);
    expect(state.mfaRequired).toBe(false);
  });

  it('logout() clears the session back to its initial state, but marks the session as checked', () => {
    useAuthStore.getState().login(user);
    useAuthStore.getState().logout();

    expect(useAuthStore.getState()).toMatchObject({ ...INITIAL_STATE, hasCheckedSession: true });
  });

  it('setMfaRequired() stores the mfa flag and token, and clears the token when disabled', () => {
    useAuthStore.getState().setMfaRequired(true, 'mfa-session-tok');
    expect(useAuthStore.getState()).toMatchObject({ mfaRequired: true, mfaToken: 'mfa-session-tok' });

    useAuthStore.getState().setMfaRequired(false);
    expect(useAuthStore.getState()).toMatchObject({ mfaRequired: false, mfaToken: null });
  });

  it('updateUser() merges partial updates into the existing user, and no-ops when logged out', () => {
    useAuthStore.getState().login(user);
    useAuthStore.getState().updateUser({ mfaEnabled: true });
    expect(useAuthStore.getState().user).toEqual({ ...user, mfaEnabled: true });

    useAuthStore.getState().logout();
    useAuthStore.getState().updateUser({ mfaEnabled: true });
    expect(useAuthStore.getState().user).toBeNull();
  });
});
