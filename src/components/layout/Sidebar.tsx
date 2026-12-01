import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Database,
  BadgeCheck,
  UploadCloud,
  Binary,
  Activity,
  FileSpreadsheet,
  Cpu,
  ShieldAlert,
  LogOut,
  Cctv,
  Crosshair,
  Brain,
  Bell,
  Sparkles,
  Settings as SettingsIcon,
  Bug,
  X
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { authApi } from '../../api/auth';
import { useT } from '../../hooks/useT';

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (c: boolean) => void;
  mobileOpen: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, mobileOpen, onCloseMobile }) => {
  const storeLogout = useAuthStore(state => state.logout);
  const user = useAuthStore(state => state.user);

  // Must hit the backend, not just clear local state: the session cookies
  // are HttpOnly, so only a server-issued Set-Cookie (authApi.logout's POST
  // /auth/logout) can actually clear them — skipping this call would leave
  // the real session cookies live even though the UI shows logged out.
  // Best-effort (authApi.logout already swallows its own errors) so a
  // network hiccup never traps the user unable to log out client-side.
  const logout = async () => {
    await authApi.logout();
    storeLogout();
  };
  const t = useT();

  const menuSections = [
    {
      title: t('nav.section.overview'),
      items: [
        { name: t('nav.dashboard'), path: '/dashboard', icon: LayoutDashboard },
        { name: t('nav.monitoring'), path: '/monitoring', icon: Activity },
        { name: t('nav.operations'), path: '/operations', icon: Activity },
        { name: t('nav.alertCenter'), path: '/alert-center', icon: Bell },
      ],
    },
    {
      title: t('nav.section.management'),
      items: [
        { name: t('nav.users'), path: '/users', icon: Users },
        { name: t('nav.roles'), path: '/roles', icon: ShieldCheck },
        { name: t('nav.auditLogs'), path: '/audit-logs', icon: FileSpreadsheet },
      ],
    },
    {
      title: t('nav.section.data'),
      items: [
        { name: t('nav.dataSources'), path: '/data-sources', icon: Database },
        { name: t('nav.integrations'), path: '/integrations', icon: Database },
        { name: t('nav.dataImport'), path: '/data-import', icon: UploadCloud },
        { name: t('nav.dataQuality'), path: '/data-quality', icon: BadgeCheck },
        { name: t('nav.ontology'), path: '/ontology', icon: Binary },
        { name: t('nav.patterns'), path: '/patterns', icon: Sparkles },
      ],
    },
    {
      title: t('nav.section.operations'),
      items: [
        { name: t('nav.surveillance'), path: '/surveillance', icon: Cctv },
        { name: t('nav.command'), path: '/command', icon: Crosshair },
        { name: t('nav.remoteAgents'), path: '/remote-agents', icon: Cpu },
      ],
    },
    {
      title: t('nav.section.security'),
      items: [
        { name: t('nav.security'), path: '/security', icon: ShieldAlert },
        { name: t('nav.threatIntel'), path: '/threat-intel', icon: Brain },
        { name: t('nav.pentest'), path: '/pentest', icon: Bug },
        { name: t('nav.settings'), path: '/settings', icon: SettingsIcon },
      ],
    },
  ];

  return (
    <aside
      className={`bg-[var(--chrome-bg-900)] border-r border-[var(--chrome-border-800)] transition-all duration-300 flex flex-col h-screen fixed left-0 top-0 z-40 transform ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 w-64 ${collapsed ? 'lg:w-16' : 'lg:w-64'}`}
    >
      {/* Logo Header */}
      <div
        className={`h-16 shrink-0 flex items-center border-b border-[var(--chrome-border-800)] bg-[var(--chrome-bg-900)] ${
          collapsed ? 'lg:justify-center lg:px-2 px-4 justify-between' : 'justify-between px-4'
        }`}
      >
        <div className={`flex items-center gap-3 min-w-0 ${collapsed ? 'lg:justify-center' : ''}`}>
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/30 shrink-0">
            <ShieldCheck size={18} />
          </div>
          <span className={`font-extrabold text-base tracking-wider gradient-text truncate ${collapsed ? 'lg:hidden' : ''}`}>
            KO'Z ADMIN
          </span>
        </div>
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-[var(--chrome-text-400)] hover:text-[var(--chrome-text-200)] hover:bg-[var(--chrome-bg-800)] transition-all"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Navigation List - Scrolls cleanly without overflowing into footer */}
      <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2 space-y-3">
        {menuSections.map((section, sIdx) => (
          <div key={sIdx} className="space-y-1">
            {collapsed ? (
              sIdx > 0 && <div className="border-t border-[var(--chrome-border-800)] my-2 mx-1" />
            ) : (
              <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--chrome-text-500)] font-mono select-none">
                {section.title}
              </div>
            )}
            {section.items.map(item => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  title={collapsed ? item.name : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                      collapsed ? 'lg:justify-center lg:px-2' : ''
                    } ${
                      isActive
                        ? 'bg-blue-600/15 text-blue-400 font-semibold border-l-2 border-blue-500 shadow-sm shadow-blue-500/10'
                        : 'text-[var(--chrome-text-400)] hover:bg-[var(--chrome-bg-800)] hover:text-[var(--chrome-text-200)]'
                    }`
                  }
                >
                  <Icon size={17} className="shrink-0" />
                  <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.name}</span>
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer Info */}
      <div className="shrink-0 p-3 border-t border-[var(--chrome-border-800)] bg-[var(--chrome-bg-900)] space-y-2">
        {user && (
          <div className={`px-2 py-1 ${collapsed ? 'lg:hidden' : ''}`}>
            <p className="text-xs font-semibold truncate text-[var(--chrome-text-200)]">{user.name}</p>
            <p className="text-[11px] text-[var(--chrome-text-500)] truncate capitalize">{user.role}</p>
          </div>
        )}
        <button
          onClick={logout}
          title={collapsed ? t('nav.logout') : undefined}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-[var(--accent-red-soft)] hover:bg-red-950/20 transition-all ${
            collapsed ? 'lg:justify-center lg:px-2' : ''
          }`}
        >
          <LogOut size={16} className="shrink-0" />
          <span className={collapsed ? 'lg:hidden' : ''}>{t('nav.logout')}</span>
        </button>
      </div>
    </aside>
  );
};
