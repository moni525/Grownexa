import React, { useState } from 'react';
import { Download, FileText, TrendingUp } from 'lucide-react';
import {
  DEMO_DEPARTMENT_EFFICIENCY,
  DEMO_MONTHLY_PERFORMANCE,
} from '../data/demoWorkspace';
import { useGrownexa } from '../context/grownexaStore';
import { RevenueProfitChart } from '../components/ui/Charts';
import { DemoModeBanner, SuccessBanner } from '../components/ui/StateFeedback';

export const AnalyticsPage: React.FC = () => {
  const {
    organization,
    datasets,
    approvals,
    executionHistory,
    orchestrationHistory,
  } = useGrownexa();

  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  const downloadExecutiveReport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      dataClassification: 'FOUNDATION DEMO + SESSION ACTIVITY',
      organization: {
        name: organization.name,
        industry: organization.industry,
        currency: organization.currency,
        plan: organization.plan,
      },
      demoFinancialTrend: DEMO_MONTHLY_PERFORMANCE,
      indexedDatasets: datasets.map((d) => ({
        name: d.name,
        isDemo: d.isDemo,
        rowCount: d.rowCount,
        qualityScore: d.qualityScore,
        mappedDepartments: d.mappedDepartments,
      })),
      governanceSummary: {
        pendingApprovals: approvals.filter((a) => a.status === 'pending').length,
        approved: approvals.filter((a) => a.status === 'approved').length,
        rejected: approvals.filter((a) => a.status === 'rejected').length,
      },
      sessionExecutions: executionHistory.length,
      sessionOrchestrations: orchestrationHistory.length,
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `grownexa-executive-report-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setExportSuccess('Downloaded structured executive report JSON.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Analytics & Executive Reports
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Transparent separation between demo projections, session agent activity, and
            uploaded dataset profiles.
          </p>
        </div>

        <button
          type="button"
          onClick={downloadExecutiveReport}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:brightness-110 transition"
        >
          <Download className="h-4 w-4" />
          Export Executive Report
        </button>
      </div>

      <DemoModeBanner
        title="Data Provenance Notice"
        description="Revenue, expense, and department efficiency charts show clearly labelled demo data. Dataset counts and approval statuses reflect real session state."
      />

      {exportSuccess && (
        <SuccessBanner
          message={exportSuccess}
          onDismiss={() => setExportSuccess(null)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">
                8-Month Revenue, Expenses & Forecast (Demo Series)
              </h2>
            </div>
            <span className="text-[11px] font-mono text-violet-300">
              Violet shaded = Forecast
            </span>
          </div>
          <RevenueProfitChart data={DEMO_MONTHLY_PERFORMANCE} height={260} />
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Live Workspace Telemetry</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <span className="text-slate-400">User-Uploaded Datasets</span>
              <span className="font-mono font-bold text-emerald-300">
                {datasets.filter((d) => !d.isDemo).length}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <span className="text-slate-400">Demo Sample Datasets</span>
              <span className="font-mono font-bold text-cyan-300">
                {datasets.filter((d) => d.isDemo).length}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <span className="text-slate-400">Session Agent Executions</span>
              <span className="font-mono font-bold text-white">
                {executionHistory.length}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <span className="text-slate-400">Multi-Agent Orchestrations</span>
              <span className="font-mono font-bold text-white">
                {orchestrationHistory.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Department Performance Table */}
      <div className="glass-card rounded-2xl p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-white mb-4">
          Department Comparison Breakdown (Demo Benchmark)
        </h2>
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/90 text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Department</th>
                <th className="px-4 py-2.5 font-medium">Readiness Score</th>
                <th className="px-4 py-2.5 font-medium">Demo Executions</th>
                <th className="px-4 py-2.5 font-medium">Key Benchmark Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {DEMO_DEPARTMENT_EFFICIENCY.map((row) => (
                <tr key={row.department} className="bg-slate-950/40">
                  <td className="px-4 py-2.5 font-semibold text-white">{row.department}</td>
                  <td className="px-4 py-2.5 font-mono text-cyan-300">{row.score} / 100</td>
                  <td className="px-4 py-2.5 font-mono text-slate-300">{row.executions}</td>
                  <td className="px-4 py-2.5 text-emerald-300">{row.savingsLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
