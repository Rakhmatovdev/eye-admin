import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from './router';
import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import { authApi } from './api/auth';

const queryClient = new QueryClient();

// Keeps <html class="light"> in sync with the theme store after mount
// (index.html's inline script already set it pre-hydration to avoid a
// flash; this effect handles later toggles + store rehydration).
function ThemeSync() {
  const theme = useThemeStore((state) => state.theme);
  React.useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
  }, [theme]);
  return null;
}

// Runs once at app start to learn whether a valid session cookie exists —
// there's no token in localStorage to read synchronously anymore (the
// access/refresh tokens are HttpOnly, invisible to JS by design), so
// isAuthenticated can't be known until this resolves. AuthGuard waits on
// hasCheckedSession before deciding to redirect to /login, to avoid a
// flash-redirect for an already-logged-in user. A failing /auth/me here just
// means "not logged in" — the response interceptor's 401 handling
// (api/client.ts) already calls logout() in that case, so this only needs to
// handle the success path.
function SessionBootstrap() {
  React.useEffect(() => {
    let cancelled = false;
    authApi
      .getProfile()
      .then((user) => {
        if (!cancelled) useAuthStore.getState().login(user);
      })
      .catch(() => {
        if (!cancelled) useAuthStore.getState().logout();
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <SessionBootstrap />
      <RouterProvider
        router={router}
        fallbackElement={
          <div className="flex min-h-screen items-center justify-center bg-[var(--bg-main)]" role="status" aria-label="Loading">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--chrome-text-100)] border-t-transparent motion-reduce:animate-none" />
          </div>
        }
      />
    </QueryClientProvider>
  );
}

export default App;
