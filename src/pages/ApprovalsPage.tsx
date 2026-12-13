import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { DEPARTMENT_MAP } from '../data/departments';
import { useGrownexa } from '../context/grownexaStore';
import { EmptyState, ErrorState, SuccessBanner } from '../components/ui/StateFeedback';
import { DepartmentBadge, RiskBadge } from '../components/ui/StatusBadge';

export const ApprovalsPage: React.FC = () => {
  const { user, approvals, decideApproval } = useGrownexa();
  const canApprove = !user || user.role === 'Owner' || user.role === 'Admin';
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return approvals;
    return approvals.filter((a) => a.status === filter);
  }, [approvals, filter]);

  const counts = {
    all: approvals.length,
    pending: approvals.filter((a) => a.status === 'pending').length,
    approved: approvals.filter((a) => a.status === 'approved').length,
    rejected: approvals.filter((a) => a.status === 'rejected').length,
  };

  const handleDecision = async (id: string, decision: 'approved' | 'rejected') => {
    setError(null);
    setFeedback(null);
    try {
      await decideApproval(id, decision, notes[id]?.trim() || undefined);
      setFeedback(
        `Approval item ${id} marked as ${decision === 'approved' ? 'Approved' : 'Rejected'}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record approval decision.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Human-in-the-Loop Approval Center
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Review consequential financial, employment, legal, and procurement actions before
            execution.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                filter === tab
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorState title="Approval Decision Failed" message={error} />}
      {feedback && (
        <SuccessBanner message={feedback} onDismiss={() => setFeedback(null)} />
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title={`No ${filter === 'all' ? '' : filter} Approval Items`}
          description="When agents with human-oversight gates run, their pending reviews appear here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const dept = DEPARTMENT_MAP[item.departmentId];
            return (
              <div key={item.id} className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <DepartmentBadge department={dept} />
                    <RiskBadge level={item.riskLevel} />
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {item.category}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      item.status === 'pending'
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        : item.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {item.status === 'pending' ? (
                      <Clock className="h-3 w-3" />
                    ) : item.status === 'approved' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    {item.status}
                  </span>
                </div>

                <h2 className="mt-3 text-base font-semibold text-white">{item.title}</h2>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  {item.description}
                </p>

                <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300">
                  <span className="font-semibold text-cyan-300">Impact Assessment: </span>
                  {item.impactSummary}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    Agent:{' '}
                    <Link
                      to={`/app/agents/${item.agentId}`}
                      className="text-cyan-300 hover:underline"
                    >
                      {item.agentName}
                    </Link>{' '}
                    • Source: {item.requestedBy}
                  </span>
                  <span>{new Date(item.requestedAt).toLocaleString()}</span>
                </div>

                {item.status === 'pending' ? (
                  <div className="mt-4 pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <input
                      type="text"
                      value={notes[item.id] ?? ''}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Optional reviewer audit note..."
                      className="flex-1 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      {canApprove ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDecision(item.id, 'rejected')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 transition"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(item.id, 'approved')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 px-4 py-2 text-xs font-semibold text-slate-950 hover:brightness-110 transition"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Approve Action
                          </button>
                        </>
                      ) : (
                        <span className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                          Requires Owner or Admin role
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  item.decisionNote && (
                    <p className="mt-3 text-xs text-slate-400 italic">
                      Reviewer note: "{item.decisionNote}"
                    </p>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
