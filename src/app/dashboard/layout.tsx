'use client';

import { ReactNode, useState, useEffect, useSyncExternalStore, Suspense } from 'react';
import Sidebar from './Sidebar';
import DashboardTopBar from '@/app/ui/dashboard/DashboardTopBar';
import GlobalSearchModal from '@/app/ui/dashboard/GlobalSearchModal';
import Link from 'next/link';
import { Menu, Search, Store } from 'lucide-react';

const SIDEBAR_STORAGE_KEY = 'ingco_sidebar_collapsed';
const sidebarListeners = new Set<() => void>();

function subscribeSidebarState(listener: () => void) {
  sidebarListeners.add(listener);
  window.addEventListener('storage', listener);
  window.addEventListener('resize', listener);
  return () => {
    sidebarListeners.delete(listener);
    window.removeEventListener('storage', listener);
    window.removeEventListener('resize', listener);
  };
}

function getSidebarCollapsedSnapshot(): boolean {
  try {
    const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved !== null) {
      return saved === 'true';
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
  return window.innerWidth < 1024;
}

function getSidebarCollapsedServerSnapshot(): boolean {
  return false;
}

const Layout = ({ children }: { children: ReactNode }) => {
  const isCollapsed = useSyncExternalStore(
    subscribeSidebarState,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot,
  );

  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const toggleCollapse = () => {
    const next = !isCollapsed;
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage write errors in restricted browsing contexts
    }
    sidebarListeners.forEach((listener) => listener());
  };

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsMobileOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="bg-dashboard-bg flex min-h-screen flex-col font-sans text-neutral-900 md:flex-row">
      {/* Mobile Top Header */}
      <header className="bg-sidebar-dark sticky top-0 z-30 flex items-center justify-between border-b border-white/10 px-4 py-3 text-white shadow-md md:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            className="hover:bg-sidebar-hover rounded-lg p-2 text-neutral-200 transition-colors focus:outline-none"
            aria-label="Відкрити меню"
          >
            <Menu size={24} />
          </button>
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="text-lg font-bold tracking-wider text-white">INGCO</span>
            <span className="rounded border border-amber-500/30 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold tracking-widest text-amber-400 uppercase">
              CRM
            </span>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="hover:bg-sidebar-hover rounded-lg p-2 text-neutral-200 transition-colors focus:outline-none"
            aria-label="Глобальний пошук по CRM"
          >
            <Search size={18} />
          </button>
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-neutral-300 transition-colors hover:bg-white/20 hover:text-white"
          >
            <Store size={15} />
            <span>На сайт</span>
          </Link>
        </div>
      </header>

      {/* Mobile Drawer (Off-Canvas Overlay) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setIsMobileOpen(false)}
          />
          {/* Drawer Container */}
          <div className="bg-sidebar-dark relative z-50 h-full w-72 max-w-[85vw] shadow-2xl transition-transform duration-300 ease-out">
            <Sidebar
              isCollapsed={false}
              onToggleCollapse={toggleCollapse}
              isMobileOpen={isMobileOpen}
              onMobileClose={() => setIsMobileOpen(false)}
              isMobileDrawer
            />
          </div>
        </div>
      )}

      {/* Desktop & Tablet Sidebar Container */}
      <div className="sticky top-0 z-20 hidden h-screen shrink-0 md:block">
        <Sidebar isCollapsed={isCollapsed} onToggleCollapse={toggleCollapse} />
      </div>

      {/* Main Content Area */}
      <main className="w-full min-w-0 flex-1 overflow-x-hidden px-4 py-6 sm:px-6 md:px-8 md:py-6 lg:px-10 lg:py-8">
        <DashboardTopBar onOpenSearch={() => setIsSearchOpen(true)} />
        <Suspense fallback={null}>{children}</Suspense>
      </main>

      <GlobalSearchModal open={isSearchOpen} onOpenChange={setIsSearchOpen} />
    </div>
  );
};

export default Layout;
