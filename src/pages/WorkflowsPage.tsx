import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Download,
  GitBranch,
  GripVertical,
  PackageCheck,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import { SPECIALIZED_AGENTS } from '../data/agents';
import { DEPARTMENT_MAP } from '../data/departments';
import { useGrownexa } from '../context/grownexaStore';
import type { WorkflowDefinition, WorkflowNode } from '../types/domain';
import {
  buildProductListingsFromRows,
  exportListingsToShopifyCsv,
  extractProductRowsFromDataset,
  type ProductListingDraft,
} from '../utils/bulkListingEngine';
import { downloadJsonFile } from '../utils/reportExporter';
import {
  extractSuppliersFromDataset,
  matchAndRankSuppliers,
  type ScoredSupplier,
  type SupplierMatchCriteria,
} from '../utils/supplierMatcher';
import {
  DemoModeBanner,
  EmptyState,
  ErrorState,
  SuccessBanner,
} from '../components/ui/StateFeedback';
import { DepartmentBadge } from '../components/ui/StatusBadge';

type StudioTab = 'studio' | 'supplier-matching' | 'bulk-listing';

export const WorkflowsPage: React.FC = () => {
  const {
    datasets,
    workflows,
    toggleWorkflow,
    runWorkflow,
    createWorkflow,
    createApproval,
  } = useGrownexa();

  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [selectedId, setSelectedId] = useState<string>(workflows[0]?.id ?? '');
  const [runningId, setRunningId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Visual Node Builder State
  const [newName, setNewName] = useState('');
  const [newTrigger, setNewTrigger] = useState('Trigger: New Customer Order');
  const [maxRetries, setMaxRetries] = useState(2);
  const [dragNodeIdx, setDragNodeIdx] = useState<number | null>(null);
  const [draftNodes, setDraftNodes] = useState<
    Array<{ type: WorkflowNode['type']; label: string; agentId?: string }>
  >([
    { type: 'agent', label: 'Lead Scoring Agent', agentId: 'sales-lead-scoring' },
    { type: 'condition', label: 'Score >= 75 Check' },
    { type: 'approval', label: 'Human Review Gate' },
  ]);

  // Supplier Matching State
  const [supplierDatasetId, setSupplierDatasetId] = useState<string>(
    datasets.find((d) => d.mappedDepartments.includes('procurement'))?.id ?? '',
  );
  const [criteria, setCriteria] = useState<SupplierMatchCriteria>({
    targetCategory: 'All Categories',
    maxUnitCostUsd: 15000,
    maxLeadTimeDays: 25,
    minOtifPct: 90,
    maxMoq: 2000,
    priority: 'Balanced',
  });
  const [rankedSuppliers, setRankedSuppliers] = useState<ScoredSupplier[]>([]);
  const [supplierSourceLabel, setSupplierSourceLabel] = useState<string>('');

  // Bulk Product Listing State
  const [listingDatasetId, setListingDatasetId] = useState<string>('');
  const [productDrafts, setProductDrafts] = useState<ProductListingDraft[]>(() =>
    buildProductListingsFromRows(extractProductRowsFromDataset(undefined)),
  );

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selected = workflows.find((w) => w.id === selectedId) ?? workflows[0];

  const handleRun = async (id: string) => {
    setError(null);
    setFeedback(null);
    setRunningId(id);
    try {
      const updated = await runWorkflow(id);
      setFeedback(
        `Workflow "${updated.name}" executed — status: ${updated.lastRunStatus}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to execute workflow.');
    } finally {
      setRunningId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newName.trim().length < 3) {
      setError('Workflow name must be at least 3 characters.');
      return;
    }

    const builtNodes: WorkflowNode[] = [
      {
        id: `n-${Date.now()}-0`,
        stepOrder: 1,
        type: 'trigger',
        label: newTrigger.replace(/^Trigger:\s*/i, ''),
        configSummary: 'Configured event trigger',
        status: 'idle',
      },
      ...draftNodes.map((dn, idx) => {
        const ag = dn.agentId
          ? SPECIALIZED_AGENTS.find((a) => a.id === dn.agentId)
          : undefined;
        return {
          id: `n-${Date.now()}-${idx + 1}`,
          stepOrder: idx + 2,
          type: dn.type,
          label: ag ? ag.name : dn.label,
          departmentId: ag?.departmentId,
          agentId: ag?.id,
          configSummary: ag ? ag.role : `${dn.type} checkpoint`,
          status: 'idle' as const,
        };
      }),
    ];

    const wf: WorkflowDefinition = {
      id: `wf-${Date.now().toString(36)}`,
      name: newName.trim(),
      description: `Visual multi-node workflow (${builtNodes.length} steps) with retry & approval handling.`,
      triggerLabel: newTrigger.trim() || 'Trigger: Manual Run',
      isActive: true,
      isDemo: false,
      lastRunStatus: 'Never Run',
      successRate: 100,
      retryPolicy: { maxRetries, backoffSeconds: 5 },
      nodes: builtNodes,
    };

    await createWorkflow(wf);
    setSelectedId(wf.id);
    setNewName('');
    setShowCreate(false);
    setFeedback(`Created custom workflow "${wf.name}".`);
  };

  const runSupplierMatch = () => {
    setError(null);
    const ds = datasets.find((d) => d.id === supplierDatasetId);
    const { suppliers, sourceLabel } = extractSuppliersFromDataset(ds);
    const ranked = matchAndRankSuppliers(suppliers, criteria);
    setRankedSuppliers(ranked);
    setSupplierSourceLabel(sourceLabel);
    setFeedback(`Evaluated ${ranked.length} supplier(s) from ${sourceLabel}.`);
  };

  const submitSupplierApproval = async (supplier: ScoredSupplier) => {
    await createApproval({
      id: `apr-sup-${Date.now().toString(36)}`,
      title: `Approve Supplier Award: ${supplier.name} (Score ${supplier.compositeScore}/100)`,
      description: supplier.explanation,
      departmentId: 'procurement',
      agentId: 'proc-supplier-risk',
      agentName: 'Supplier Risk Assessment Agent',
      requestedBy: 'Supplier Matching Workflow',
      requestedAt: new Date().toISOString(),
      riskLevel: supplier.passesConstraints ? 'Low' : 'High',
      category: 'Procurement',
      impactSummary: `Unit cost $${supplier.unitCostUsd} • Lead ${supplier.leadTimeDays}d • OTIF ${supplier.otifRatePct}%`,
      status: 'pending',
    });
    setFeedback(`Sent "${supplier.name}" to the Approval Center for sign-off.`);
  };

  const loadListingsFromDataset = () => {
    const ds = datasets.find((d) => d.id === listingDatasetId);
    const rawRows = extractProductRowsFromDataset(ds);
    const drafts = buildProductListingsFromRows(rawRows);
    setProductDrafts(drafts);
    setFeedback(
      `Generated ${drafts.length} product listing drafts from ${
        ds ? ds.name : 'Sample Raw Catalog'
      }.`,
    );
  };

  const validDraftCount = useMemo(
    () => productDrafts.filter((p) => p.validationErrors.length === 0).length,
    [productDrafts],
  );

  const exportCsvFile = (filename: string, csvText: string) => {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Workflow & Ecommerce Automation Studio
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Visual node builder plus end-to-end Supplier Matching and Bulk Product Listing pipelines.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          {[
            { id: 'studio', label: 'Automation Studio', icon: GitBranch },
            { id: 'supplier-matching', label: 'Supplier Matching', icon: Truck },
            { id: 'bulk-listing', label: 'Bulk Product Listing', icon: PackageCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as StudioTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && <ErrorState title="Workflow Error" message={error} />}
      {feedback && (
        <SuccessBanner message={feedback} onDismiss={() => setFeedback(null)} />
      )}

      {/* TAB 1: VISUAL WORKFLOW AUTOMATION STUDIO */}
      {activeTab === 'studio' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DemoModeBanner
              title="Workflow Simulation & Visual Builder"
              description="Build multi-step node chains with conditions and approval gates. Simulated runs update backend state without firing unapproved external actions."
            />
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
            >
              <Plus className="h-4 w-4" />
              Visual Node Builder
            </button>
          </div>

          {showCreate && (
            <form
              onSubmit={handleCreate}
              className="glass-panel rounded-2xl p-5 space-y-4 border border-cyan-500/30"
            >
              <h2 className="text-sm font-semibold text-white">
                Compose Multi-Node Workflow
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Workflow Name *
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g., High-Value Order Fraud & Stock Check"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Trigger Event
                  </label>
                  <input
                    type="text"
                    value={newTrigger}
                    onChange={(e) => setNewTrigger(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Retry Policy (Max Retries)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={maxRetries}
                    onChange={(e) => setMaxRetries(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Editable Node Chain */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    Pipeline Nodes ({draftNodes.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftNodes((prev) => [
                          ...prev,
                          {
                            type: 'agent',
                            label: 'Agent Step',
                            agentId: SPECIALIZED_AGENTS[0].id,
                          },
                        ])
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-cyan-300"
                    >
                      + Agent Node
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftNodes((prev) => [
                          ...prev,
                          { type: 'condition', label: 'Threshold / Rule Check' },
                        ])
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-violet-300"
                    >
                      + Condition
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftNodes((prev) => [
                          ...prev,
                          { type: 'approval', label: 'Human Approval Gate' },
                        ])
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-amber-300"
                    >
                      + Approval Gate
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {draftNodes.map((dn, idx) => (
                    <div
                      key={idx}
                      draggable
                      onDragStart={() => setDragNodeIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragNodeIdx !== null && dragNodeIdx !== idx) {
                          setDraftNodes((prev) => {
                            const copy = [...prev];
                            const [moved] = copy.splice(dragNodeIdx, 1);
                            copy.splice(idx, 0, moved);
                            return copy;
                          });
                        }
                        setDragNodeIdx(null);
                      }}
                      className={`flex flex-wrap items-center gap-2 rounded-xl border p-2.5 transition ${
                        dragNodeIdx === idx
                          ? 'border-cyan-400 bg-cyan-500/10'
                          : 'border-slate-800 bg-slate-950/60'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-cyan-300 px-2 cursor-grab">
                        <GripVertical className="h-3.5 w-3.5 text-slate-500" />
                        #{idx + 2} {dn.type.toUpperCase()}
                      </span>
                      {dn.type === 'agent' ? (
                        <select
                          value={dn.agentId ?? SPECIALIZED_AGENTS[0].id}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftNodes((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, agentId: val } : item,
                              ),
                            );
                          }}
                          className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                        >
                          {SPECIALIZED_AGENTS.map((a) => (
                            <option key={a.id} value={a.id}>
                              {DEPARTMENT_MAP[a.departmentId].shortName}: {a.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={dn.label}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftNodes((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, label: val } : item,
                              ),
                            );
                          }}
                          className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDraftNodes((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-300"
                        aria-label="Remove node"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Save Workflow
                </button>
              </div>
            </form>
          )}

          {workflows.length === 0 ? (
            <EmptyState
              title="No Workflows Configured"
              description="Create your first automated multi-agent pipeline above."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-3">
                {workflows.map((wf) => {
                  const isSelected = selected?.id === wf.id;
                  return (
                    <div
                      key={wf.id}
                      onClick={() => setSelectedId(wf.id)}
                      className={`cursor-pointer rounded-2xl border p-4 transition ${
                        isSelected
                          ? 'border-cyan-400/60 bg-blue-600/15'
                          : 'border-slate-800 bg-slate-900/55 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <GitBranch className="h-4 w-4 text-cyan-400 shrink-0" />
                          <h3 className="text-xs font-semibold text-white">{wf.name}</h3>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            wf.isActive
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                          }`}
                        >
                          {wf.isActive ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-400">{wf.description}</p>
                      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                        <span>{wf.nodes.length} steps</span>
                        <span className="font-mono text-cyan-300">
                          Last: {wf.lastRunStatus ?? 'Never'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {selected && (
                <div className="lg:col-span-7 glass-card rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800">
                    <div>
                      <h2 className="text-base font-bold text-white">{selected.name}</h2>
                      <p className="mt-1 text-xs text-cyan-300">{selected.triggerLabel}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleWorkflow(selected.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600"
                      >
                        {selected.isActive ? (
                          <>
                            <Pause className="h-3.5 w-3.5 text-amber-400" /> Pause
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 text-emerald-400" /> Activate
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={runningId === selected.id}
                        onClick={() => handleRun(selected.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {runningId === selected.id ? 'Running...' : 'Simulate Run'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {selected.nodes.map((node, idx) => (
                      <div key={node.id} className="space-y-2">
                        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-800 font-mono text-[11px] text-cyan-300">
                                {node.stepOrder}
                              </span>
                              <div>
                                <p className="text-xs font-semibold text-white">{node.label}</p>
                                <p className="text-[11px] text-slate-400">{node.configSummary}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {node.departmentId && (
                                <DepartmentBadge department={DEPARTMENT_MAP[node.departmentId]} />
                              )}
                              {node.status === 'completed' && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Done
                                </span>
                              )}
                              {node.status === 'waiting_approval' && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                                  <ShieldAlert className="h-3.5 w-3.5" /> Approval Gate
                                </span>
                              )}
                              {node.status === 'idle' && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                  <Clock className="h-3.5 w-3.5" /> Ready
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        {idx < selected.nodes.length - 1 && (
                          <div className="flex justify-center">
                            <ArrowRight className="h-3.5 w-3.5 rotate-90 text-slate-600" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {selected.executionLogs && selected.executionLogs.length > 0 && (
                    <div className="pt-4 border-t border-slate-800 space-y-2">
                      <h3 className="text-xs font-semibold text-white">
                        Execution History Logs ({selected.executionLogs.length})
                      </h3>
                      <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                        {selected.executionLogs.slice(0, 8).map((log, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-1.5 text-[11px]"
                          >
                            <span className="text-slate-200 truncate">{log.message}</span>
                            <span className="font-mono text-[10px] text-cyan-300 shrink-0">
                              {log.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: END-TO-END SUPPLIER MATCHING WORKFLOW */}
      {activeTab === 'supplier-matching' && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h2 className="text-base font-bold text-white">
                  Supplier Matching & Comparison Engine
                </h2>
                <p className="text-xs text-slate-400">
                  Input → Filter → Score → Rank → Compare → Approval → Export Shortlist
                </p>
              </div>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
                Deterministic Scoring Engine (Live)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-300 mb-1">Supplier Dataset</label>
                <select
                  value={supplierDatasetId}
                  onChange={(e) => setSupplierDatasetId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
                >
                  <option value="">Demo Supplier Catalog (5 Vendors)</option>
                  {datasets.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.rowCount} rows)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Max Unit/PO Cost ($)</label>
                <input
                  type="number"
                  value={criteria.maxUnitCostUsd}
                  onChange={(e) =>
                    setCriteria((c) => ({ ...c, maxUnitCostUsd: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Max Lead Time (Days)</label>
                <input
                  type="number"
                  value={criteria.maxLeadTimeDays}
                  onChange={(e) =>
                    setCriteria((c) => ({ ...c, maxLeadTimeDays: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Min OTIF (%)</label>
                <input
                  type="number"
                  value={criteria.minOtifPct}
                  onChange={(e) =>
                    setCriteria((c) => ({ ...c, minOtifPct: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Priority Weighting</label>
                <select
                  value={criteria.priority}
                  onChange={(e) =>
                    setCriteria((c) => ({
                      ...c,
                      priority: e.target.value as SupplierMatchCriteria['priority'],
                    }))
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
                >
                  <option value="Balanced">Balanced</option>
                  <option value="Lowest Cost">Lowest Cost</option>
                  <option value="Fastest Delivery">Fastest Delivery</option>
                  <option value="Highest Quality">Highest Quality</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-slate-400">
                {supplierSourceLabel ? `Source: ${supplierSourceLabel}` : 'Click Score & Rank to evaluate suppliers.'}
              </span>
              <div className="flex items-center gap-2">
                {rankedSuppliers.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonFile('grownexa-supplier-ranking.json', rankedSuppliers)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Comparison JSON
                  </button>
                )}
                <button
                  type="button"
                  onClick={runSupplierMatch}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
                >
                  <Award className="h-3.5 w-3.5" />
                  Score & Rank Suppliers
                </button>
              </div>
            </div>
          </div>

          {rankedSuppliers.length > 0 && (
            <div className="glass-card rounded-2xl p-5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4">Rank</th>
                    <th className="py-2.5 pr-4">Supplier</th>
                    <th className="py-2.5 pr-4">Score</th>
                    <th className="py-2.5 pr-4">Cost</th>
                    <th className="py-2.5 pr-4">Lead</th>
                    <th className="py-2.5 pr-4">OTIF</th>
                    <th className="py-2.5 pr-4">Explanation</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {rankedSuppliers.map((s, idx) => (
                    <tr key={s.supplierId}>
                      <td className="py-3 pr-4 font-mono text-cyan-300">#{idx + 1}</td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-white">{s.name}</p>
                        <p className="text-[11px] text-slate-400">{s.category} • {s.region}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                            s.passesConstraints
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {s.compositeScore} / 100
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-200">${s.unitCostUsd}</td>
                      <td className="py-3 pr-4 font-mono text-slate-200">{s.leadTimeDays}d</td>
                      <td className="py-3 pr-4 font-mono text-slate-200">{s.otifRatePct}%</td>
                      <td className="py-3 pr-4 text-[11px] text-slate-300 max-w-xs">
                        {s.explanation}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => submitSupplierApproval(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          Send for Approval
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: END-TO-END BULK PRODUCT LISTING WORKFLOW */}
      {activeTab === 'bulk-listing' && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h2 className="text-base font-bold text-white">
                  Bulk Product Listing Generator & Validator
                </h2>
                <p className="text-xs text-slate-400">
                  CSV/JSON Extraction → SKU & Price Validation → Title/Description Generation → Edit → Approval → Shopify CSV/JSON Export
                </p>
              </div>
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-300">
                Template-Assisted Generation (Local Engine)
              </span>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs text-slate-300 mb-1">
                  Source Product Dataset
                </label>
                <select
                  value={listingDatasetId}
                  onChange={(e) => setListingDatasetId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
                >
                  <option value="">Demo Raw Product Feed (4 SKUs incl. 1 invalid)</option>
                  {datasets.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.rowCount} rows)
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={loadListingsFromDataset}
                className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
              >
                Extract & Generate Listings
              </button>

              <button
                type="button"
                onClick={async () => {
                  await createApproval({
                    id: `apr-bulk-${Date.now().toString(36)}`,
                    title: `Publish Bulk Catalog Batch (${validDraftCount} valid of ${productDrafts.length} SKUs)`,
                    description: `Bulk Product Listing workflow prepared ${validDraftCount} validated listings for storefront export.`,
                    departmentId: 'sales',
                    agentId: 'web-ecommerce',
                    agentName: 'E-commerce Website Agent',
                    requestedBy: 'Bulk Product Listing Workflow',
                    requestedAt: new Date().toISOString(),
                    riskLevel: validDraftCount < productDrafts.length ? 'Medium' : 'Low',
                    category: 'External Action',
                    impactSummary: `${validDraftCount} approved SKUs ready for Shopify/catalog import.`,
                    status: 'pending',
                  });
                  setFeedback('Submitted bulk catalog batch to Approval Center.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Submit Batch Approval
              </button>

              <button
                type="button"
                onClick={() => {
                  exportCsvFile(
                    'grownexa-shopify-listings.csv',
                    exportListingsToShopifyCsv(productDrafts),
                  );
                  setFeedback('Exported Shopify-formatted product CSV.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
              >
                <Download className="h-3.5 w-3.5" />
                Export Shopify CSV
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {productDrafts.map((item, idx) => (
              <div
                key={item.id}
                className={`glass-card rounded-2xl p-4 space-y-3 ${
                  item.validationErrors.length > 0 ? 'border-rose-500/40' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-cyan-300">
                      {item.sku || 'MISSING-SKU'}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {item.category}
                    </span>
                    {item.validationErrors.length > 0 ? (
                      <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2.5 py-0.5 text-[10px] font-semibold text-rose-300">
                        {item.validationErrors.join(' • ')}
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Valid SKU
                      </span>
                    )}
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.approved}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setProductDrafts((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, approved: checked } : p)),
                        );
                      }}
                      className="accent-cyan-500"
                    />
                    Include in Active Export
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">SKU</label>
                    <input
                      type="text"
                      value={item.sku}
                      onChange={(e) => {
                        const val = e.target.value;
                        setProductDrafts((prev) =>
                          prev.map((p, i) =>
                            i === idx
                              ? {
                                  ...p,
                                  sku: val,
                                  validationErrors: val.trim() && p.price > 0 ? [] : ['Check SKU/Price'],
                                }
                              : p,
                          ),
                        );
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">Generated SEO Title</label>
                    <input
                      type="text"
                      value={item.generatedTitle}
                      onChange={(e) => {
                        const val = e.target.value;
                        setProductDrafts((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, generatedTitle: val } : p)),
                        );
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Price ($)</label>
                    <input
                      type="number"
                      value={item.price}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setProductDrafts((prev) =>
                          prev.map((p, i) =>
                            i === idx
                              ? {
                                  ...p,
                                  price: val,
                                  validationErrors: p.sku.trim() && val > 0 ? [] : ['Check SKU/Price'],
                                }
                              : p,
                          ),
                        );
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Generated Product Description</label>
                  <textarea
                    rows={2}
                    value={item.generatedDescription}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProductDrafts((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, generatedDescription: val } : p,
                        ),
                      );
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-xs text-white"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
