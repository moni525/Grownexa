import type { DatasetRecord } from '../types/domain';

export interface SupplierCandidate {
  supplierId: string;
  name: string;
  category: string;
  unitCostUsd: number;
  leadTimeDays: number;
  otifRatePct: number;
  defectRatePct: number;
  moq: number;
  region: string;
}

export interface SupplierMatchCriteria {
  targetCategory: string;
  maxUnitCostUsd: number;
  maxLeadTimeDays: number;
  minOtifPct: number;
  maxMoq: number;
  priority: 'Balanced' | 'Lowest Cost' | 'Fastest Delivery' | 'Highest Quality';
}

export interface ScoredSupplier extends SupplierCandidate {
  compositeScore: number;
  costScore: number;
  speedScore: number;
  reliabilityScore: number;
  passesConstraints: boolean;
  failureReasons: string[];
  explanation: string;
}

export const SAMPLE_SUPPLIERS: SupplierCandidate[] = [
  {
    supplierId: 'SUP-101',
    name: 'Verve Glassworks Ltd.',
    category: 'Packaging & Bottles',
    unitCostUsd: 1.42,
    leadTimeDays: 14,
    otifRatePct: 97.4,
    defectRatePct: 0.4,
    moq: 500,
    region: 'North America',
  },
  {
    supplierId: 'SUP-102',
    name: 'Apex Cartons & EcoPack',
    category: 'Packaging & Bottles',
    unitCostUsd: 1.18,
    leadTimeDays: 11,
    otifRatePct: 95.8,
    defectRatePct: 0.6,
    moq: 1000,
    region: 'North America',
  },
  {
    supplierId: 'SUP-103',
    name: 'Nordic Botanicals Supply',
    category: 'Raw Ingredients',
    unitCostUsd: 4.85,
    leadTimeDays: 28,
    otifRatePct: 88.2,
    defectRatePct: 2.4,
    moq: 250,
    region: 'Europe',
  },
  {
    supplierId: 'SUP-104',
    name: 'Pacific Pure Extracts',
    category: 'Raw Ingredients',
    unitCostUsd: 5.15,
    leadTimeDays: 16,
    otifRatePct: 96.9,
    defectRatePct: 0.3,
    moq: 300,
    region: 'Asia-Pacific',
  },
  {
    supplierId: 'SUP-105',
    name: 'MetroPrint Labels & Foil',
    category: 'Packaging & Bottles',
    unitCostUsd: 0.94,
    leadTimeDays: 9,
    otifRatePct: 94.1,
    defectRatePct: 0.9,
    moq: 750,
    region: 'North America',
  },
];

function numVal(v: unknown, fallback: number): number {
  const cleaned = String(v ?? '').replace(/[$,%\s]/g, '');
  const n = Number(cleaned);
  return Number.isNaN(n) || cleaned === '' ? fallback : n;
}

export function extractSuppliersFromDataset(
  dataset?: DatasetRecord,
): { suppliers: SupplierCandidate[]; sourceLabel: string } {
  if (!dataset) {
    return { suppliers: SAMPLE_SUPPLIERS, sourceLabel: 'Demo Supplier Catalog' };
  }
  const rows =
    dataset.records && dataset.records.length > 0
      ? dataset.records
      : dataset.previewRows;

  const extracted: SupplierCandidate[] = [];
  rows.forEach((r, idx) => {
    const name = String(
      r.supplier_name ?? r.vendor ?? r.supplier ?? r.name ?? '',
    ).trim();
    if (!name) return;

    const otifRaw = r.otif_delivered ?? r.otif_pct ?? r.otif ?? 95;
    const otifPct =
      String(otifRaw).toLowerCase() === 'true'
        ? 98
        : String(otifRaw).toLowerCase() === 'false'
          ? 75
          : numVal(otifRaw, 92);

    extracted.push({
      supplierId: String(r.supplier_id ?? r.po_number ?? `SUP-${idx + 1}`),
      name,
      category: String(r.category ?? 'General Supply'),
      unitCostUsd: numVal(r.unit_cost ?? r.po_total_usd ?? r.cost ?? r.price, 25),
      leadTimeDays: numVal(r.lead_time_days ?? r.lead_time, 15),
      otifRatePct: otifPct,
      defectRatePct: numVal(r.defect_rate_pct ?? r.defect_rate, 0.8),
      moq: numVal(r.moq ?? r.min_order, 500),
      region: String(r.region ?? 'Global'),
    });
  });

  if (extracted.length === 0) {
    return { suppliers: SAMPLE_SUPPLIERS, sourceLabel: 'Demo Supplier Catalog (no supplier columns found in selected dataset)' };
  }

  // Deduplicate by supplier name averaging metrics
  const byName = new Map<string, SupplierCandidate[]>();
  extracted.forEach((s) => {
    const arr = byName.get(s.name) ?? [];
    arr.push(s);
    byName.set(s.name, arr);
  });

  const aggregated: SupplierCandidate[] = Array.from(byName.entries()).map(
    ([name, group]) => {
      const avg = (fn: (x: SupplierCandidate) => number) =>
        Math.round((group.reduce((a, b) => a + fn(b), 0) / group.length) * 100) /
        100;
      return {
        supplierId: group[0].supplierId,
        name,
        category: group[0].category,
        unitCostUsd: avg((x) => x.unitCostUsd),
        leadTimeDays: avg((x) => x.leadTimeDays),
        otifRatePct: avg((x) => x.otifRatePct),
        defectRatePct: avg((x) => x.defectRatePct),
        moq: group[0].moq,
        region: group[0].region,
      };
    },
  );

  return {
    suppliers: aggregated,
    sourceLabel: dataset.isDemo
      ? `Demo Dataset: ${dataset.name}`
      : `Uploaded Dataset: ${dataset.name}`,
  };
}

export function matchAndRankSuppliers(
  candidates: SupplierCandidate[],
  criteria: SupplierMatchCriteria,
): ScoredSupplier[] {
  const weights =
    criteria.priority === 'Lowest Cost'
      ? { cost: 0.55, speed: 0.2, rel: 0.25 }
      : criteria.priority === 'Fastest Delivery'
        ? { cost: 0.2, speed: 0.55, rel: 0.25 }
        : criteria.priority === 'Highest Quality'
          ? { cost: 0.2, speed: 0.2, rel: 0.6 }
          : { cost: 0.34, speed: 0.33, rel: 0.33 };

  const maxCostInSet = Math.max(...candidates.map((c) => c.unitCostUsd), 1);
  const maxLeadInSet = Math.max(...candidates.map((c) => c.leadTimeDays), 1);

  return candidates
    .filter(
      (s) =>
        !criteria.targetCategory ||
        criteria.targetCategory === 'All Categories' ||
        s.category.toLowerCase().includes(criteria.targetCategory.toLowerCase()),
    )
    .map((s) => {
      const failures: string[] = [];
      if (s.unitCostUsd > criteria.maxUnitCostUsd) {
        failures.push(`Cost $${s.unitCostUsd} > max $${criteria.maxUnitCostUsd}`);
      }
      if (s.leadTimeDays > criteria.maxLeadTimeDays) {
        failures.push(`Lead time ${s.leadTimeDays}d > max ${criteria.maxLeadTimeDays}d`);
      }
      if (s.otifRatePct < criteria.minOtifPct) {
        failures.push(`OTIF ${s.otifRatePct}% < min ${criteria.minOtifPct}%`);
      }
      if (s.moq > criteria.maxMoq) {
        failures.push(`MOQ ${s.moq} > max ${criteria.maxMoq}`);
      }

      const costScore = Math.max(
        10,
        Math.round((1 - s.unitCostUsd / (maxCostInSet * 1.2)) * 100),
      );
      const speedScore = Math.max(
        10,
        Math.round((1 - s.leadTimeDays / (maxLeadInSet * 1.25)) * 100),
      );
      const reliabilityScore = Math.max(
        0,
        Math.min(100, Math.round(s.otifRatePct - s.defectRatePct * 4)),
      );

      const compositeScore = Math.round(
        costScore * weights.cost +
          speedScore * weights.speed +
          reliabilityScore * weights.rel,
      );

      const passesConstraints = failures.length === 0;
      const explanation = passesConstraints
        ? `Meets all procurement constraints (${s.otifRatePct}% OTIF, ${s.leadTimeDays}d lead, $${s.unitCostUsd}/unit). Weighted for ${criteria.priority}.`
        : `Constraint mismatch: ${failures.join('; ')}.`;

      return {
        ...s,
        compositeScore,
        costScore,
        speedScore,
        reliabilityScore,
        passesConstraints,
        failureReasons: failures,
        explanation,
      };
    })
    .sort((a, b) => {
      if (a.passesConstraints !== b.passesConstraints) {
        return a.passesConstraints ? -1 : 1;
      }
      return b.compositeScore - a.compositeScore;
    });
}
