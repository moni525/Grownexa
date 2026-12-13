import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Bot,
  CheckSquare,
  Database,
  DollarSign,
  Network,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { SPECIALIZED_AGENTS } from '../data/agents';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../data/departments';
import {
  DEMO_DEPARTMENT_EFFICIENCY,
  DEMO_MONTHLY_PERFORMANCE,
} from '../data/demoWorkspace';
import { useGrownexa } from '../context/grownexaStore';
import { analyzeDatasetForDepartment } from '../utils/datasetAnalyzer';
import { MiniSparkline, RevenueProfitChart } from '../components/ui/Charts';
import { DemoModeBanner } from '../components/ui/StateFeedback';
import { DepartmentBadge, RiskBadge } from '../components/ui/StatusBadge';

export const DashboardPage: React.FC = () => {
  const {
    organization,
    datasets,
    approvals,
    workflows,
    executionHistory,
    agentMode,
  } = useGrownexa();

  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const activeWorkflows = workflows.filter((w) => w.isActive).length;
  const uploadedDatasets = datasets.filter((d) => !d.isDemo);
  const primaryUploaded = uploadedDatasets[0];
  const uploadedSummary = primaryUploaded
    ? analyzeDatasetForDepartment(primaryUploaded, primaryUploaded.mappedDepartments[0] ?? 'finance')
    : null;

  const kpiCards = [
    uploadedSummary && uploadedSummary.departmentMetrics[0]
      ? {
          label: `${uploadedSummary.departmentMetrics[0].label} (Uploaded)`,
          value: uploadedSummary.departmentMetrics[0].value,
          delta: `From ${primaryUploaded.name} (${primaryUploaded.rowCount} rows)`,
          icon: DollarSign,
          spark: [118, 129, 141, 158, 194, 218],
          color: '#10B981',
        }
      : {
          label: 'Monthly Revenue (Demo)',
          value: '$218,000',
          delta: '+12.4% vs Nov',
          icon: DollarSign,
          spark: [118, 129, 141, 158, 194, 218],
          color: '#22D3EE',
        },
    uploadedSummary && uploadedSummary.departmentMetrics[1]
      ? {
          label: `${uploadedSummary.departmentMetrics[1].label} (Uploaded)`,
          value: uploadedSummary.departmentMetrics[1].value,
          delta: `Quality ${primaryUploaded.qualityScore}%`,
          icon: TrendingUp,
          spark: [22.8, 25.5, 27.6, 29.7, 31.9, 33.9],
          color: '#8B5CF6',
        }
      : {
          label: 'Net Profit Margin (Demo)',
          value: '33.9%',
          delta: '+2.0 pts MoM',
          icon: TrendingUp,
          spark: [22.8, 25.5, 27.6, 29.7, 31.9, 33.9],
          color: '#8B5CF6',
        },
    {
      label: 'Specialized Agents',
      value: `${SPECIALIZED_AGENTS.length}`,
      delta: `${organization.enabledDepartments.length} / ${DEPARTMENTS.length} Depts Active`,
      icon: Bot,
      spark: [40, 52, 64, 72, 80, SPECIALIZED_AGENTS.length],
      color: '#3B82F6',
    },
    {
      label: 'Pending Human Approvals',
      value: `${pendingApprovals.length}`,
      delta: `${activeWorkflows} active workflows`,
      icon: CheckSquare,
      spark: [6, 5, 7, 5, 4, pendingApprovals.length],
      color: '#F59E0B',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Executive Command Dashboard
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {organization.name} • {organization.industry} • {organization.primaryGoals[0]}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/app/datasets"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40 transition"
          >
            <Database className="h-3.5 w-3.5 text-cyan-400" />
            Upload Dataset
          </Link>
          <Link
            to="/app/orchestration"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:brightness-110 transition"
          >
            <Network className="h-3.5 w-3.5" />
            Run Multi-Agent Plan
          </Link>
        </div>
      </div>

      {/* Explicit Demo Data Disclosure */}
      <DemoModeBanner
        title={agentMode === 'mock' ? 'Demo Telemetry & Mock Agent Sandbox' : 'External Gateway Active'}
        description="Financial figures below represent clearly labelled demo data for Lumina Botanicals Co. Uploaded datasets in Dataset Management reflect real parsed file metrics."
        action={
          <Link
            to="/app/settings"
            className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
          >
            Configure Adapter
          </Link>
        }
      />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="glass-card glass-card-hover rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800/80 border border-slate-700/60">
                  <Icon className="h-4 w-4 text-cyan-400" />
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <div>
                  <p
                    className="text-2xl font-bold text-white tracking-tight"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-cyan-300">{kpi.delta}</p>
                </div>
                <MiniSparkline values={kpi.spark} color={kpi.color} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Analytics + Department Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Revenue vs. Net Profit Trajectory (Demo & Forecast)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Hover points to inspect monthly demo revenue, expenses, and violet forecast band
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <span className="h-2 w-2 rounded-full bg-cyan-400" /> Revenue
              </span>
              <span className="inline-flex items-center gap-1.5 text-violet-300">
                <span className="h-2 w-2 rounded-full bg-violet-400" /> Net Profit
              </span>
            </div>
          </div>
          <RevenueProfitChart data={DEMO_MONTHLY_PERFORMANCE} />
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-white">Department Readiness (Demo)</h2>
              <Link
                to="/app/departments"
                className="text-xs text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
              >
                All 10 <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="space-y-3.5">
              {DEMO_DEPARTMENT_EFFICIENCY.map((row) => (
                <div key={row.department}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-200">{row.department}</span>
                    <span className="font-mono text-[11px] text-cyan-300">
                      {row.savingsLabel}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500"
                      style={{ width: `${row.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-300">
            <span className="font-semibold text-white">{datasets.length} datasets indexed</span>{' '}
            ({datasets.filter((d) => !d.isDemo).length} user-uploaded,{' '}
            {datasets.filter((d) => d.isDemo).length} demo samples).
          </div>
        </div>
      </div>

      {/* Bottom Row: Approvals Queue + Recent Agent Runs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">
              Human Approval Queue ({pendingApprovals.length})
            </h2>
            <Link
              to="/app/approvals"
              className="text-xs text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
            >
              Manage Approvals <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pendingApprovals.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              All pending approval gates have been reviewed.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingApprovals.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800/90 bg-slate-900/55 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <DepartmentBadge department={DEPARTMENT_MAP[item.departmentId]} />
                    <RiskBadge level={item.riskLevel} />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-white">{item.title}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{item.impactSummary}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">
              Recent Agent Workspace Activity
            </h2>
            <Link
              to="/app/departments"
              className="text-xs text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
            >
              Launch Agent <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {executionHistory.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700/80 p-6 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-cyan-400 mb-2" />
              <p className="text-xs font-semibold text-white">
                No agent runs in this session yet
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Open any specialized agent workspace to run a structured mock execution.
              </p>
              <Link
                to="/app/agents/fin-advisory"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600/20 border border-blue-500/35 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-blue-600/30 transition"
              >
                <Activity className="h-3.5 w-3.5" />
                Try Financial Advisory Agent
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {executionHistory.slice(0, 4).map((run) => (
                <Link
                  key={run.executionId}
                  to={`/app/agents/${run.agentId}`}
                  className="block rounded-xl border border-slate-800 bg-slate-900/55 p-3 hover:border-cyan-500/40 transition"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{run.agentName}</span>
                    <span className="font-mono text-[11px] text-cyan-300">
                      {run.durationMs}ms • {run.mode}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">{run.summary}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
