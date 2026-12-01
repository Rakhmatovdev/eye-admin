import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  // Auto-close the mobile drawer on navigation (matches frontend/'s
  // WorkspaceLayout — clicking a nav link should close the drawer, not
  // leave it covering the page it just navigated to).
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <div className="flex min-h-screen bg-[var(--bg-main)] text-[var(--chrome-text-100)]">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div
        // Two complete class tokens (`lg:pl-16` / `lg:pl-64`), not one built by
        // interpolating `lg:${...}` — Tailwind's build-time scanner only
        // picks up whole literal class names in the source; a name assembled
        // via template-string concatenation is invisible to it, so neither
        // utility was ever generated and this div got zero left padding at
        // `lg:` breakpoints. That left it flush behind the fixed, w-64 (or
        // w-16 collapsed) Sidebar, which — being `position: fixed`+`z-40` —
        // then visually and pointer-wise sat on top of it, silently
        // swallowing clicks on anything in that leftmost strip (found via
        // frontend-admin/e2e/smoke.spec.ts's "Rules tab" test, which
        // deterministically failed with "<aside> intercepts pointer events").
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          collapsed ? 'lg:pl-16' : 'lg:pl-64'
        }`}
      >
        <Topbar collapsed={collapsed} setCollapsed={setCollapsed} onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 overflow-y-auto h-[calc(100vh-64px)]">
          <div className="max-w-7xl mx-auto space-y-6 page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
