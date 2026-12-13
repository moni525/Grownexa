import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  History,
  Lock,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
} from 'lucide-react';
import { AGENT_MAP } from '../data/agents';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../data/departments';
import { useGrownexa } from '../context/grownexaStore';
import type { DatasetRecord, DepartmentId } from '../types/domain';
import {
  cleanDatasetRecord,
  exportDatasetToCsv,
  parseUploadedDatasetFile,
} from '../utils/datasetParser';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '../components/ui/StateFeedback';
import { DepartmentBadge } from '../components/ui/StatusBadge';

export const DatasetsPage: React.FC = () => {
  const {
    datasets,
    addDataset,
    updateDataset,
    deleteDataset,
    updateDatasetDepartments,
  } = useGrownexa();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedId, setSelectedId] = useState<string>(datasets[0]?.id ?? '');
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedDataset: DatasetRecord | undefined =
    datasets.find((d) => d.id === selectedId) ?? datasets[0];

  const handleFile = async (file: File) => {
    setError(null);
    setSuccessMsg(null);
    setParsing(true);
    try {
      const parsed = await parseUploadedDatasetFile(file);
      await addDataset(parsed);
      setSelectedId(parsed.id);
      setSuccessMsg(
        `Parsed "${parsed.fileName}" (${parsed.rowCount} rows, ${parsed.columnCount} columns, ${parsed.qualityScore}% quality score).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse dataset file.');
    } finally {
      setParsing(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const toggleDatasetDepartment = (deptId: DepartmentId) => {
    if (!selectedDataset) return;
    const exists = selectedDataset.mappedDepartments.includes(deptId);
    const next = exists
      ? selectedDataset.mappedDepartments.filter((d) => d !== deptId)
      : [...selectedDataset.mappedDepartments, deptId];
    updateDatasetDepartments(selectedDataset.id, next);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Dataset Management & Profiling
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Upload CSV or JSON datasets for instant schema profiling, missing/duplicate
            checks, preview, and department mapping.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:brightness-110 transition"
        >
          <UploadCloud className="h-4 w-4" />
          Select File to Upload
        </button>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition ${
          dragging
            ? 'border-cyan-400 bg-cyan-500/10'
            : 'border-slate-700/80 bg-slate-900/45 hover:border-cyan-500/50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.json,.xlsx,.xls,.pdf,.docx"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = '';
          }}
        />
        <UploadCloud className="mx-auto h-8 w-8 text-cyan-400 mb-2" />
        <p className="text-sm font-semibold text-white">
          Drag & drop a business dataset here, or click to browse
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Tabular profiling for CSV, XLSX, XLS & JSON • Server-side document extraction for PDF & DOCX
        </p>
      </div>

      {parsing && <LoadingState label="Profiling dataset columns, types, and quality score..." />}
      {error && <ErrorState title="Dataset Upload Error" message={error} />}
      {successMsg && (
        <SuccessBanner message={successMsg} onDismiss={() => setSuccessMsg(null)} />
      )}

      {datasets.length === 0 ? (
        <EmptyState
          title="No Datasets Available"
          description="Upload a CSV or JSON file above to preview records and map columns to AI departments."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Dataset List */}
          <div className="lg:col-span-4 space-y-3">
            {datasets.map((ds) => {
              const active = selectedDataset?.id === ds.id;
              return (
                <div
                  key={ds.id}
                  onClick={() => setSelectedId(ds.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    active
                      ? 'border-cyan-400/60 bg-blue-600/15'
                      : 'border-slate-800 bg-slate-900/55 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileSpreadsheet className="h-4 w-4 text-cyan-400 shrink-0" />
                      <p className="text-xs font-semibold text-white truncate">{ds.name}</p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        ds.isDemo
                          ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {ds.isDemo ? 'Demo' : 'Uploaded'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400 font-mono">
                    {ds.fileType} • {ds.rowCount.toLocaleString()} rows • {ds.columnCount} cols •{' '}
                    {ds.qualityScore}% quality
                  </p>
                </div>
              );
            })}
          </div>

          {/* Dataset Inspector & Preview */}
          {selectedDataset && (
            <div className="lg:col-span-8 glass-card rounded-2xl p-5 sm:p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-cyan-400" />
                    <h2 className="text-base font-bold text-white">{selectedDataset.name}</h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    File: {selectedDataset.fileName} • Duplicate rows detected:{' '}
                    {selectedDataset.duplicateRows}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedDataset.accessLevel ?? 'Organization'}
                    onChange={(e) =>
                      updateDataset({
                        ...selectedDataset,
                        accessLevel: e.target.value as DatasetRecord['accessLevel'],
                      })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
                    aria-label="Dataset access control"
                  >
                    <option value="Organization">Access: Organization</option>
                    <option value="Admin Only">Access: Admin Only</option>
                    <option value="Restricted">Access: Restricted</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      const cleaned = cleanDatasetRecord(selectedDataset);
                      await updateDataset(cleaned);
                      setSuccessMsg(
                        `Cleaned "${cleaned.name}" — quality score is now ${cleaned.qualityScore}% (${cleaned.duplicateRows} duplicates).`,
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 transition"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Clean Data
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const csv = exportDatasetToCsv(selectedDataset);
                      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${selectedDataset.name}-processed.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                      setSuccessMsg(`Exported "${selectedDataset.name}-processed.csv".`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600 transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteDataset(selectedDataset.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>

              {selectedDataset.versions && selectedDataset.versions.length > 0 && (
                <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                    <History className="h-3.5 w-3.5 text-cyan-400" />
                    Latest Version: v{selectedDataset.versions[0].version} — {selectedDataset.versions[0].note}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Lock className="h-3 w-3 text-violet-400" />
                    {selectedDataset.accessLevel ?? 'Organization'}
                  </span>
                </div>
              )}

              {/* Department Mapping Controls */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Mapped AI Departments (Click to Toggle)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {DEPARTMENTS.map((d) => {
                    const mapped = selectedDataset.mappedDepartments.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => toggleDatasetDepartment(d.id)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                          mapped
                            ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {mapped && <CheckCircle2 className="inline h-3 w-3 mr-1 text-cyan-400" />}
                        {d.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recommended Agents */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Recommended Agent Workspaces
                  </h3>
                  <Link
                    to={`/app/orchestration?dataset=${selectedDataset.id}`}
                    className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
                  >
                    Run Multi-Agent Plan with this Dataset →
                  </Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedDataset.recommendedAgents.map((id) => {
                    const ag = AGENT_MAP[id];
                    if (!ag) return null;
                    return (
                      <Link
                        key={id}
                        to={`/app/agents/${ag.id}?dataset=${selectedDataset.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-blue-500/20 transition"
                      >
                        <Sparkles className="h-3 w-3 text-cyan-400" />
                        {ag.name}
                        <DepartmentBadge department={DEPARTMENT_MAP[ag.departmentId]} />
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Column Schema Profile */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Column Profile ({selectedDataset.columns.length})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/90 text-slate-400">
                      <tr>
                        <th className="px-3 py-2 font-medium">Column</th>
                        <th className="px-3 py-2 font-medium">Detected Type</th>
                        <th className="px-3 py-2 font-medium">Missing</th>
                        <th className="px-3 py-2 font-medium">Unique</th>
                        <th className="px-3 py-2 font-medium">Sample Values</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {selectedDataset.columns.map((col) => (
                        <tr key={col.name} className="bg-slate-950/40">
                          <td className="px-3 py-2 font-mono text-white">{col.name}</td>
                          <td className="px-3 py-2 text-cyan-300">{col.detectedType}</td>
                          <td className="px-3 py-2 text-slate-300">{col.missingCount}</td>
                          <td className="px-3 py-2 text-slate-300">{col.uniqueCount}</td>
                          <td className="px-3 py-2 text-slate-400 truncate max-w-[200px]">
                            {col.sampleValues.join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Row Preview */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Data Preview (Top {selectedDataset.previewRows.length} Rows)
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/90 text-slate-400">
                      <tr>
                        {selectedDataset.columns.map((col) => (
                          <th key={col.name} className="px-3 py-2 font-medium whitespace-nowrap">
                            {col.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {selectedDataset.previewRows.map((row, rIdx) => (
                        <tr key={rIdx} className="bg-slate-950/40">
                          {selectedDataset.columns.map((col) => (
                            <td
                              key={col.name}
                              className="px-3 py-2 text-slate-200 whitespace-nowrap font-mono text-[11px]"
                            >
                              {String(row[col.name] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
