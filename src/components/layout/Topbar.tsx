import React from 'react';
import { Menu, Bell, Shield, Search, Sun, Moon } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { LocaleSwitcher } from '../ui/LocaleSwitcher';

interface TopbarProps {
  collapsed: boolean;
  setCollapsed: (c: boolean) => void;
  onOpenMobile: () => void;
}

function ThemeToggle() {
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);

  return (
    <button
      onClick={toggleTheme}
      title="Theme"
      className="text-[var(--chrome-text-400)] hover:text-[var(--chrome-text-200)] p-1.5 rounded-lg hover:bg-[var(--chrome-bg-800)] transition-all"
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export const Topbar: React.FC<TopbarProps> = ({ collapsed, setCollapsed, onOpenMobile }) => {
  const user = useAuthStore(state => state.user);

  return (
    <header className="h-16 bg-[color-mix(in_srgb,var(--chrome-bg-900)_80%,transparent)] backdrop-blur-md border-b border-[var(--chrome-border-800)] flex items-center justify-between px-4 sm:px-6 sticky top-0 z-20">
      <div className="flex items-center gap-4">
        {/* Desktop collapse toggle — doesn't apply on mobile (drawer is
            either fully open or fully closed there, no icon-only state). */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:block text-[var(--chrome-text-400)] hover:text-[var(--chrome-text-200)] p-1.5 rounded-lg hover:bg-[var(--chrome-bg-800)] transition-all"
        >
          <Menu size={20} />
        </button>
        {/* Mobile drawer opener */}
        <button
          onClick={onOpenMobile}
          aria-label="Open navigation"
          className="lg:hidden text-[var(--chrome-text-400)] hover:text-[var(--chrome-text-200)] p-1.5 rounded-lg hover:bg-[var(--chrome-bg-800)] transition-all"
        >
          <Menu size={20} />
        </button>

        {/* Global Search */}
        <div className="relative max-w-xs hidden sm:block">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-[var(--chrome-text-500)]">
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder="Global search (Ctrl+K)..."
            className="w-64 pl-9 pr-4 py-1.5 bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-lg text-sm text-[var(--chrome-text-300)] placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-all"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <LocaleSwitcher />
        <ThemeToggle />

        {/* Clearance Level */}
        {user && (
          <div className="hidden sm:flex items-center gap-1.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 px-2.5 py-1 rounded-full text-xs font-semibold">
            <Shield size={12} />
            <span>Clearance: {user.clearance}</span>
          </div>
        )}

        {/* Notifications */}
        <button className="relative text-[var(--chrome-text-400)] hover:text-[var(--chrome-text-200)] p-1.5 rounded-lg hover:bg-[var(--chrome-bg-800)] transition-all">
          <Bell size={20} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full animate-ping" />
        </button>

        {/* User Profile */}
        <div className="flex items-center gap-3 pl-3 border-l border-[var(--chrome-border-800)]">
          <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center font-bold text-white shadow-lg text-sm">
            {user?.name.charAt(0) || 'A'}
          </div>
          <div className="hidden md:block text-left">
            <p className="text-sm font-semibold leading-none">{user?.name}</p>
            <span className="text-xxs text-[var(--chrome-text-500)] uppercase font-bold">{user?.role}</span>
          </div>
        </div>
      </div>
    </header>
  );
};
