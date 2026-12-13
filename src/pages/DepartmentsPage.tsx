import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { SPECIALIZED_AGENTS } from '../data/agents';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../data/departments';
import { useGrownexa } from '../context/grownexaStore';
import type { DepartmentId, ImplementationStatus } from '../types/domain';
import { EmptyState } from '../components/ui/StateFeedback';
import { DepartmentBadge, StatusBadge } from '../components/ui/StatusBadge';

export const DepartmentsPage: React.FC = () => {
  const { disabledAgentIds } = useGrownexa();
  const [activeDept, setActiveDept] = useState<'all' | DepartmentId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ImplementationStatus>('all');
  const [query, setQuery] = useState('');

  const selectedDepartment =
    activeDept === 'all' ? null : DEPARTMENT_MAP[activeDept];

  const filteredAgents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SPECIALIZED_AGENTS.filter((agent) => {
      if (activeDept !== 'all' && agent.departmentId !== activeDept) return false;
      if (statusFilter !== 'all' && agent.status !== statusFilter) return false;
      if (!q) return true;
      return (
        agent.name.toLowerCase().includes(q) ||
        agent.role.toLowerCase().includes(q) ||
        agent.description.toLowerCase().includes(q) ||
        agent.capabilities.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [activeDept, statusFilter, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            AI Department Directory
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Browse all 10 business departments and {SPECIALIZED_AGENTS.length} specialized AI
            agent workspaces.
          </p>
        </div>
        <div className="text-xs font-mono text-cyan-300">
          Showing {filteredAgents.length} of {SPECIALIZED_AGENTS.length} workspaces
        </div>
      </div>

      {/* 10 Department Selector Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <button
          type="button"
          onClick={() => setActiveDept('all')}
          className={`rounded-xl border p-3 text-left transition ${
            activeDept === 'all'
              ? 'border-cyan-400/60 bg-gradient-to-br from-blue-600/25 to-violet-600/20 text-white'
              : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
          }`}
        >
          <p className="text-xs font-semibold">All Departments</p>
          <p className="mt-0.5 text-[11px] text-slate-400">{SPECIALIZED_AGENTS.length} agents</p>
        </button>

        {DEPARTMENTS.map((dept) => {
          const count = SPECIALIZED_AGENTS.filter(
            (a) => a.departmentId === dept.id,
          ).length;
          const isSelected = activeDept === dept.id;
          return (
            <button
              key={dept.id}
              type="button"
              onClick={() => setActiveDept(dept.id)}
              className={`rounded-xl border p-3 text-left transition ${
                isSelected
                  ? 'border-cyan-400/60 bg-gradient-to-br from-blue-600/25 to-violet-600/20 text-white'
                  : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <p className="text-xs font-semibold truncate">{dept.shortName}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {count} agents • {dept.leadMetricValue}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Department Overview Banner */}
      {selectedDepartment && (
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-white">{selectedDepartment.name}</h2>
                <DepartmentBadge department={selectedDepartment} />
              </div>
              <p className="mt-1 text-xs text-slate-300">{selectedDepartment.description}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {selectedDepartment.datasetCategories.map((cat) => (
                  <span
                    key={cat}
                    className="rounded-md bg-slate-800/80 border border-slate-700/70 px-2 py-0.5 text-[10px] text-slate-300"
                  >
                    Dataset: {cat}
                  </span>
                ))}
              </div>
            </div>
            <div className="shrink-0 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-right">
              <p className="text-[11px] text-slate-400">{selectedDepartment.leadMetricLabel}</p>
              <p className="text-lg font-bold text-cyan-300 font-mono">
                {selectedDepartment.leadMetricValue}
              </p>
            </div>
          </div>
          {selectedDepartment.oversightNotice && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
              <span>{selectedDepartment.oversightNotice}</span>
            </div>
          )}
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by agent name, capability, or role..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900/80 pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | ImplementationStatus)}
          className="rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="Demo">Demo</option>
          <option value="In Development">In Development</option>
          <option value="Integration Required">Integration Required</option>
        </select>
      </div>

      {/* Agent Cards Grid */}
      {filteredAgents.length === 0 ? (
        <EmptyState
          title="No Matching Specialized Agents"
          description="Try clearing your search filter or selecting another department."
          action={
            <button
              type="button"
              onClick={() => {
                setActiveDept('all');
                setStatusFilter('all');
                setQuery('');
              }}
              className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
            >
              Reset All Filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAgents.map((agent) => {
            const dept = DEPARTMENT_MAP[agent.departmentId];
            const isDisabled = disabledAgentIds.includes(agent.id);
            return (
              <div
                key={agent.id}
                className={`glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between ${
                  isDisabled ? 'opacity-70 border-rose-500/30' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <DepartmentBadge department={dept} />
                    <div className="flex items-center gap-1.5">
                      {isDisabled && (
                        <span className="rounded-full bg-rose-500/15 border border-rose-500/35 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                          Disabled
                        </span>
                      )}
                      <StatusBadge status={agent.status} />
                    </div>
                  </div>

                  <div className="mt-3 flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 border border-blue-500/25">
                      <Bot className="h-4 w-4 text-cyan-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white leading-snug">
                        {agent.name}
                      </h3>
                      <p className="text-[11px] text-cyan-300/90 mt-0.5">{agent.role}</p>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-slate-400 leading-relaxed">
                    {agent.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {agent.capabilities.map((cap) => (
                      <span
                        key={cap}
                        className="rounded-md bg-slate-900/90 border border-slate-800 px-2 py-0.5 text-[10px] text-slate-300"
                      >
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">
                    {agent.humanOversightRequired ? 'Human Oversight Gate' : 'Structured Sandbox'}
                  </span>
                  <Link
                    to={`/app/agents/${agent.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    Open Workspace
                    <ArrowRight className="h-3.5 w-3.5" />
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
