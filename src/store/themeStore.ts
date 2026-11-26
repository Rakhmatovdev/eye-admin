import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'dark' | 'light';

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

// DOM class mutation deliberately lives outside the store (in App.tsx's
// ThemeSync effect + a pre-hydration inline script in index.html), not
// inside these actions — mirrors frontend/src/store/themeStore.ts exactly,
// so a persisted theme is correctly re-applied on every fresh page load
// (including via router navigation, which doesn't re-run index.html's
// inline script), not just on explicit toggle clicks.
export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set({ theme: get().theme === 'dark' ? 'light' : 'dark' }),
    }),
    { name: 'nexus-theme' }
  )
);
