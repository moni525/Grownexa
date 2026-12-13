import React, { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  ChevronRight,
  Cpu,
  CreditCard,
  Database,
  GitBranch,
  Globe2,
  Layout,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Palette,
  Search,
  Settings,
  Shield,
  Store,
  User,
  X,
} from 'lucide-react';
import { SPECIALIZED_AGENTS } from '../../data/agents';
import { DEPARTMENT_MAP } from '../../data/departments';
import { GLOBAL_LANGUAGES, getUiLabels } from '../../data/linguaCatalog';
import { useGrownexa } from '../../context/grownexaStore';
import { BrandLogo } from '../ui/BrandLogo';
import { ErrorState } from '../ui/StateFeedback';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
}

export const AppShell: React.FC = () => {
  const {
    user,
    organization,
    agentMode,
    backendOnline,
    gatewayHealth,
    syncError,
    clearSyncError,
    approvals,
    notifications,
    markAllNotificationsRead,
    updateLanguagePreference,
    logout,
  } = useGrownexa();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const pendingCount = approvals.filter((a) => a.status === 'pending').length;
  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const labels = getUiLabels(organization.languageTag);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return SPECIALIZED_AGENTS.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        DEPARTMENT_MAP[a.departmentId].shortName.toLowerCase().includes(q),
    ).slice(0, 7);
  }, [searchQuery]);

  const navGroups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: 'Command & AI',
      items: [
        { to: '/app/dashboard', label: labels.dashboard, icon: LayoutDashboard },
        { to: '/app/departments', label: labels.departments, icon: Building2, badge: '10' },
        { to: '/app/marketplace', label: labels.marketplace, icon: Store, badge: SPECIALIZED_AGENTS.length },
        { to: '/app/orchestration', label: labels.orchestration, icon: Network },
      ],
    },
    {
      title: 'Operations & Data',
      items: [
        { to: '/app/datasets', label: labels.datasets, icon: Database },
        { to: '/app/workflows', label: labels.workflows, icon: GitBranch },
        {
          to: '/app/approvals',
          label: labels.approvals,
          icon: CheckSquare,
          badge: pendingCount > 0 ? pendingCount : undefined,
        },
        { to: '/app/analytics', label: labels.analytics, icon: BarChart3 },
      ],
    },
    {
      title: 'Studios & Global',
      items: [
        { to: '/app/webstudio', label: labels.webstudio, icon: Layout },
        { to: '/app/brand-studio', label: labels.brandStudio, icon: Palette },
        { to: '/app/website-analytics', label: 'Website Analytics', icon: Activity },
        { to: '/app/lingua', label: labels.lingua, icon: Globe2 },
      ],
    },
    {
      title: 'Governance & Account',
      items: [
        {
          to: '/app/notifications',
          label: labels.notifications,
          icon: Bell,
          badge: unreadNotifs > 0 ? unreadNotifs : undefined,
        },
        { to: '/app/billing', label: labels.billing, icon: CreditCard },
        { to: '/app/admin', label: labels.admin, icon: Shield },
        { to: '/app/profile', label: labels.profile, icon: User },
        { to: '/app/settings', label: labels.settings, icon: Settings },
      ],
    },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#060A18] border-r border-slate-800/80 px-3.5 py-4 overflow-y-auto">
      <div>
        <div className="px-2 pb-4 flex items-center justify-between">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            <BrandLogo size="md" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Organization badge */}
        <div className="mb-4 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white truncate">
              {organization.name}
            </span>
            <span className="rounded bg-violet-500/15 border border-violet-500/30 px-1.5 py-0.5 text-[10px] font-medium text-violet-300">
              {organization.plan}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400 truncate">
            {organization.businessModel} • {organization.countryCode} ({organization.currency})
          </p>
        </div>

        {/* Navigation Groups */}
        <nav className="space-y-4">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between rounded-xl px-3 py-1.5 text-[12.5px] font-medium transition ${
                          isActive
                            ? 'bg-gradient-to-r from-blue-600/25 via-indigo-600/20 to-cyan-500/10 text-white border border-blue-500/35 shadow-sm'
                            : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
                        }`
                      }
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 text-cyan-400/90 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Integration & User Status */}
      <div className="space-y-2.5 pt-3 mt-4 border-t border-slate-800/80">
        <div className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-2.5 text-[11px]">
          <div className="flex items-center justify-between text-slate-300 font-medium">
            <span className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
              Engine
            </span>
            <span
              className={
                agentMode === 'remote' && gatewayHealth?.upstreamReachable
                  ? 'text-emerald-300'
                  : agentMode === 'remote'
                    ? 'text-amber-300'
                    : 'text-cyan-300'
              }
            >
              {agentMode === 'remote' && gatewayHealth?.upstreamReachable
                ? 'Python ML (:8001)'
                : agentMode === 'remote'
                  ? 'Gateway Offline'
                  : 'Rule/Mock Engine'}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-slate-400">
            <span>API Server</span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  backendOnline ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {backendOnline ? 'Connected' : 'Offline'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl px-2 py-1">
          <Link to="/app/profile" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-xs font-bold text-white">
              {user?.avatarInitials ?? 'GN'}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                {user?.fullName ?? 'Demo Founder'}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {user?.role ?? 'Owner'}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-300 transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050814] text-slate-100 flex">
      <aside className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#050814]/85 backdrop-blur-xl px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 max-w-xl">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:text-white"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Jump to any of the ${SPECIALIZED_AGENTS.length} specialized agents...`}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/75 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/60 focus:outline-none"
                />
                {searchResults.length > 0 && (
                  <div className="absolute left-0 right-0 mt-2 rounded-xl border border-slate-700/80 bg-[#0B1228] shadow-2xl overflow-hidden z-50">
                    {searchResults.map((agent) => (
                      <button
                        key={agent.id}
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          navigate(`/app/agents/${agent.id}`);
                        }}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-slate-800/80 transition border-b border-slate-800/60 last:border-b-0"
                      >
                        <div>
                          <p className="text-xs font-medium text-white">{agent.name}</p>
                          <p className="text-[11px] text-slate-400">
                            {DEPARTMENT_MAP[agent.departmentId].shortName} • {agent.role}
                          </p>
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Quick Global Language Switcher */}
              <select
                value={organization.languageTag}
                onChange={(e) => {
                  const found = GLOBAL_LANGUAGES.find((l) => l.bcp47 === e.target.value);
                  if (found) {
                    void updateLanguagePreference(found.bcp47, found.englishName).catch(() => {});
                  }
                }}
                aria-label="Global Language Selector"
                className="hidden sm:block rounded-xl border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                {GLOBAL_LANGUAGES.filter((l) => l.uiTranslated).map((l) => (
                  <option key={l.bcp47} value={l.bcp47}>
                    {l.nativeName} ({l.bcp47})
                  </option>
                ))}
              </select>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative rounded-xl border border-slate-800 bg-slate-900/75 p-2 text-slate-300 hover:border-slate-700 hover:text-white transition"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotifs > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-cyan-500 text-[10px] font-bold text-slate-950">
                      {unreadNotifs}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-700/80 bg-[#0B1228] p-3 shadow-2xl z-50">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                      <Link
                        to="/app/notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs font-semibold text-white hover:text-cyan-300"
                      >
                        Notifications →
                      </Link>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] text-cyan-400 hover:text-cyan-300"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="mt-2 max-h-64 overflow-y-auto space-y-2">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={`w-full rounded-xl p-2.5 text-left transition ${
                            n.read
                              ? 'bg-slate-900/40 text-slate-400'
                              : 'bg-blue-500/10 border border-blue-500/20 text-slate-200'
                          }`}
                        >
                          <p className="text-xs font-semibold">{n.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                            {n.message}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-4">
          {syncError && (
            <ErrorState
              title="Backend Sync Notice"
              message={syncError}
              onRetry={clearSyncError}
            />
          )}
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
};
