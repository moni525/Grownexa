import type {
  AgentExecutionMetric,
  ChartBreakdownPoint,
  DatasetRecord,
  DepartmentId,
} from '../types/domain';

export interface DatasetAnalysisSummary {
  rowsAnalyzed: number;
  numericSummaries: Array<{
    column: string;
    total: number;
    mean: number;
    min: number;
    max: number;
  }>;
  categoryBreakdown: ChartBreakdownPoint[];
  categoryColumnName?: string;
  metricColumnName?: string;
  missingCellsTotal: number;
  duplicateRows: number;
  departmentMetrics: AgentExecutionMetric[];
  findings: Array<{
    category: string;
    finding: string;
    impact: 'High' | 'Medium' | 'Low';
  }>;
  recommendations: string[];
}

function parseNumeric(val: unknown): number | null {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[$,€£¥\s,]/g, '');
    if (cleaned === '') return null;
    const n = Number(cleaned);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

export function analyzeDatasetForDepartment(
  dataset: DatasetRecord,
  departmentId: DepartmentId,
): DatasetAnalysisSummary {
  const rows =
    dataset.records && dataset.records.length > 0
      ? dataset.records
      : dataset.previewRows;

  const numericCols = dataset.columns.filter(
    (c) => c.detectedType === 'number' || c.detectedType === 'currency',
  );
  const stringCols = dataset.columns.filter(
    (c) => c.detectedType === 'string' && c.uniqueCount > 1 && c.uniqueCount <= 25,
  );

  const numericSummaries = numericCols.slice(0, 4).map((col) => {
    const nums = rows
      .map((r) => parseNumeric(r[col.name]))
      .filter((n): n is number => n !== null);
    const total = nums.reduce((acc, v) => acc + v, 0);
    const mean = nums.length > 0 ? total / nums.length : 0;
    const min = nums.length > 0 ? Math.min(...nums) : 0;
    const max = nums.length > 0 ? Math.max(...nums) : 0;
    return { column: col.name, total, mean, min, max };
  });

  // Prioritize domain-relevant metric column
  const preferredMetric =
    numericSummaries.find((s) =>
      /rev|amount|total|price|spend|cost|profit|value|sales|salary|rating|score/i.test(
        s.column,
      ),
    ) ?? numericSummaries[0];

  const categoryCol =
    stringCols.find((c) =>
      /channel|category|supplier|vendor|department|region|status|type|product/i.test(
        c.name,
      ),
    ) ?? stringCols[0];

  let categoryBreakdown: ChartBreakdownPoint[] = [];
  if (categoryCol && preferredMetric) {
    const grouped = new Map<string, number>();
    rows.forEach((r) => {
      const key = String(r[categoryCol.name] ?? 'Unknown').trim() || 'Unknown';
      const val = parseNumeric(r[preferredMetric.column]) ?? 0;
      grouped.set(key, (grouped.get(key) ?? 0) + val);
    });
    categoryBreakdown = Array.from(grouped.entries())
      .map(([label, value]) => ({ label, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  } else if (categoryCol) {
    const counts = new Map<string, number>();
    rows.forEach((r) => {
      const key = String(r[categoryCol.name] ?? 'Unknown').trim() || 'Unknown';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    categoryBreakdown = Array.from(counts.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }

  const missingCellsTotal = dataset.columns.reduce(
    (sum, c) => sum + c.missingCount,
    0,
  );

  const primaryLabel = preferredMetric
    ? `Sum(${preferredMetric.column})`
    : 'Rows Analyzed';
  const primaryValue = preferredMetric
    ? preferredMetric.total.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : rows.length.toLocaleString();

  const secondaryLabel = preferredMetric
    ? `Avg(${preferredMetric.column})`
    : 'Quality Score';
  const secondaryValue = preferredMetric
    ? preferredMetric.mean.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : `${dataset.qualityScore}%`;

  const departmentMetrics: AgentExecutionMetric[] = [
    {
      label: primaryLabel,
      value: primaryValue,
      delta: `${rows.length} rows scanned`,
      tone: 'positive',
    },
    {
      label: secondaryLabel,
      value: secondaryValue,
      delta: preferredMetric ? `Range: ${preferredMetric.min}–${preferredMetric.max}` : undefined,
      tone: 'neutral',
    },
    {
      label: 'Data Quality',
      value: `${dataset.qualityScore}%`,
      delta: `${missingCellsTotal} missing • ${dataset.duplicateRows} dupes`,
      tone: dataset.qualityScore >= 90 ? 'positive' : 'warning',
    },
  ];

  const topGroup = categoryBreakdown[0];
  const findings: DatasetAnalysisSummary['findings'] = [
    {
      category: 'Dataset Telemetry',
      finding: `Computed statistics across ${rows.length} records and ${dataset.columnCount} columns in "${dataset.name}" (${dataset.isDemo ? 'Demo Sample' : 'Uploaded Dataset'}).`,
      impact: 'High',
    },
  ];

  if (topGroup && categoryCol) {
    findings.push({
      category: `Top ${categoryCol.name}`,
      finding: `"${topGroup.label}" leads ${
        preferredMetric ? preferredMetric.column : 'record volume'
      } at ${topGroup.value.toLocaleString()} across analyzed rows.`,
      impact: 'High',
    });
  }

  if (missingCellsTotal > 0 || dataset.duplicateRows > 0) {
    findings.push({
      category: 'Data Hygiene Alert',
      finding: `Detected ${missingCellsTotal} missing cell(s) and ${dataset.duplicateRows} duplicate row(s). Cleaning recommended before automated execution.`,
      impact: 'Medium',
    });
  }

  const recommendations = [
    topGroup && categoryCol
      ? `Focus ${departmentId} optimization on "${topGroup.label}" (${categoryCol.name}), which accounts for the largest share (${topGroup.value.toLocaleString()}).`
      : `Attach additional categorized columns to unlock segment-level optimization for ${departmentId}.`,
    missingCellsTotal > 0
      ? `Resolve ${missingCellsTotal} missing values in Dataset Management to raise quality above ${Math.min(100, dataset.qualityScore + 4)}%.`
      : `Dataset hygiene is strong (${dataset.qualityScore}% quality); safe for downstream workflow automation.`,
    `Export the structured report or route findings through Multi-Agent Orchestration for cross-department alignment.`,
  ];

  return {
    rowsAnalyzed: rows.length,
    numericSummaries,
    categoryBreakdown,
    categoryColumnName: categoryCol?.name,
    metricColumnName: preferredMetric?.column,
    missingCellsTotal,
    duplicateRows: dataset.duplicateRows,
    departmentMetrics,
    findings,
    recommendations,
  };
}
