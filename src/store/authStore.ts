import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthUser } from '../types';

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  // True once the app-start session bootstrap (GET /auth/me) has resolved,
  // one way or the other. AuthGuard waits on this before deciding to redirect
  // to /login, since — unlike the old token-in-localStorage design — there's
  // no way to know synchronously whether a valid session cookie exists (it's
  // HttpOnly, invisible to JS).
  hasCheckedSession: boolean;
  isLoading: boolean;
  mfaRequired: boolean;
  mfaToken: string | null;
  login: (user: AuthUser) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
  setMfaRequired: (required: boolean, mfaToken?: string) => void;
  updateUser: (updates: Partial<AuthUser>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      hasCheckedSession: false,
      isLoading: false,
      mfaRequired: false,
      mfaToken: null,

      login: (user) =>
        set({
          user,
          isAuthenticated: true,
          hasCheckedSession: true,
          isLoading: false,
          mfaRequired: false,
          mfaToken: null,
        }),

      logout: () =>
        set({
          user: null,
          isAuthenticated: false,
          hasCheckedSession: true,
          isLoading: false,
          mfaRequired: false,
          mfaToken: null,
        }),

      setLoading: (loading) => set({ isLoading: loading }),

      setMfaRequired: (required, mfaToken) =>
        set({ mfaRequired: required, mfaToken: mfaToken || null }),

      updateUser: (updates) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...updates } : null,
        })),
    }),
    {
      name: 'nexus-auth',
      // Only the user is persisted, purely as a display cache (show the
      // cached name/role while the session bootstrap is in flight) — never
      // trusted for isAuthenticated. hasCheckedSession is deliberately NOT
      // persisted either: it must start false on every fresh load so the
      // bootstrap always re-verifies against the real (HttpOnly-cookie-backed)
      // session rather than trusting a stale cached "true".
      partialize: (state) => ({
        user: state.user,
      }),
    }
  )
);
