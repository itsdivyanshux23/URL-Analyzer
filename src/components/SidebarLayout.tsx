import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  GraduationCap,
  History,
  Layers,
  LayoutDashboard,
  Menu,
  Search,
  Shield,
  X,
} from 'lucide-react';

export type AppTab = 'dashboard' | 'inspector' | 'batch' | 'history' | 'learn' | 'practice';

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  section: 'Analysis' | 'Awareness';
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', section: 'Analysis', Icon: LayoutDashboard },
  { id: 'inspector', label: 'URL Inspector', section: 'Analysis', Icon: Search },
  { id: 'batch', label: 'Batch Scan', section: 'Analysis', Icon: Layers },
  { id: 'history', label: 'Scan History', section: 'Analysis', Icon: History },
  { id: 'learn', label: 'Learning Hub', section: 'Awareness', Icon: BookOpen },
  { id: 'practice', label: 'Practice Lab', section: 'Awareness', Icon: GraduationCap },
];

const VIEW_TITLES: Record<AppTab, string> = {
  dashboard: 'Dashboard',
  inspector: 'URL Inspector',
  batch: 'Batch Scan',
  history: 'Scan History',
  learn: 'Learning Hub',
  practice: 'Practice Lab',
};

interface SidebarLayoutProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onQuickScanClick: () => void;
  historyCount: number;
  children: ReactNode;
}

export function SidebarLayout({
  activeTab,
  onSelectTab,
  onQuickScanClick,
  historyCount,
  children,
}: SidebarLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (tab: AppTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  const renderNavContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand mark */}
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-800/90 px-5">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600/20 border border-blue-500/30 text-blue-400">
          <Shield className="h-4 w-4" aria-hidden="true" />
        </div>
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="font-display text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          LinkLens
        </button>
      </div>

      {/* Navigation groups */}
      <nav aria-label="Sidebar navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {(['Analysis', 'Awareness'] as const).map((group) => (
          <div key={group} className="space-y-1">
            <div className="px-3 pb-1.5 text-[11px] font-medium tracking-wider text-slate-500 uppercase">
              {group}
            </div>
            {NAV_ITEMS.filter((item) => item.section === group).map((item) => {
              const isActive = activeTab === item.id;
              const ItemIcon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
                    isActive
                      ? 'bg-blue-600/15 text-blue-300'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <ItemIcon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-500'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'history' && historyCount > 0 && (
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {historyCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Quiet local privacy notice */}
      <div className="border-t border-slate-800/90 px-5 py-4 text-xs leading-relaxed text-slate-500">
        Offline heuristic engine. Submitted URLs are never visited.
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 lg:flex">
      {/* Desktop fixed left sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-60 lg:flex-col border-r border-slate-800/90 bg-[#0C1220]">
        {renderNavContent()}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs cursor-pointer"
          />
          <aside className="fixed inset-y-0 left-0 flex w-64 flex-col border-r border-slate-800 bg-[#0C1220] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-3 rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {renderNavContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-60">
        {/* Top bar contract: breadcrumb on left, 1 primary action on right */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#090D16]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-semibold text-slate-400 whitespace-nowrap shrink-0">
                LinkLens
              </span>
              <span className="text-slate-600" aria-hidden="true">/</span>
              <span className="font-medium text-slate-100 truncate">
                {VIEW_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onQuickScanClick}
            className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
          >
            New Scan
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>

        <footer className="border-t border-slate-800/80 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span>LinkLens Phishing URL Security Analyzer</span>
            <span>Client-side analysis · Local storage history · PDF &amp; CSV reporting</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
