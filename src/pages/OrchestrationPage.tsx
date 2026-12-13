import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Network,
  Play,
  Sparkles,
} from 'lucide-react';
import { SPECIALIZED_AGENTS } from '../data/agents';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../data/departments';
import { useGrownexa } from '../context/grownexaStore';
import { getAgentProvider } from '../services/agentIntegration/agentRegistry';
import type { DepartmentId, OrchestrationRun } from '../types/domain';
import {
  downloadJsonFile,
  downloadOrchestrationMarkdownReport,
} from '../utils/reportExporter';
import { BreakdownBarChart } from '../components/ui/Charts';
import {
  DemoModeBanner,
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '../components/ui/StateFeedback';
import { DepartmentBadge } from '../components/ui/StatusBadge';

const PRESET_OBJECTIVES = [
  'How can I increase net profitability by 20% over the next two quarters?',
  'Optimize Q1 inventory levels, supplier lead times, and fulfillment shipping costs.',
  'Reduce customer churn and speed up wholesale lead-to-proposal conversion.',
];

export const OrchestrationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedDataset = searchParams.get('dataset');

  const {
    organization,
    datasets,
    agentMode,
    gatewayHealth,
    disabledAgentIds,
    orchestrationHistory,
    recordOrchestration,
  } = useGrownexa();

  const [objective, setObjective] = useState(PRESET_OBJECTIVES[0]);
  const [selectedDepts, setSelectedDepts] = useState<DepartmentId[]>([
    'finance',
    'sales',
    'marketing',
    'procurement',
    'operations',
    'general-business',
  ]);
  const [datasetId, setDatasetId] = useState<string>(
    preselectedDataset || datasets[0]?.id || '',
  );
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRun, setActiveRun] = useState<OrchestrationRun | null>(
    orchestrationHistory[0] ?? null,
  );

  const toggleDept = (id: DepartmentId) => {
    setSelectedDepts((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id],
    );
  };

  const handleOrchestrate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (objective.trim().length < 8) {
      setError('Please describe a clear business objective (at least 8 characters).');
      return;
    }
    if (selectedDepts.length < 2) {
      setError('Select at least 2 departments for multi-agent collaboration.');
      return;
    }

    const ds = datasets.find((d) => d.id === datasetId);
    const provider = getAgentProvider(agentMode);
    const disabledSet = new Set(disabledAgentIds);
    const resolvedAgentIds = selectedDepts
      .map((deptId) => {
        if (deptId === 'general-business') {
          return !disabledSet.has('gen-strategy') ? 'gen-strategy' : undefined;
        }
        return SPECIALIZED_AGENTS.find(
          (a) => a.departmentId === deptId && !disabledSet.has(a.id),
        )?.id;
      })
      .filter((id): id is string => Boolean(id));

    if (!disabledSet.has('gen-strategy') && !resolvedAgentIds.includes('gen-strategy')) {
      resolvedAgentIds.push('gen-strategy');
    }

    setRunning(true);
    try {
      const run = await provider.runOrchestration({
        objective: objective.trim(),
        departments: selectedDepts,
        agentIds: resolvedAgentIds,
        disabledAgentIds,
        datasetId: ds?.id,
        datasetName: ds?.name,
        dataset: ds,
      });
      setActiveRun(run);
      await recordOrchestration(run);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Orchestration failed.');
    } finally {
      setRunning(false);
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
            Multi-Agent Orchestration Center
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Coordinate specialized agents across departments into a unified strategic
            execution graph.
          </p>
        </div>
      </div>

      <DemoModeBanner
        title={
          agentMode === 'remote' && gatewayHealth?.upstreamReachable
            ? 'GROWNEXA Intelligence Engine (Python GraphOrchestrator Live)'
            : 'GROWNEXA Intelligence Engine (Local DAG Foundation)'
        }
        description={
          agentMode === 'remote' && gatewayHealth?.upstreamReachable
            ? `Routing cross-department runs to Python FastAPI DAG Orchestrator (${gatewayHealth.mlRuntime ?? 'Scikit-learn'}) with shared context state and HITL approval gates.`
            : 'Coordinates department agents in parallel and routes outputs to the General Business Strategy Synthesizer. Uses local MockAgentAdapter unless Python ai_engine (:8001) is online.'
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Control Panel */}
        <form
          onSubmit={handleOrchestrate}
          className="lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <Network className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Configure Collaboration Run</h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Business Objective
            </label>
            <textarea
              rows={3}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 p-3 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESET_OBJECTIVES.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setObjective(preset)}
                  className="rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-[10px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300 transition"
                >
                  Preset #{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Participating Departments ({selectedDepts.length})
            </label>
            <div className="grid grid-cols-2 gap-2">
              {DEPARTMENTS.map((dept) => {
                const active = selectedDepts.includes(dept.id);
                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => toggleDept(dept.id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      active
                        ? 'border-cyan-400/60 bg-blue-600/20 text-white'
                        : 'border-slate-800 bg-slate-900/50 text-slate-400'
                    }`}
                  >
                    {dept.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Shared Dataset Context
            </label>
            <select
              value={datasetId}
              onChange={(e) => setDatasetId(e.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="">No dataset attached</option>
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id}>
                  {ds.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={running}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 disabled:opacity-60 transition"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Coordinating Agents...' : 'Execute Multi-Agent Graph'}
          </button>
        </form>

        {/* Visual Collaboration Graph & Output */}
        <div className="lg:col-span-7 space-y-5">
          {running && (
            <LoadingState label="Coordinating cross-department agents and dependency graph..." />
          )}

          {!running && error && <ErrorState title="Orchestration Error" message={error} />}

          {!running && !error && !activeRun && (
            <EmptyState
              title="No Orchestration Graph Executed Yet"
              description="Choose a business objective and participating departments on the left to visualize how specialized agents collaborate."
            />
          )}

          {!running && !error && activeRun && (
            <div className="space-y-4">
              <SuccessBanner
                message={`${activeRun.consolidatedSummary} • ${activeRun.estimatedImpact}`}
              />

              {/* Collaboration Graph Nodes */}
              <div className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      Agent Collaboration Execution Graph
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                        activeRun.groundingMode === 'uploaded-dataset'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : activeRun.groundingMode === 'demo-dataset'
                            ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {activeRun.groundingMode === 'uploaded-dataset'
                        ? 'Uploaded Dataset'
                        : activeRun.groundingMode === 'demo-dataset'
                          ? 'Demo Dataset'
                          : 'Parameters Only'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-violet-500/30 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-300">
                      {activeRun.steps.length} Nodes
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadOrchestrationMarkdownReport(activeRun, organization.name)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                    >
                      <Download className="h-3 w-3" />
                      Report (.md)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadJsonFile(`grownexa-orchestration-${activeRun.id}.json`, activeRun)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
                    >
                      JSON
                    </button>
                  </div>
                </div>

                {/* Interactive Visual Collaboration Graph */}
                <div className="mb-5 rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                      Collaboration Graph ({activeRun.graphEngine ?? 'GROWNEXA DAG'})
                    </span>
                    <div className="flex items-center gap-3 text-[10px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" /> Completed
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-amber-400" /> Waiting Approval
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-3">
                    {/* Root Objective Node */}
                    <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-center max-w-md">
                      <p className="text-[10px] font-mono uppercase text-cyan-300">Orchestrator Input</p>
                      <p className="text-xs font-semibold text-white line-clamp-1">{activeRun.objective}</p>
                    </div>

                    <div className="h-4 w-px bg-gradient-to-b from-cyan-400 to-blue-500" />

                    {/* Parallel Department Nodes */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full">
                      {activeRun.steps
                        .filter((s) => s.dependsOn.length === 0)
                        .map((step) => {
                          const dept = DEPARTMENT_MAP[step.departmentId];
                          const waiting = step.status === 'awaiting_approval';
                          return (
                            <Link
                              key={step.id}
                              to={`/app/agents/${step.agentId}`}
                              className={`rounded-xl border p-2.5 transition hover:scale-[1.01] ${
                                waiting
                                  ? 'border-amber-500/45 bg-amber-500/10'
                                  : 'border-emerald-500/35 bg-emerald-500/10'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-mono text-slate-300">
                                  {dept.shortName}
                                </span>
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    waiting ? 'bg-amber-400' : 'bg-emerald-400'
                                  }`}
                                />
                              </div>
                              <p className="mt-1 text-[11px] font-semibold text-white line-clamp-1">
                                {step.agentName}
                              </p>
                              {step.metrics?.[0] && (
                                <p className="mt-1 text-[10px] font-mono text-cyan-300">
                                  {step.metrics[0].label}: {step.metrics[0].value}
                                </p>
                              )}
                            </Link>
                          );
                        })}
                    </div>

                    {/* Convergence Edge */}
                    {activeRun.steps.some((s) => s.dependsOn.length > 0) && (
                      <>
                        <div className="h-4 w-px bg-gradient-to-b from-blue-500 to-violet-500" />
                        {activeRun.steps
                          .filter((s) => s.dependsOn.length > 0)
                          .map((synth) => (
                            <div
                              key={synth.id}
                              className="w-full max-w-lg rounded-xl border border-violet-500/50 bg-gradient-to-r from-blue-950/80 to-violet-950/80 p-3 text-center"
                            >
                              <p className="text-[10px] font-mono uppercase text-violet-300">
                                Synthesis & Consolidated Report Node
                              </p>
                              <p className="text-xs font-bold text-white mt-0.5">{synth.agentName}</p>
                              <p className="text-[11px] text-slate-300 mt-1">
                                Merged {synth.dependsOn.length} department state payloads
                              </p>
                            </div>
                          ))}
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  {activeRun.steps.map((step, index) => {
                    const dept = DEPARTMENT_MAP[step.departmentId];
                    const isSynth = step.dependsOn.length > 0;
                    return (
                      <div
                        key={step.id}
                        className={`rounded-xl border p-4 transition ${
                          isSynth
                            ? 'border-cyan-500/45 bg-gradient-to-r from-blue-950/60 to-violet-950/50'
                            : 'border-slate-800 bg-slate-900/65'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 font-mono text-[10px] text-cyan-300">
                              {index + 1}
                            </span>
                            <DepartmentBadge department={dept} />
                            <Link
                              to={`/app/agents/${step.agentId}`}
                              className="text-xs font-semibold text-white hover:text-cyan-300 transition"
                            >
                              {step.agentName}
                            </Link>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                              step.status === 'awaiting_approval'
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            {step.status === 'awaiting_approval' ? (
                              <>
                                <Clock className="h-3 w-3" /> Awaiting Approval
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3 w-3" /> Completed
                              </>
                            )}
                          </span>
                        </div>

                        <p className="mt-2 text-xs text-slate-300">{step.outputSummary}</p>

                        {step.dependsOn.length > 0 && (
                          <p className="mt-2 text-[10px] font-mono text-cyan-300">
                            ↳ Synthesized outputs from {step.dependsOn.length} upstream department nodes
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Consolidated Strategic Plan */}
                {activeRun.chartBreakdown && activeRun.chartBreakdown.length > 0 && (
                  <div className="mt-5">
                    <BreakdownBarChart
                      title={`Dataset Segment Breakdown (${activeRun.datasetName ?? 'Dataset'})`}
                      items={activeRun.chartBreakdown}
                    />
                  </div>
                )}

                {activeRun.strategicPlan && (
                  <div className="mt-5 rounded-xl border border-blue-500/25 bg-blue-950/20 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 mb-2">
                      <Sparkles className="h-4 w-4" />
                      Consolidated Strategic Action Plan
                    </div>
                    <ul className="space-y-2 text-xs text-slate-200">
                      {activeRun.strategicPlan.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <ArrowRight className="h-3.5 w-3.5 text-cyan-400 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
