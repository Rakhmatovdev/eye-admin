import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Bell, Shield, Search, Sun, Moon } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { useT } from '../../hooks/useT';
import { LocaleSwitcher } from '../ui/LocaleSwitcher';
import type { TKey } from '../../lib/i18n';

interface TopbarProps {
  collapsed: boolean;
  setCollapsed: (c: boolean) => void;
  onOpenMobile: () => void;
}

const QUICK_ROUTES: { path: string; labelKey: TKey; keywords: string }[] = [
  { path: '/dashboard', labelKey: 'nav.dashboard', keywords: 'dashboard bosh sahifa overview' },
  { path: '/monitoring', labelKey: 'nav.monitoring', keywords: 'monitoring metrics slo cpu ram' },
  { path: '/operations', labelKey: 'nav.operations', keywords: 'operations backup restore operatsiya' },
  { path: '/alert-center', labelKey: 'nav.alertCenter', keywords: 'alerts ogohlantirish rules watchlist' },
  { path: '/users', labelKey: 'nav.users', keywords: 'users foydalanuvchilar accounts' },
  { path: '/roles', labelKey: 'nav.roles', keywords: 'roles rbac abac permissions ddm ruxsat' },
  { path: '/audit-logs', labelKey: 'nav.auditLogs', keywords: 'audit logs zanjir sha256 hmac' },
  { path: '/data-sources', labelKey: 'nav.dataSources', keywords: 'data sources manbalar' },
  { path: '/integrations', labelKey: 'nav.integrations', keywords: 'integrations gateways etl iiv soliq kadastr osint' },
  { path: '/data-import', labelKey: 'nav.dataImport', keywords: 'import csv excel mapping' },
  { path: '/data-quality', labelKey: 'nav.dataQuality', keywords: 'quality sifat merge dublikat' },
  { path: '/ontology', labelKey: 'nav.ontology', keywords: 'ontology ontologiya entities' },
  { path: '/patterns', labelKey: 'nav.patterns', keywords: 'patterns ai tahlil' },
  { path: '/surveillance', labelKey: 'nav.surveillance', keywords: 'surveillance kuzatuv camera lpr sensor' },
  { path: '/command', labelKey: 'nav.command', keywords: 'command military cop missions units' },
  { path: '/remote-agents', labelKey: 'nav.remoteAgents', keywords: 'remote agents agentlar' },
  { path: '/security', labelKey: 'nav.security', keywords: 'security siem incidents blocklist vulnerabilities' },
  { path: '/threat-intel', labelKey: 'nav.threatIntel', keywords: 'threat intel ioc' },
  { path: '/pentest', labelKey: 'nav.pentest', keywords: 'pentest owasp whitehat scan kill-chain' },
  { path: '/settings', labelKey: 'nav.settings', keywords: 'settings sozlamalar mfa password sessions' },
];

function ThemeToggle() {
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);

  return (
    <button
      onClick={toggleTheme}
      title={theme === 'dark' ? "Yorug' rejim" : "Qorong'i rejim"}
      aria-label={theme === 'dark' ? "Yorug' rejimga o'tish" : "Qorong'i rejimga o'tish"}
      className="text-[var(--chrome-text-400)] hover:text-[var(--chrome-text-200)] p-1.5 rounded-lg hover:bg-[var(--chrome-bg-800)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-all"
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export const Topbar: React.FC<TopbarProps> = ({ collapsed, setCollapsed, onOpenMobile }) => {
  const user = useAuthStore(state => state.user);
  const navigate = useNavigate();
  const t = useT();
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
        searchRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_ROUTES.slice(0, 6);
    return QUICK_ROUTES.filter((r) => {
      const label = t(r.labelKey).toLowerCase();
      return label.includes(q) || r.keywords.includes(q) || r.path.includes(q);
    }).slice(0, 8);
  }, [query, t]);

  const jumpTo = (path: string) => {
    setQuery('');
    setOpen(false);
    navigate(path);
  };

  return (
    <header className="h-16 bg-[color-mix(in_srgb,var(--chrome-bg-900)_80%,transparent)] backdrop-blur-md border-b border-[var(--chrome-border-800)] flex items-center justify-between px-4 sm:px-6 sticky top-0 z-20">
      <div className="flex items-center gap-4">
        <button
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Yon panelni kengaytirish' : "Yon panelni yig'ish"}
          title={collapsed ? 'Yon panelni kengaytirish' : "Yon panelni yig'ish"}
          className="hidden lg:block text-[var(--chrome-text-400)] hover:text-[var(--chrome-text-200)] p-1.5 rounded-lg hover:bg-[var(--chrome-bg-800)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-all"
        >
          <Menu size={20} />
        </button>
        <button
          onClick={onOpenMobile}
          aria-label="Open navigation"
          className="lg:hidden text-[var(--chrome-text-400)] hover:text-[var(--chrome-text-200)] p-1.5 rounded-lg hover:bg-[var(--chrome-bg-800)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-all"
        >
          <Menu size={20} />
        </button>

        {/* Quick Route Search (Ctrl+K) */}
        <div className="relative max-w-xs hidden sm:block">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-[var(--chrome-text-500)]">
            <Search size={16} />
          </span>
          <input
            ref={searchRef}
            type="search"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches.length > 0) {
                e.preventDefault();
                jumpTo(matches[0].path);
              }
            }}
            aria-label="Tezkor bo'lim qidiruvi (Ctrl+K)"
            placeholder="Tezkor o'tish (Ctrl+K)..."
            className="w-64 pl-9 pr-4 py-1.5 bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-lg text-sm text-[var(--chrome-text-300)] placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-all"
          />
          {open && matches.length > 0 && (
            <div
              role="listbox"
              aria-label="Bo'limlar ro'yxati"
              className="absolute left-0 mt-1.5 w-72 rounded-xl border border-[var(--chrome-border-800)] bg-[var(--chrome-bg-950)] shadow-2xl py-1.5 z-50"
            >
              {matches.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    jumpTo(item.path);
                  }}
                  className="w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-[var(--chrome-bg-800)] text-[var(--chrome-text-200)] transition-colors"
                >
                  <span className="font-medium">{t(item.labelKey)}</span>
                  <span className="font-mono text-[10px] text-[var(--chrome-text-500)]">{item.path}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <LocaleSwitcher />
        <ThemeToggle />

        {/* Clearance Level */}
        {user && (
          <div className="hidden sm:flex items-center gap-1.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 px-2.5 py-1 rounded-full text-xs font-semibold">
            <Shield size={12} />
            <span>{t('settings.clearance')}: {user.clearance}</span>
          </div>
        )}

        {/* Alert Center shortcut */}
        <button
          onClick={() => navigate('/alert-center')}
          aria-label={t('nav.alertCenter')}
          title={t('nav.alertCenter')}
          className="relative text-[var(--chrome-text-400)] hover:text-[var(--chrome-text-200)] p-1.5 rounded-lg hover:bg-[var(--chrome-bg-800)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-all"
        >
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
