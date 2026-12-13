import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Globe2, Layout, Search, Store } from 'lucide-react';
import { SPECIALIZED_AGENTS } from '../data/agents';
import { DEPARTMENT_MAP } from '../data/departments';
import { useGrownexa } from '../context/grownexaStore';
import type { AgentCategory, ImplementationStatus } from '../types/domain';
import { EmptyState } from '../components/ui/StateFeedback';
import { DepartmentBadge, StatusBadge } from '../components/ui/StatusBadge';

export const MarketplacePage: React.FC = () => {
  const { disabledAgentIds } = useGrownexa();
  const [category, setCategory] = useState<'all' | AgentCategory>('all');
  const [status, setStatus] = useState<'all' | ImplementationStatus>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SPECIALIZED_AGENTS.filter((a) => {
      const cat = a.category ?? 'business';
      if (category !== 'all' && cat !== category) return false;
      if (status !== 'all' && a.status !== status) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.capabilities.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [category, status, query]);

  const counts = {
    all: SPECIALIZED_AGENTS.length,
    business: SPECIALIZED_AGENTS.filter((a) => (a.category ?? 'business') === 'business').length,
    webstudio: SPECIALIZED_AGENTS.filter((a) => a.category === 'webstudio').length,
    lingua: SPECIALIZED_AGENTS.filter((a) => a.category === 'lingua').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            GROWNEXA AI Agent Marketplace
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Explore all {SPECIALIZED_AGENTS.length} specialized agents across Business Departments, WebStudio, and Lingua.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All (${counts.all})`, icon: Store },
            { id: 'business', label: `Business (${counts.business})`, icon: Bot },
            { id: 'webstudio', label: `WebStudio (${counts.webstudio})`, icon: Layout },
            { id: 'lingua', label: `Lingua (${counts.lingua})`, icon: Globe2 },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id as 'all' | AgentCategory)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  category === tab.id
                    ? 'border-cyan-400/60 bg-blue-600/20 text-white'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-cyan-400" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search any of the ${SPECIALIZED_AGENTS.length} agents by name, skill, or role...`}
            className="w-full rounded-xl border border-slate-800 bg-slate-900/80 pl-9 pr-3 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as 'all' | ImplementationStatus)}
          className="rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2.5 text-xs text-slate-200"
        >
          <option value="all">All Statuses</option>
          <option value="Demo">Demo</option>
          <option value="In Development">In Development</option>
          <option value="Integration Required">Integration Required</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Agents Found"
          description="Try clearing your search or category filter."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((agent) => {
            const isDisabled = disabledAgentIds.includes(agent.id);
            return (
            <div key={agent.id} className={`glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between ${isDisabled ? 'opacity-70 border-rose-500/30' : ''}`}>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <DepartmentBadge department={DEPARTMENT_MAP[agent.departmentId]} />
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                      {agent.category ?? 'business'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isDisabled && (
                      <span className="rounded-full bg-rose-500/15 border border-rose-500/35 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                        Disabled
                      </span>
                    )}
                    <StatusBadge status={agent.status} />
                  </div>
                </div>
                <h2 className="mt-3 text-sm font-semibold text-white">{agent.name}</h2>
                <p className="text-[11px] text-cyan-300 mt-0.5">{agent.role}</p>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">{agent.description}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                <span className="font-mono text-[10px] text-slate-500">{agent.id}</span>
                <Link
                  to={`/app/agents/${agent.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                >
                  Launch Agent <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
