import React, { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Download,
  FlaskConical,
  Mic,
  Play,
  ShieldAlert,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { AGENT_MAP } from '../data/agents';
import { DEPARTMENT_MAP } from '../data/departments';
import { useGrownexa } from '../context/grownexaStore';
import { getAgentProvider } from '../services/agentIntegration/agentRegistry';
import type { AgentExecutionResult, SpecializedAgent } from '../types/domain';
import {
  downloadAgentMarkdownReport,
  downloadJsonFile,
} from '../utils/reportExporter';
import { BreakdownBarChart } from '../components/ui/Charts';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '../components/ui/StateFeedback';
import { DepartmentBadge, StatusBadge } from '../components/ui/StatusBadge';

function buildInitialFormValues(
  agent: SpecializedAgent,
  preselectedDatasetId?: string | null,
): Record<string, string | number> {
  const initial: Record<string, string | number> = {};
  agent.inputSchema.forEach((field) => {
    if (field.key === 'datasetId' && preselectedDatasetId) {
      initial[field.key] = preselectedDatasetId;
    } else if (field.defaultValue !== undefined) {
      initial[field.key] = field.defaultValue;
    } else if (field.type === 'select' && field.options?.length) {
      initial[field.key] = field.options[0];
    } else {
      initial[field.key] = '';
    }
  });
  return initial;
}

export const AgentWorkspacePage: React.FC = () => {
  const { agentId } = useParams<{ agentId: string }>();
  const [searchParams] = useSearchParams();
  const preselectedDatasetId = searchParams.get('dataset');
  const agent = agentId ? AGENT_MAP[agentId] : undefined;

  if (!agent) {
    return (
      <EmptyState
        title="Specialized Agent Not Found"
        description="The requested agent workspace ID does not exist in the 10-department directory."
        action={
          <Link
            to="/app/departments"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Department Directory
          </Link>
        }
      />
    );
  }

  return (
    <AgentWorkspaceView
      key={`${agent.id}-${preselectedDatasetId ?? 'none'}`}
      agent={agent}
      preselectedDatasetId={preselectedDatasetId}
    />
  );
};

const AgentWorkspaceView: React.FC<{
  agent: SpecializedAgent;
  preselectedDatasetId?: string | null;
}> = ({ agent, preselectedDatasetId }) => {
  const {
    organization,
    datasets,
    agentMode,
    gatewayHealth,
    disabledAgentIds,
    executionHistory,
    recordExecution,
  } = useGrownexa();

  const isAgentDisabled = disabledAgentIds.includes(agent.id);

  const [formValues, setFormValues] = useState<Record<string, string | number>>(() =>
    buildInitialFormValues(agent, preselectedDatasetId),
  );
  const [simulateError, setSimulateError] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AgentExecutionResult | null>(null);
  const [voiceInput, setVoiceInput] = useState('Welcome to GROWNEXA multilingual voice intelligence.');
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const isVoiceAgent = ['lang-stt', 'lang-tts', 'lang-voice-translation', 'cs-call-center'].includes(agent.id);

  const handleSpeakTts = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNote('Browser speechSynthesis is unavailable in this environment.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(voiceInput || result?.summary || agent.description);
    utter.lang = organization.languageTag || 'en-US';
    window.speechSynthesis.speak(utter);
    setVoiceNote(`Playing live browser TTS (${utter.lang}).`);
  };

  const handleListenStt = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceNote('Browser microphone SpeechRecognition requires Chrome/Edge HTTPS.');
      return;
    }
    const recognition = new Rec();
    recognition.lang = organization.languageTag || 'en-US';
    recognition.interimResults = false;
    setListening(true);
    setVoiceNote('Listening via browser microphone...');
    recognition.onresult = (ev) => {
      const text = ev.results[0]?.[0]?.transcript ?? '';
      if (text) {
        setVoiceInput(text);
        setFormValues((prev) => ({ ...prev, businessContext: text }));
        setVoiceNote(`Transcribed: "${text}"`);
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceNote('Microphone access denied or unavailable.');
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const department = DEPARTMENT_MAP[agent.departmentId];
  const agentRuns = executionHistory.filter((r) => r.agentId === agent.id);

  const handleFieldChange = (key: string, value: string | number) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  const validateInputs = (): string | null => {
    for (const field of agent.inputSchema) {
      if (field.required) {
        const val = formValues[field.key];
        if (val === undefined || String(val).trim() === '') {
          return `Please provide a value for "${field.label}".`;
        }
      }
    }
    return null;
  };

  const handleExecute = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);

    if (isAgentDisabled) {
      setError(`Access denied: "${agent.name}" has been disabled by your organization administrator.`);
      return;
    }

    const validationError = validateInputs();
    if (validationError) {
      setError(validationError);
      return;
    }

    const selectedDataset = datasets.find((d) => d.id === formValues.datasetId);
    const secondaryDataset = datasets.find(
      (d) => d.id === formValues.secondaryDatasetId,
    );
    const provider = getAgentProvider(agentMode);

    const enrichedInputs: Record<string, string | number> = { ...formValues };
    if (secondaryDataset) {
      const secRows =
        secondaryDataset.records && secondaryDataset.records.length > 0
          ? secondaryDataset.records
          : secondaryDataset.previewRows;
      enrichedInputs.secondaryDatasetName = secondaryDataset.name;
      enrichedInputs.secondaryDatasetJson = JSON.stringify(secRows.slice(0, 200));
    }

    setRunning(true);
    try {
      const execResult = await provider.executeAgent({
        agent,
        inputs: enrichedInputs,
        datasetId: selectedDataset?.id,
        datasetName: selectedDataset?.name,
        dataset: selectedDataset,
        disabledAgentIds,
        simulateError,
      });
      setResult(execResult);
      await recordExecution(execResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Agent execution failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            to="/app/departments"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyan-300 transition mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {department.name}
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              className="text-2xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {agent.name}
            </h1>
            <DepartmentBadge department={department} />
            <StatusBadge status={agent.status} />
            {agent.referenceSpecFile && (
              <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                Spec: {agent.referenceSpecFile}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-300">
            {agent.role} — {agent.description}
          </p>
        </div>

        <div className="shrink-0 rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-xs">
          <span className="text-slate-400">Runtime: </span>
          <span
            className={`font-semibold ${
              agentMode === 'remote' && gatewayHealth?.upstreamReachable
                ? 'text-emerald-300'
                : 'text-cyan-300'
            }`}
          >
            {agentMode === 'remote' && gatewayHealth?.upstreamReachable
              ? `Python ML Engine (${gatewayHealth.activeMode})`
              : agentMode === 'remote'
                ? 'Remote Gateway (Offline)'
                : 'Rule-Based + Mock Engine'}
          </span>
        </div>
      </div>

      {/* Disabled Agent Banner */}
      {isAgentDisabled && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
          <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Agent Disabled by Administrator: </span>
            <span>Execution is blocked for this workspace until re-enabled in Admin Console.</span>
          </div>
        </div>
      )}

      {/* Oversight Warning if Required */}
      {agent.humanOversightRequired && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Human-in-the-Loop Gate Active: </span>
            <span>
              {agent.oversightReason ??
                'Outputs from this workspace automatically queue an item in the Approval Center.'}
            </span>
          </div>
        </div>
      )}

      {/* Workspace Split: Specialized Inputs vs Structured Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Form Column */}
        <form
          onSubmit={handleExecute}
          className="lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-6 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">Structured Input Parameters</h2>
            </div>
            <span className="font-mono text-[10px] text-slate-400">{agent.id}</span>
          </div>

          {agent.inputSchema.map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {field.label} {field.required && <span className="text-rose-400">*</span>}
              </label>

              {field.type === 'textarea' ? (
                <textarea
                  rows={3}
                  value={String(formValues[field.key] ?? '')}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 p-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              ) : field.type === 'select' ? (
                <select
                  value={String(formValues[field.key] ?? '')}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  {field.options?.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : field.type === 'dataset' || field.type === 'secondaryDataset' ? (
                <select
                  value={String(formValues[field.key] ?? '')}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  <option value="">
                    {field.type === 'secondaryDataset'
                      ? 'Optional secondary dataset (uses built-in sample if unset)'
                      : 'No dataset attached (use parameters only)'}
                  </option>
                  {datasets.map((ds) => (
                    <option key={ds.id} value={ds.id}>
                      {ds.name} ({ds.rowCount} rows)
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.type === 'number' ? 'number' : 'text'}
                  value={formValues[field.key] ?? ''}
                  onChange={(e) =>
                    handleFieldChange(
                      field.key,
                      field.type === 'number' ? Number(e.target.value) : e.target.value,
                    )
                  }
                  placeholder={field.placeholder}
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              )}

              {field.helperText && (
                <p className="mt-1 text-[11px] text-slate-500">{field.helperText}</p>
              )}
            </div>
          ))}

          {/* Error Simulation Toggle for QA */}
          <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2 text-[11px] text-slate-400 cursor-pointer">
            <span className="flex items-center gap-1.5">
              <FlaskConical className="h-3.5 w-3.5 text-violet-400" />
              Simulate failure / retry state
            </span>
            <input
              type="checkbox"
              checked={simulateError}
              onChange={(e) => setSimulateError(e.target.checked)}
              className="accent-cyan-500"
            />
          </label>

          <button
            type="submit"
            disabled={running || isAgentDisabled}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <Play className="h-3.5 w-3.5" />
            {isAgentDisabled
              ? 'Disabled by Administrator'
              : running
                ? 'Running Workspace Execution...'
                : `Run ${agent.name}`}
          </button>

          <div className="pt-2 border-t border-slate-800/80">
            <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
              Expected Output Structure
            </p>
            <div className="flex flex-wrap gap-1.5">
              {agent.outputStructure.map((item) => (
                <span
                  key={item}
                  className="rounded-md bg-slate-900 border border-slate-800 px-2 py-0.5 text-[10px] text-cyan-300"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          {isVoiceAgent && (
            <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
              <p className="text-[11px] font-semibold text-cyan-300">
                Live Browser Voice Console (Web Speech API)
              </p>
              <input
                type="text"
                value={voiceInput}
                onChange={(e) => setVoiceInput(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs text-white"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleListenStt}
                  disabled={listening}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-60"
                >
                  <Mic className="h-3.5 w-3.5" />
                  {listening ? 'Listening...' : 'Mic Speech-to-Text'}
                </button>
                <button
                  type="button"
                  onClick={handleSpeakTts}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-500/15 px-3 py-1.5 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/25"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Play Text-to-Speech
                </button>
              </div>
              {voiceNote && <p className="text-[11px] text-emerald-300">{voiceNote}</p>}
            </div>
          )}
        </form>

        {/* Output Panel Column */}
        <div className="lg:col-span-7 space-y-5">
          {running && <LoadingState label={`Executing ${agent.name}...`} />}

          {!running && error && (
            <ErrorState
              title="Agent Execution Failed"
              message={error}
              onRetry={() => {
                setSimulateError(false);
                handleExecute();
              }}
            />
          )}

          {!running && !error && !result && (
            <EmptyState
              title="Ready for Structured Execution"
              description="Review the specialized parameters on the left, optionally attach a dataset, and click Run to inspect structured outputs."
            />
          )}

          {!running && !error && result && (
            <div className="space-y-4">
              <SuccessBanner
                message={`Completed in ${result.durationMs}ms via ${result.providerLabel}${
                  result.requiresApproval
                    ? ' — Queued in Approval Center for human review.'
                    : ''
                }`}
              />

              <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-cyan-400" />
                    <h3 className="text-sm font-semibold text-white">Structured Analysis Output</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                        result.groundingMode === 'uploaded-dataset'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : result.groundingMode === 'demo-dataset'
                            ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {result.groundingMode === 'uploaded-dataset'
                        ? 'Uploaded Dataset Grounded'
                        : result.groundingMode === 'demo-dataset'
                          ? 'Demo Dataset Grounded'
                          : 'Parameter Simulation'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-emerald-300">
                      {Math.round(result.confidenceScore * 100)}% conf.
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadAgentMarkdownReport(result, organization.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                    >
                      <Download className="h-3 w-3" />
                      Report (.md)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadJsonFile(`grownexa-${result.agentId}.json`, result)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
                    >
                      JSON
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{result.summary}</p>

                {/* Metrics Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {result.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5"
                    >
                      <p className="text-[11px] text-slate-400">{m.label}</p>
                      <p className="mt-1 text-lg font-bold text-white font-mono">{m.value}</p>
                      {m.delta && (
                        <p className="text-[10px] text-cyan-300 mt-0.5">{m.delta}</p>
                      )}
                    </div>
                  ))}
                </div>

                {result.chartBreakdown && result.chartBreakdown.length > 0 && (
                  <BreakdownBarChart
                    title={result.chartTitle ?? 'Dataset Segment Breakdown'}
                    items={result.chartBreakdown}
                  />
                )}

                {/* Structured Findings */}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Key Findings
                  </h4>
                  <div className="space-y-2">
                    {result.structuredFindings.map((f, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-cyan-300">{f.category}</span>
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                            {f.impact} Impact
                          </span>
                        </div>
                        <p className="mt-1 text-slate-300">{f.finding}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recommendations & Risks */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/15 p-4">
                    <h4 className="text-xs font-semibold text-emerald-300 mb-2">
                      Recommended Actions
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {result.recommendations.map((rec, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-amber-500/20 bg-amber-950/15 p-4">
                    <h4 className="text-xs font-semibold text-amber-300 mb-2">
                      Risks & Verification Checks
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {result.risksAndChecks.map((risk, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span>{risk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {result.disclaimer && (
                  <p className="rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-2 text-[11px] text-slate-400">
                    {result.disclaimer}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Execution History */}
          {agentRuns.length > 0 && (
            <div className="glass-card rounded-2xl p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Session Execution History ({agentRuns.length})
              </h3>
              <div className="space-y-2">
                {agentRuns.map((run) => (
                  <div
                    key={run.executionId}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 px-3.5 py-2.5 text-xs"
                  >
                    <span className="truncate text-slate-300 max-w-md">{run.summary}</span>
                    <span className="font-mono text-[11px] text-cyan-300 shrink-0 ml-3">
                      {run.durationMs}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
