import type {
  AgentExecutionMetric,
  AgentExecutionResult,
  ChartBreakdownPoint,
  DatasetRecord,
} from '../types/domain';

export interface ReferenceEngineOutput {
  engineName: string;
  specFile: string;
  usedBuiltInSample: boolean;
  summary: string;
  confidenceScore: number;
  metrics: AgentExecutionMetric[];
  chartTitle?: string;
  chartBreakdown?: ChartBreakdownPoint[];
  structuredFindings: AgentExecutionResult['structuredFindings'];
  recommendations: string[];
  risksAndChecks: string[];
  rawDetails: Record<string, unknown>;
}

type Row = Record<string, string | number>;

function getDatasetRows(dataset?: DatasetRecord): Row[] {
  if (!dataset) return [];
  return dataset.records && dataset.records.length > 0
    ? dataset.records
    : dataset.previewRows;
}

function parseSecondaryRows(rawJson?: string | number): Row[] {
  if (typeof rawJson !== 'string' || !rawJson.trim()) return [];
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    return Array.isArray(parsed) ? (parsed as Row[]) : [];
  } catch {
    return [];
  }
}

function findColumn(rows: Row[], candidates: string[]): string | undefined {
  if (rows.length === 0) return undefined;
  const keys = Object.keys(rows[0]);
  for (const cand of candidates) {
    const exact = keys.find((k) => k.toLowerCase() === cand.toLowerCase());
    if (exact) return exact;
  }
  for (const cand of candidates) {
    const partial = keys.find((k) => k.toLowerCase().includes(cand.toLowerCase()));
    if (partial) return partial;
  }
  return undefined;
}

function toNumber(val: unknown): number | null {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[$,€£¥%,\s]/g, '');
    if (cleaned === '') return null;
    const n = Number(cleaned);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

function runLedgerEngine(rows: Row[], datasetName?: string): ReferenceEngineOutput {
  const sampleRows: Row[] = [
    { Date: '2025-07-01', Description: 'Customer Payment', Account: 'Accounts Receivable', Debit: 0, Credit: 500 },
    { Date: '2025-07-01', Description: 'Revenue Recorded', Account: 'Revenue', Debit: 500, Credit: 0 },
    { Date: '2025-07-02', Description: 'Office Supplies', Account: 'Office Supplies', Debit: 100, Credit: 0 },
    { Date: '2025-07-02', Description: 'Cash Paid', Account: 'Cash', Debit: 100, Credit: 0 },
    { Date: '2025-07-03', Description: 'Consulting Income', Account: 'Revenue', Debit: 0, Credit: 1500 },
  ];
  const debitCol = findColumn(rows, ['debit']);
  const creditCol = findColumn(rows, ['credit']);
  const useUploaded = rows.length > 0 && Boolean(debitCol || creditCol);
  const active = useUploaded ? rows : sampleRows;

  const dCol = useUploaded ? debitCol : 'Debit';
  const cCol = useUploaded ? creditCol : 'Credit';
  const acctCol = useUploaded
    ? findColumn(active, ['account', 'category', 'description']) ?? 'Account'
    : 'Account';

  let totalDebits = 0;
  let totalCredits = 0;
  const accountTotals = new Map<string, number>();

  active.forEach((row) => {
    const d = dCol ? (toNumber(row[dCol]) ?? 0) : 0;
    const c = cCol ? (toNumber(row[cCol]) ?? 0) : 0;
    totalDebits += d;
    totalCredits += c;
    const acct = String(row[acctCol] ?? 'General');
    accountTotals.set(acct, (accountTotals.get(acct) ?? 0) + Math.abs(d - c));
  });

  const imbalance = Math.round((totalDebits - totalCredits) * 100) / 100;
  const balanced = Math.abs(imbalance) < 0.01;
  const srcLabel = useUploaded ? `uploaded dataset "${datasetName}"` : 'built-in spec ledger sample';

  return {
    engineName: 'Ledger Trial Balance Engine',
    specFile: 'agents/2.md',
    usedBuiltInSample: !useUploaded,
    summary: `[RULE-BASED ENGINE] Reconciled ${active.length} journal entries from ${srcLabel}. Total Debits: $${totalDebits.toLocaleString()}, Total Credits: $${totalCredits.toLocaleString()}, Net Imbalance: $${imbalance.toLocaleString()} (${balanced ? 'Balanced' : 'Imbalance Detected'}).`,
    confidenceScore: 0.96,
    metrics: [
      { label: 'Total Debits', value: `$${totalDebits.toLocaleString()}`, tone: 'neutral' },
      { label: 'Total Credits', value: `$${totalCredits.toLocaleString()}`, tone: 'neutral' },
      {
        label: 'Ledger Balance',
        value: balanced ? 'Balanced ($0)' : `Off by $${Math.abs(imbalance).toLocaleString()}`,
        tone: balanced ? 'positive' : 'negative',
      },
    ],
    chartTitle: 'Entry Volume by Ledger Account',
    chartBreakdown: Array.from(accountTotals.entries())
      .slice(0, 6)
      .map(([label, value]) => ({ label, value: Math.round(value * 100) / 100 })),
    structuredFindings: [
      {
        category: 'Trial Balance Check',
        finding: balanced
          ? `All ${active.length} rows reconcile identically ($${totalDebits.toLocaleString()}).`
          : `Debit/Credit discrepancy of $${imbalance.toLocaleString()} detected across ${active.length} entries; review unposted contra entries.`,
        impact: balanced ? 'Low' : 'High',
      },
    ],
    recommendations: [
      balanced
        ? 'Close ledger period and archive verified trial balance export.'
        : `Investigate offsetting entry for $${Math.abs(imbalance).toLocaleString()} before closing books.`,
      'Connect GPT narrative explanation via remote LLM gateway when external service is online.',
    ],
    risksAndChecks: [
      useUploaded
        ? `Computed deterministically from ${active.length} uploaded rows.`
        : 'Executed against built-in reference ledger sample; attach a CSV with Debit/Credit columns to audit real entries.',
    ],
    rawDetails: { totalDebits, totalCredits, imbalance, rowCount: active.length },
  };
}

function runFraudZScoreEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
  datasetName?: string,
): ReferenceEngineOutput {
  const sampleRows: Row[] = [
    { TransactionID: 'TX-0001', Amount: 192.4, Type: 'Payment', Account: 'A101' },
    { TransactionID: 'TX-0002', Amount: 215.1, Type: 'Payment', Account: 'A102' },
    { TransactionID: 'TX-0003', Amount: 184.9, Type: 'Transfer', Account: 'A101' },
    { TransactionID: 'TX-0004', Amount: 229.0, Type: 'Refund', Account: 'A103' },
    { TransactionID: 'TX-0005', Amount: 198.2, Type: 'Payment', Account: 'A102' },
    { TransactionID: 'TX-0006', Amount: 205.5, Type: 'Payment', Account: 'A101' },
    { TransactionID: 'TX-0007', Amount: 1850.0, Type: 'Withdrawal', Account: 'A103' },
  ];
  const amtCol = findColumn(rows, ['amount', 'total', 'revenue', 'spend', 'value']);
  const useUploaded = rows.length > 2 && Boolean(amtCol);
  const active = useUploaded ? rows : sampleRows;
  const col = useUploaded ? amtCol! : 'Amount';
  const idCol = findColumn(active, ['transaction', 'id', 'sku', 'vendor', 'order']) ?? col;

  const numericEntries = active
    .map((r, idx) => ({
      id: String(r[idCol] ?? `Row-${idx + 1}`),
      amount: toNumber(r[col]),
      type: String(r[findColumn(active, ['type', 'category', 'account']) ?? ''] ?? 'Transaction'),
    }))
    .filter((x): x is { id: string; amount: number; type: string } => x.amount !== null);

  const amounts = numericEntries.map((e) => e.amount);
  const mean = amounts.reduce((s, a) => s + a, 0) / Math.max(amounts.length, 1);
  const variance =
    amounts.reduce((s, a) => s + (a - mean) ** 2, 0) / Math.max(amounts.length, 1);
  const std = Math.sqrt(variance) || 1;

  const zCutoff = Number(inputs.zScoreThreshold ?? 2.5) || 2.5;
  const hardThreshold = Number(inputs.threshold ?? 2500) || 2500;

  const flagged = numericEntries
    .map((entry) => ({
      ...entry,
      zScore: Math.abs((entry.amount - mean) / std),
    }))
    .filter((e) => e.zScore >= zCutoff || e.amount >= hardThreshold)
    .sort((a, b) => b.zScore - a.zScore);

  const srcLabel = useUploaded ? `"${datasetName}"` : 'built-in fraud sample';

  return {
    engineName: 'Statistical Z-Score Fraud Guard',
    specFile: 'agents/4.md',
    usedBuiltInSample: !useUploaded,
    summary: `[RULE-BASED ENGINE] Evaluated ${numericEntries.length} transactions from ${srcLabel} (mean: $${mean.toFixed(2)}, std dev: $${std.toFixed(2)}). Flagged ${flagged.length} outlier(s) with |Z| >= ${zCutoff} or Amount >= $${hardThreshold.toLocaleString()}.`,
    confidenceScore: 0.94,
    metrics: [
      { label: 'Mean Amount', value: `$${mean.toFixed(2)}`, tone: 'neutral' },
      { label: 'Outliers Flagged', value: `${flagged.length} Tx`, tone: flagged.length > 0 ? 'warning' : 'positive' },
      {
        label: 'Peak Z-Score',
        value: flagged[0] ? `${flagged[0].zScore.toFixed(2)}σ` : 'Normal (<2σ)',
        tone: flagged[0] ? 'negative' : 'positive',
      },
    ],
    chartTitle: 'Top Transactions vs. Baseline',
    chartBreakdown: numericEntries
      .slice()
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
      .map((e) => ({ label: e.id.slice(0, 14), value: Math.round(e.amount * 100) / 100 })),
    structuredFindings: [
      {
        category: 'Z-Score Anomaly Scan',
        finding:
          flagged.length > 0
            ? `Highest outlier: ${flagged[0].id} at $${flagged[0].amount.toLocaleString()} (Z = ${flagged[0].zScore.toFixed(2)}σ).`
            : `No transactions exceeded |Z| >= ${zCutoff} or $${hardThreshold.toLocaleString()}.`,
        impact: flagged.length > 0 ? 'High' : 'Low',
      },
    ],
    recommendations:
      flagged.length > 0
        ? [
            `Hold and manually verify ${flagged.slice(0, 3).map((f) => f.id).join(', ')} in Approval Center.`,
            'Compare merchant/account velocity over the prior 72-hour window.',
          ]
        : ['Maintain current Z-score monitoring threshold on automated settlement batches.'],
    risksAndChecks: [
      'Deterministic Z-score detection requires human approval before freezing payouts.',
    ],
    rawDetails: { mean, std, zCutoff, flaggedCount: flagged.length, topFlagged: flagged.slice(0, 5) },
  };
}

function runInvoicingEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
): ReferenceEngineOutput {
  const clientName = String(inputs.clientName || 'Client Account');
  const taxRatePct = Number(inputs.taxRatePct ?? 0) || 0;
  const discountPct = Number(inputs.discountPct ?? 0) || 0;

  let items: Array<{ description: string; hours: number; rate: number }> = [];
  if (typeof inputs.lineItemsJson === 'string' && inputs.lineItemsJson.trim()) {
    try {
      const parsed = JSON.parse(inputs.lineItemsJson) as Array<Record<string, unknown>>;
      if (Array.isArray(parsed)) {
        items = parsed.map((item, idx) => ({
          description: String(item.description ?? item.item ?? `Service #${idx + 1}`),
          hours: toNumber(item.hours ?? item.qty ?? item.quantity ?? 1) ?? 1,
          rate: toNumber(item.rate ?? item.price ?? item.unitPrice ?? 0) ?? 0,
        }));
      }
    } catch {
      // fallback line parsing "Service: 10 x 150"
      items = inputs.lineItemsJson
        .split('\n')
        .map((line, idx) => {
          const match = line.match(/(\d+(?:\.\d+)?)\s*[x*@]\s*\$?(\d+(?:\.\d+)?)/i);
          if (!match) return null;
          return {
            description: line.split(':')[0]?.trim() || `Line Item #${idx + 1}`,
            hours: Number(match[1]),
            rate: Number(match[2]),
          };
        })
        .filter((x): x is { description: string; hours: number; rate: number } => Boolean(x));
    }
  }

  if (items.length === 0 && rows.length > 0) {
    const qtyCol = findColumn(rows, ['hour', 'qty', 'quantity', 'units']);
    const rateCol = findColumn(rows, ['rate', 'price', 'amount', 'cost']);
    const descCol = findColumn(rows, ['desc', 'service', 'product', 'item']) ?? 'Item';
    items = rows.slice(0, 15).map((r, i) => ({
      description: String(r[descCol] ?? `Line #${i + 1}`),
      hours: qtyCol ? (toNumber(r[qtyCol]) ?? 1) : 1,
      rate: rateCol ? (toNumber(r[rateCol]) ?? 0) : 0,
    }));
  }

  if (items.length === 0) {
    items = [{ description: 'Advisory Services', hours: 10, rate: 150 }];
  }

  const lineBreakdown = items.map((it) => ({
    ...it,
    lineTotal: Math.round(it.hours * it.rate * 100) / 100,
  }));
  const subtotal = lineBreakdown.reduce((s, l) => s + l.lineTotal, 0);
  const discountAmount = Math.round(subtotal * (discountPct / 100) * 100) / 100;
  const taxableBase = subtotal - discountAmount;
  const taxAmount = Math.round(taxableBase * (taxRatePct / 100) * 100) / 100;
  const totalPayable = Math.round((taxableBase + taxAmount) * 100) / 100;

  return {
    engineName: 'Automated Invoice Calculator',
    specFile: 'agents/5.md',
    usedBuiltInSample: false,
    summary: `[RULE-BASED ENGINE] Computed invoice for ${clientName} across ${lineBreakdown.length} line items. Subtotal: $${subtotal.toLocaleString()}, Discount: -$${discountAmount.toLocaleString()}, Tax (${taxRatePct}%): $${taxAmount.toLocaleString()}, Total Due: $${totalPayable.toLocaleString()}.`,
    confidenceScore: 0.98,
    metrics: [
      { label: 'Subtotal', value: `$${subtotal.toLocaleString()}`, tone: 'neutral' },
      { label: `Tax (${taxRatePct}%)`, value: `$${taxAmount.toLocaleString()}`, tone: 'neutral' },
      { label: 'Total Payable', value: `$${totalPayable.toLocaleString()}`, tone: 'positive' },
    ],
    chartTitle: 'Invoice Line-Item Totals ($)',
    chartBreakdown: lineBreakdown.slice(0, 6).map((l) => ({
      label: l.description.slice(0, 18),
      value: l.lineTotal,
    })),
    structuredFindings: [
      {
        category: 'Invoice Computation',
        finding: lineBreakdown
          .map((l) => `${l.description}: ${l.hours} × $${l.rate} = $${l.lineTotal.toLocaleString()}`)
          .join(' | '),
        impact: 'High',
      },
    ],
    recommendations: [
      `Issue Net-15 payment link to ${clientName} for $${totalPayable.toLocaleString()}.`,
      'Export JSON report for accounting ERP sync.',
    ],
    risksAndChecks: [
      'Verify client tax-exempt status and purchase order reference before dispatching.',
    ],
    rawDetails: { clientName, lineBreakdown, subtotal, discountAmount, taxAmount, totalPayable },
  };
}

function runExpenseComplianceEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
  datasetName?: string,
): ReferenceEngineOutput {
  const sampleRows: Row[] = [
    { Date: '2025-07-01', Description: 'Flight to NYC', Category: 'Travel', Amount: 450 },
    { Date: '2025-07-02', Description: 'Hotel Stay', Category: 'Lodging', Amount: 600 },
    { Date: '2025-07-03', Description: 'Team Dinner', Category: 'Meals', Amount: 180 },
    { Date: '2025-07-03', Description: 'Taxi', Category: 'Transport', Amount: 45 },
    { Date: '2025-07-04', Description: 'Conference Fee', Category: 'Training', Amount: 1200 },
  ];
  const amtCol = findColumn(rows, ['amount', 'spend', 'cost', 'expense', 'price']);
  const catCol = findColumn(rows, ['category', 'type', 'department']);
  const useUploaded = rows.length > 0 && Boolean(amtCol);
  const active = useUploaded ? rows : sampleRows;
  const aKey = useUploaded ? amtCol! : 'Amount';
  const cKey = useUploaded ? (catCol ?? 'Category') : 'Category';

  const caps: Record<string, number> = {
    meals: Number(inputs.mealsCap ?? 100) || 100,
    travel: Number(inputs.travelCap ?? 500) || 500,
    training: 1000,
  };

  let totalSpend = 0;
  const byCategory = new Map<string, number>();
  const violations: Array<{ description: string; category: string; amount: number; cap: number }> = [];

  active.forEach((row, idx) => {
    const amt = toNumber(row[aKey]) ?? 0;
    const category = String(row[cKey] ?? 'Uncategorized');
    const desc = String(row[findColumn(active, ['description', 'vendor', 'merchant', 'name']) ?? ''] ?? `${category} #${idx + 1}`);
    totalSpend += amt;
    byCategory.set(category, (byCategory.get(category) ?? 0) + amt);

    const catLower = category.toLowerCase();
    for (const [policyKey, cap] of Object.entries(caps)) {
      if (catLower.includes(policyKey) && amt > cap) {
        violations.push({ description: desc, category, amount: amt, cap });
      }
    }
  });

  const srcLabel = useUploaded ? `"${datasetName}"` : 'built-in expense policy sample';

  return {
    engineName: 'Expense Policy Cap Compliance Engine',
    specFile: 'agents/6.md',
    usedBuiltInSample: !useUploaded,
    summary: `[RULE-BASED ENGINE] Audited ${active.length} expenses ($${totalSpend.toLocaleString()} total) from ${srcLabel}. Found ${violations.length} cap violation(s) against Travel ($${caps.travel}), Meals ($${caps.meals}), and Training ($${caps.training}).`,
    confidenceScore: 0.95,
    metrics: [
      { label: 'Total Audited Spend', value: `$${totalSpend.toLocaleString()}`, tone: 'neutral' },
      { label: 'Policy Violations', value: `${violations.length} Items`, tone: violations.length > 0 ? 'warning' : 'positive' },
      { label: 'Meal / Travel Caps', value: `$${caps.meals} / $${caps.travel}`, tone: 'neutral' },
    ],
    chartTitle: 'Spend by Expense Category ($)',
    chartBreakdown: Array.from(byCategory.entries())
      .slice(0, 6)
      .map(([label, value]) => ({ label, value: Math.round(value * 100) / 100 })),
    structuredFindings: [
      {
        category: 'Policy Cap Violations',
        finding:
          violations.length > 0
            ? violations
                .slice(0, 4)
                .map((v) => `${v.description} (${v.category}): $${v.amount} exceeds $${v.cap} cap`)
                .join(' • ')
            : 'All audited expenses fall within configured reimbursement caps.',
        impact: violations.length > 0 ? 'High' : 'Low',
      },
    ],
    recommendations:
      violations.length > 0
        ? [
            `Require manager receipts for ${violations.map((v) => v.description).join(', ')}.`,
            'Automate pre-spend card limits at policy cap thresholds.',
          ]
        : ['Policy adherence is 100%; queue standard reimbursement batch.'],
    risksAndChecks: [
      'Policy caps enforced deterministically via Travel/Meals/Training rules.',
    ],
    rawDetails: { totalSpend, violations, caps },
  };
}

function runFinancialRiskEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
): ReferenceEngineOutput {
  let debtToEquity = Number(inputs.debtToEquity ?? 1.4);
  let liquidityRatio = Number(inputs.liquidityRatio ?? 1.65);
  let creditScore = Number(inputs.creditScore ?? 710);

  if (rows.length > 0) {
    rows.forEach((r) => {
      const m = String(r[findColumn(rows, ['metric', 'name', 'indicator']) ?? ''] ?? '').toLowerCase();
      const v = toNumber(r[findColumn(rows, ['value', 'score', 'ratio']) ?? '']);
      if (v === null) return;
      if (m.includes('debt')) debtToEquity = v;
      if (m.includes('liquidity')) liquidityRatio = v;
      if (m.includes('credit')) creditScore = v;
    });
  }

  let riskPoints = 0;
  if (debtToEquity > 2.0) riskPoints += 35;
  else if (debtToEquity > 1.2) riskPoints += 15;

  if (liquidityRatio < 1.0) riskPoints += 35;
  else if (liquidityRatio < 1.5) riskPoints += 15;

  if (creditScore < 640) riskPoints += 30;
  else if (creditScore < 700) riskPoints += 15;

  const tier = riskPoints >= 50 ? 'High' : riskPoints >= 25 ? 'Medium' : 'Low';

  return {
    engineName: 'Financial Ratio Risk Scorer',
    specFile: 'agents/7.md',
    usedBuiltInSample: rows.length === 0,
    summary: `[RULE-BASED ENGINE] Evaluated D/E (${debtToEquity}x), Liquidity (${liquidityRatio}x), and Credit Score (${creditScore}). Composite risk index: ${riskPoints}/100 (${tier} Risk).`,
    confidenceScore: 0.94,
    metrics: [
      { label: 'Risk Tier', value: `${tier} (${riskPoints}/100)`, tone: tier === 'High' ? 'negative' : tier === 'Medium' ? 'warning' : 'positive' },
      { label: 'Debt-to-Equity', value: `${debtToEquity}x`, tone: debtToEquity > 2 ? 'negative' : 'neutral' },
      { label: 'Liquidity Ratio', value: `${liquidityRatio}x`, tone: liquidityRatio < 1.2 ? 'warning' : 'positive' },
    ],
    chartTitle: 'Risk Contribution Factors',
    chartBreakdown: [
      { label: 'Debt Leverage', value: debtToEquity > 2 ? 35 : debtToEquity > 1.2 ? 15 : 5 },
      { label: 'Liquidity Stress', value: liquidityRatio < 1 ? 35 : liquidityRatio < 1.5 ? 15 : 5 },
      { label: 'Credit Standing', value: creditScore < 640 ? 30 : creditScore < 700 ? 15 : 5 },
    ],
    structuredFindings: [
      {
        category: 'Composite Risk Score',
        finding: `D/E at ${debtToEquity}x (${debtToEquity > 2 ? 'Elevated' : 'Controlled'}), Current Liquidity at ${liquidityRatio}x (${liquidityRatio < 1.2 ? 'Tight working capital' : 'Healthy buffer'}).`,
        impact: tier === 'High' ? 'High' : 'Medium',
      },
    ],
    recommendations: [
      liquidityRatio < 1.2 ? 'Preserve 45+ days operating cash reserve by slowing discretionary POs.' : 'Working capital covenant buffer is healthy.',
      'Re-run stress scenario monthly or attach latest balance sheet ratio CSV.',
    ],
    risksAndChecks: ['Deterministic financial ratio scoring; consult CFO before debt restructuring.'],
    rawDetails: { debtToEquity, liquidityRatio, creditScore, riskPoints, tier },
  };
}

function runBudgetOptimizationEngine(rows: Row[], datasetName?: string): ReferenceEngineOutput {
  const sampleRows: Row[] = [
    { Department: 'Marketing', Allocated: 80000, Actual: 95000 },
    { Department: 'Sales', Allocated: 60000, Actual: 58000 },
    { Department: 'Engineering', Allocated: 150000, Actual: 140000 },
    { Department: 'HR', Allocated: 40000, Actual: 30000 },
    { Department: 'IT', Allocated: 50000, Actual: 60000 },
    { Department: 'Operations', Allocated: 70000, Actual: 85000 },
  ];
  const allocCol = findColumn(rows, ['allocated', 'budget', 'planned']);
  const actualCol = findColumn(rows, ['actual', 'spent', 'spending', 'cost']);
  const useUploaded = rows.length > 0 && Boolean(allocCol && actualCol);
  const active = useUploaded ? rows : sampleRows;
  const dCol = findColumn(active, ['department', 'category', 'team', 'channel']) ?? 'Department';
  const aCol = useUploaded ? allocCol! : 'Allocated';
  const sCol = useUploaded ? actualCol! : 'Actual';

  let totalAlloc = 0;
  let totalActual = 0;
  const variances = active.map((r) => {
    const dept = String(r[dCol] ?? 'General');
    const allocated = toNumber(r[aCol]) ?? 0;
    const actual = toNumber(r[sCol]) ?? 0;
    totalAlloc += allocated;
    totalActual += actual;
    return { dept, allocated, actual, variance: actual - allocated };
  });

  const overspent = variances.filter((v) => v.variance > 0).sort((a, b) => b.variance - a.variance);
  const underspent = variances.filter((v) => v.variance < 0).sort((a, b) => a.variance - b.variance);
  const netVar = totalActual - totalAlloc;

  return {
    engineName: 'Department Budget Variance Engine',
    specFile: 'agents/9.md',
    usedBuiltInSample: !useUploaded,
    summary: `[RULE-BASED ENGINE] Audited ${active.length} budget centers (${useUploaded ? `"${datasetName}"` : 'built-in spec sample'}). Allocated: $${totalAlloc.toLocaleString()}, Actual: $${totalActual.toLocaleString()} (Net variance: ${netVar >= 0 ? '+' : ''}$${netVar.toLocaleString()}).`,
    confidenceScore: 0.95,
    metrics: [
      { label: 'Total Allocated', value: `$${totalAlloc.toLocaleString()}`, tone: 'neutral' },
      { label: 'Actual Spend', value: `$${totalActual.toLocaleString()}`, tone: netVar > 0 ? 'warning' : 'positive' },
      { label: 'Overspent Depts', value: `${overspent.length} Teams`, tone: overspent.length > 0 ? 'warning' : 'positive' },
    ],
    chartTitle: 'Actual Spend by Department ($)',
    chartBreakdown: variances.slice(0, 6).map((v) => ({ label: v.dept, value: v.actual })),
    structuredFindings: [
      {
        category: 'Budget Variance Breakdown',
        finding: `Highest overrun: ${overspent[0] ? `${overspent[0].dept} (+$${overspent[0].variance.toLocaleString()})` : 'None'}. Largest surplus: ${underspent[0] ? `${underspent[0].dept} ($${Math.abs(underspent[0].variance).toLocaleString()} under)` : 'None'}.`,
        impact: overspent.length > 0 ? 'High' : 'Low',
      },
    ],
    recommendations: [
      overspent[0] && underspent[0]
        ? `Reallocate up to $${Math.min(overspent[0].variance, Math.abs(underspent[0].variance)).toLocaleString()} from ${underspent[0].dept} underutilization toward ${overspent[0].dept} or margin reserve.`
        : 'Rebalance next-quarter baseline caps using trailing 90-day burn.',
    ],
    risksAndChecks: ['Ensure seasonal promo spikes are excluded before cutting variable channel budgets.'],
    rawDetails: { totalAlloc, totalActual, variances },
  };
}

function runSupplierPerformanceEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
  datasetName?: string,
): ReferenceEngineOutput {
  const sampleRows: Row[] = [
    { Supplier: 'SteelCore', OTIF: 92, DefectRate: 1.2, Support: 4.5 },
    { Supplier: 'EcoLogix', OTIF: 76, DefectRate: 4.8, Support: 3.0 },
    { Supplier: 'ByteCom', OTIF: 88, DefectRate: 2.1, Support: 3.8 },
    { Supplier: 'GreenWare', OTIF: 95, DefectRate: 0.5, Support: 4.9 },
  ];
  const otifCol = findColumn(rows, ['otif', 'on-time', 'ontime', 'delivery']);
  const useUploaded = rows.length > 0 && Boolean(otifCol);
  const active = useUploaded ? rows : sampleRows;
  const sCol = findColumn(active, ['supplier', 'vendor', 'name']) ?? 'Supplier';
  const oCol = useUploaded ? otifCol! : 'OTIF';
  const dCol = findColumn(active, ['defect', 'return', 'reject']) ?? 'DefectRate';
  const otifTarget = Number(inputs.otifTarget ?? 95) || 95;

  const scored = active.map((r) => {
    const supplier = String(r[sCol] ?? 'Vendor');
    const otif = toNumber(r[oCol]) ?? 0;
    const defect = toNumber(r[dCol]) ?? 0;
    const tier =
      otif >= otifTarget && defect <= 2.0
        ? 'Excellent'
        : otif >= otifTarget - 8 && defect <= 3.5
          ? 'Good'
          : 'Needs Improvement';
    return { supplier, otif, defect, tier };
  });

  const flagged = scored.filter((s) => s.tier === 'Needs Improvement');
  const avgOtif = scored.reduce((sum, s) => sum + s.otif, 0) / Math.max(scored.length, 1);

  return {
    engineName: 'Supplier OTIF & Defect Scorer',
    specFile: 'agents/27.md',
    usedBuiltInSample: !useUploaded,
    summary: `[RULE-BASED ENGINE] Scored ${scored.length} suppliers from ${useUploaded ? `"${datasetName}"` : 'built-in KPI sample'} against ${otifTarget}% OTIF target. Average OTIF: ${avgOtif.toFixed(1)}%; ${flagged.length} vendor(s) need corrective action.`,
    confidenceScore: 0.95,
    metrics: [
      { label: 'Average OTIF', value: `${avgOtif.toFixed(1)}%`, tone: avgOtif >= otifTarget ? 'positive' : 'warning' },
      { label: 'Flagged Vendors', value: `${flagged.length}`, tone: flagged.length > 0 ? 'negative' : 'positive' },
      { label: 'Target SLA', value: `${otifTarget}% OTIF`, tone: 'neutral' },
    ],
    chartTitle: 'Supplier On-Time Delivery (%)',
    chartBreakdown: scored.slice(0, 6).map((s) => ({ label: s.supplier, value: s.otif })),
    structuredFindings: [
      {
        category: 'Vendor Scorecard Table',
        finding: scored.map((s) => `${s.supplier}: ${s.otif}% OTIF / ${s.defect}% defect (${s.tier})`).join(' | '),
        impact: flagged.length > 0 ? 'High' : 'Low',
      },
    ],
    recommendations: [
      flagged.length > 0
        ? `Initiate QBR corrective plan with ${flagged.map((f) => f.supplier).join(', ')} or shift 20% volume to Excellent-tier vendors.`
        : 'All vendors exceed target OTIF SLA.',
    ],
    risksAndChecks: ['Include transit carrier delays separately so supplier scorecards remain fair.'],
    rawDetails: { avgOtif, scored },
  };
}

function runInventoryReductionEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
  datasetName?: string,
): ReferenceEngineOutput {
  const sampleRows: Row[] = [
    { SKU: 'CHAIR001', ProductName: 'Ergo Chair', Stock: 320, MonthlySales: 12 },
    { SKU: 'TABLE002', ProductName: 'Meeting Table', Stock: 50, MonthlySales: 25 },
    { SKU: 'MONITOR003', ProductName: '24in Monitor', Stock: 190, MonthlySales: 60 },
    { SKU: 'CABLE004', ProductName: 'HDMI Cable', Stock: 800, MonthlySales: 100 },
    { SKU: 'DESK005', ProductName: 'Standing Desk', Stock: 70, MonthlySales: 5 },
  ];
  const stockCol = findColumn(rows, ['stock', 'units', 'qty', 'inventory']);
  const salesCol = findColumn(rows, ['sales', 'velocity', 'demand', 'monthly']);
  const useUploaded = rows.length > 0 && Boolean(stockCol && salesCol);
  const active = useUploaded ? rows : sampleRows;
  const skuCol = findColumn(active, ['sku', 'product', 'item', 'name']) ?? 'SKU';
  const stCol = useUploaded ? stockCol! : 'Stock';
  const slCol = useUploaded ? salesCol! : 'MonthlySales';
  const agingDays = Number(inputs.agingDays ?? 90) || 90;

  const analyzed = active.map((r) => {
    const sku = String(r[skuCol] ?? 'SKU');
    const stock = toNumber(r[stCol]) ?? 0;
    const sales = Math.max(toNumber(r[slCol]) ?? 1, 0.5);
    const daysOnHand = Math.round((stock / sales) * 30);
    return { sku, stock, sales, daysOnHand, overstocked: daysOnHand > agingDays };
  });

  const overstocked = analyzed.filter((a) => a.overstocked).sort((a, b) => b.daysOnHand - a.daysOnHand);

  return {
    engineName: 'Overstock & Turnover Engine',
    specFile: 'agents/29.md',
    usedBuiltInSample: !useUploaded,
    summary: `[RULE-BASED ENGINE] Evaluated ${analyzed.length} SKUs from ${useUploaded ? `"${datasetName}"` : 'built-in inventory sample'} at a ${agingDays}-day cover threshold. Flagged ${overstocked.length} slow-moving / overstocked SKU(s).`,
    confidenceScore: 0.95,
    metrics: [
      { label: 'SKUs Analyzed', value: `${analyzed.length}`, tone: 'neutral' },
      { label: 'Overstocked SKUs', value: `${overstocked.length}`, tone: overstocked.length > 0 ? 'warning' : 'positive' },
      { label: 'Max Days Cover', value: `${overstocked[0]?.daysOnHand ?? analyzed[0]?.daysOnHand ?? 0}d`, tone: overstocked.length > 0 ? 'negative' : 'positive' },
    ],
    chartTitle: 'Estimated Days of Supply by SKU',
    chartBreakdown: analyzed.slice(0, 6).map((a) => ({ label: a.sku, value: a.daysOnHand })),
    structuredFindings: [
      {
        category: 'Top Overstocked SKUs',
        finding:
          overstocked.length > 0
            ? overstocked.slice(0, 4).map((o) => `${o.sku}: ${o.daysOnHand} days (${o.stock} units @ ${o.sales}/mo)`).join(' • ')
            : `No SKUs exceed ${agingDays} days on hand.`,
        impact: overstocked.length > 0 ? 'High' : 'Low',
      },
    ],
    recommendations:
      overstocked.length > 0
        ? [
            `Pause POs and bundle/discount ${overstocked.slice(0, 3).map((o) => o.sku).join(', ')} to free tied cash.`,
          ]
        : ['Inventory turnover rate aligns with target replenishment cadence.'],
    risksAndChecks: ['Verify promotional calendar before liquidating seasonal hero SKUs.'],
    rawDetails: { agingDays, analyzed },
  };
}

function runTerritoryEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
  datasetName?: string,
): ReferenceEngineOutput {
  const sampleRows: Row[] = [
    { Territory: 'North America East', Sales: 342000, Quota: 320000 },
    { Territory: 'North America West', Sales: 245000, Quota: 300000 },
    { Territory: 'Europe & UK', Sales: 198000, Quota: 210000 },
    { Territory: 'Asia-Pacific', Sales: 164000, Quota: 150000 },
  ];
  const salesCol = findColumn(rows, ['sales', 'revenue', 'actual', 'bookings']);
  const quotaCol = findColumn(rows, ['quota', 'target', 'goal']);
  const useUploaded = rows.length > 0 && Boolean(salesCol && quotaCol);
  const active = useUploaded ? rows : sampleRows;
  const tCol = findColumn(active, ['territory', 'region', 'area', 'country', 'rep']) ?? 'Territory';
  const sCol = useUploaded ? salesCol! : 'Sales';
  const qCol = useUploaded ? quotaCol! : 'Quota';
  const cutoff = Number(inputs.attainmentCutoff ?? 90) || 90;

  const territories = active.map((r) => {
    const name = String(r[tCol] ?? 'Region');
    const sales = toNumber(r[sCol]) ?? 0;
    const quota = Math.max(toNumber(r[qCol]) ?? 1, 1);
    const attainment = Math.round((sales / quota) * 1000) / 10;
    return { name, sales, quota, attainment };
  });

  const lagging = territories.filter((t) => t.attainment < cutoff).sort((a, b) => a.attainment - b.attainment);
  const avgAttainment =
    Math.round((territories.reduce((s, t) => s + t.attainment, 0) / Math.max(territories.length, 1)) * 10) / 10;

  return {
    engineName: 'Territory Quota Attainment Calculator',
    specFile: 'agents/40.md',
    usedBuiltInSample: !useUploaded,
    summary: `[RULE-BASED ENGINE] Computed Sales/Quota attainment across ${territories.length} territories (${useUploaded ? `"${datasetName}"` : 'built-in sample'}). Blended attainment: ${avgAttainment}%; ${lagging.length} territory below ${cutoff}% threshold.`,
    confidenceScore: 0.95,
    metrics: [
      { label: 'Blended Attainment', value: `${avgAttainment}%`, tone: avgAttainment >= cutoff ? 'positive' : 'warning' },
      { label: 'Lagging Territories', value: `${lagging.length}`, tone: lagging.length > 0 ? 'warning' : 'positive' },
      { label: 'Top Region', value: `${territories.slice().sort((a, b) => b.attainment - a.attainment)[0]?.name ?? 'N/A'}`, tone: 'positive' },
    ],
    chartTitle: 'Quota Attainment by Territory (%)',
    chartBreakdown: territories.slice(0, 6).map((t) => ({ label: t.name, value: t.attainment })),
    structuredFindings: [
      {
        category: 'Territory Attainment Leaderboard',
        finding: territories.map((t) => `${t.name}: ${t.attainment}% ($${t.sales.toLocaleString()} / $${t.quota.toLocaleString()})`).join(' | '),
        impact: lagging.length > 0 ? 'High' : 'Low',
      },
    ],
    recommendations: [
      lagging.length > 0
        ? `Rebalance outbound SDR coverage toward ${lagging.map((l) => l.name).join(', ')} and audit local deal slippage.`
        : 'All regions pacing above attainment target; consider raising stretch accelerators.',
    ],
    risksAndChecks: ['Ensure quarterly seasonality adjustments are reflected in regional quotas.'],
    rawDetails: { cutoff, avgAttainment, territories },
  };
}

function runMaintenanceSensorEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
  datasetName?: string,
): ReferenceEngineOutput {
  const sampleRows: Row[] = [
    { MachineID: 'M01', Temperature: 84.5, Vibration: 0.82, Pressure: 142 },
    { MachineID: 'M02', Temperature: 74.1, Vibration: 0.38, Pressure: 118 },
    { MachineID: 'M03', Temperature: 79.8, Vibration: 0.64, Pressure: 131 },
  ];
  const tempCol = findColumn(rows, ['temp']);
  const useUploaded = rows.length > 0 && Boolean(tempCol);
  const active = useUploaded ? rows : sampleRows;
  const idCol = findColumn(active, ['machine', 'asset', 'unit', 'id']) ?? 'MachineID';
  const tCol = useUploaded ? tempCol! : 'Temperature';
  const vCol = findColumn(active, ['vib']) ?? 'Vibration';

  const tempLimit = Number(inputs.tempLimit ?? 82) || 82;
  const vibLimit = Number(inputs.vibrationLimit ?? 0.7) || 0.7;

  const flagged = active.filter((r) => {
    const temp = toNumber(r[tCol]) ?? 0;
    const vib = toNumber(r[vCol]) ?? 0;
    return temp > tempLimit || vib > vibLimit;
  });

  return {
    engineName: 'Sensor Threshold Anomaly Engine',
    specFile: 'agents/71.md',
    usedBuiltInSample: !useUploaded,
    summary: `[RULE-BASED ENGINE] Inspected ${active.length} telemetry readings (${useUploaded ? `"${datasetName}"` : 'built-in sensor sample'}) against >${tempLimit}°C temp and >${vibLimit} mm/s vibration limits. Flagged ${flagged.length} anomalous reading(s).`,
    confidenceScore: 0.94,
    metrics: [
      { label: 'Readings Checked', value: `${active.length}`, tone: 'neutral' },
      { label: 'Threshold Breaches', value: `${flagged.length}`, tone: flagged.length > 0 ? 'negative' : 'positive' },
      { label: 'Cutoffs', value: `${tempLimit}°C / ${vibLimit}mm/s`, tone: 'neutral' },
    ],
    chartTitle: 'Temperature by Machine Reading (°C)',
    chartBreakdown: active.slice(0, 6).map((r, i) => ({
      label: String(r[idCol] ?? `M-${i + 1}`),
      value: toNumber(r[tCol]) ?? 0,
    })),
    structuredFindings: [
      {
        category: 'Sensor Threshold Flags',
        finding:
          flagged.length > 0
            ? `${flagged.length} reading(s) exceeded safe thermal/vibration envelopes (first asset: ${String(flagged[0][idCol] ?? 'Machine')} at ${flagged[0][tCol]}°C, ${flagged[0][vCol]} mm/s).`
            : 'All monitored assets operate inside nominal sensor thresholds.',
        impact: flagged.length > 0 ? 'High' : 'Low',
      },
    ],
    recommendations: [
      flagged.length > 0
        ? `Schedule preventive bearing & cooling inspection on ${String(flagged[0][idCol] ?? 'flagged unit')} within 24 hours.`
        : 'Continue routine telemetry interval polling.',
    ],
    risksAndChecks: ['Hardware failure prediction uses fixed threshold limits; attach continuous CSV logs for trend precision.'],
    rawDetails: { tempLimit, vibLimit, flaggedCount: flagged.length },
  };
}

function runFieldServiceMatchEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
): ReferenceEngineOutput {
  const sampleJobs: Row[] = [
    { JobID: 'J001', Issue: 'WiFi setup', Location: 'Dallas', Priority: 'High', RequiredSkill: 'Beginner' },
    { JobID: 'J002', Issue: 'Server repair', Location: 'Houston', Priority: 'Medium', RequiredSkill: 'Expert' },
    { JobID: 'J003', Issue: 'Printer install', Location: 'Austin', Priority: 'Low', RequiredSkill: 'Intermediate' },
  ];
  const sampleTechs: Row[] = [
    { TechID: 'T001', Name: 'Alice', Location: 'Dallas', SkillLevel: 'Expert', Availability: 'Yes' },
    { TechID: 'T002', Name: 'Bob', Location: 'Houston', SkillLevel: 'Intermediate', Availability: 'Yes' },
    { TechID: 'T003', Name: 'Clara', Location: 'Austin', SkillLevel: 'Beginner', Availability: 'No' },
  ];

  const jobs = rows.length > 0 && findColumn(rows, ['job', 'issue', 'priority']) ? rows : sampleJobs;
  const secondary = parseSecondaryRows(inputs.secondaryDatasetJson);
  const techs = secondary.length > 0 ? secondary : sampleTechs;

  const skillRank: Record<string, number> = { beginner: 1, intermediate: 2, expert: 3 };
  const availTechs = techs.filter((t) => String(t.Availability ?? t.availability ?? 'yes').toLowerCase() !== 'no');

  const matches = jobs.map((job) => {
    const jLoc = String(job.Location ?? job.location ?? '');
    const reqRank = skillRank[String(job.RequiredSkill ?? job.requiredSkill ?? 'beginner').toLowerCase()] ?? 1;
    const candidate =
      availTechs.find(
        (t) =>
          String(t.Location ?? '').toLowerCase() === jLoc.toLowerCase() &&
          (skillRank[String(t.SkillLevel ?? 'beginner').toLowerCase()] ?? 1) >= reqRank,
      ) ??
      availTechs.find((t) => (skillRank[String(t.SkillLevel ?? 'beginner').toLowerCase()] ?? 1) >= reqRank);

    return {
      jobId: String(job.JobID ?? job.id ?? 'Job'),
      location: jLoc,
      assignedTech: candidate ? `${String(candidate.Name ?? candidate.TechID)} (${String(candidate.Location ?? '')})` : 'Unassigned / Escalate',
      matched: Boolean(candidate),
    };
  });

  const matchedCount = matches.filter((m) => m.matched).length;

  return {
    engineName: 'Technician-to-Job Dispatch Matcher',
    specFile: 'agents/73.md',
    usedBuiltInSample: rows.length === 0 || secondary.length === 0,
    summary: `[RULE-BASED ENGINE] Matched ${matchedCount} of ${matches.length} field service jobs against ${availTechs.length} available technicians by city + skill tier.`,
    confidenceScore: 0.93,
    metrics: [
      { label: 'Jobs Evaluated', value: `${matches.length}`, tone: 'neutral' },
      { label: 'Matched On-Site', value: `${matchedCount}/${matches.length}`, tone: matchedCount === matches.length ? 'positive' : 'warning' },
      { label: 'Available Techs', value: `${availTechs.length}`, tone: 'neutral' },
    ],
    structuredFindings: [
      {
        category: 'Technician-to-Job Matches',
        finding: matches.map((m) => `${m.jobId} (${m.location}) -> ${m.assignedTech}`).join(' | '),
        impact: matchedCount < matches.length ? 'High' : 'Low',
      },
    ],
    recommendations: [
      matchedCount < matches.length
        ? 'Dispatch remote standby contractor or reschedule low-priority jobs in uncovered cities.'
        : 'Confirm technician van stock checklists before morning dispatch.',
    ],
    risksAndChecks: ['Skill & availability filter ignores live traffic/GPS coordinates until Maps API is integrated.'],
    rawDetails: { matches },
  };
}

function runInventoryReorderEngine(rows: Row[], datasetName?: string): ReferenceEngineOutput {
  const sampleRows: Row[] = [
    { ItemID: 'I001', ItemName: 'Widget A', StockLevel: 45, ReorderPoint: 30, MonthlySales: 60 },
    { ItemID: 'I002', ItemName: 'Widget B', StockLevel: 15, ReorderPoint: 20, MonthlySales: 5 },
    { ItemID: 'I003', ItemName: 'Gadget X', StockLevel: 120, ReorderPoint: 50, MonthlySales: 10 },
    { ItemID: 'I004', ItemName: 'Tool Z', StockLevel: 8, ReorderPoint: 25, MonthlySales: 35 },
  ];
  const stockCol = findColumn(rows, ['stock', 'qty', 'units']);
  const reorderCol = findColumn(rows, ['reorder', 'min', 'threshold']);
  const useUploaded = rows.length > 0 && Boolean(stockCol);
  const active = useUploaded ? rows : sampleRows;
  const nCol = findColumn(active, ['itemname', 'name', 'product', 'sku']) ?? 'ItemName';
  const sCol = useUploaded ? stockCol! : 'StockLevel';
  const rCol = useUploaded ? (reorderCol ?? 'ReorderPoint') : 'ReorderPoint';

  const restockAlerts = active.filter((r) => {
    const stock = toNumber(r[sCol]) ?? 0;
    const reorder = toNumber(r[rCol]) ?? 25;
    return stock <= reorder;
  });

  return {
    engineName: 'Reorder Point Stockout Engine',
    specFile: 'agents/74.md',
    usedBuiltInSample: !useUploaded,
    summary: `[RULE-BASED ENGINE] Checked ${active.length} SKUs (${useUploaded ? `"${datasetName}"` : 'built-in sample'}) against ReorderPoint. Triggered ${restockAlerts.length} urgent restock alert(s).`,
    confidenceScore: 0.96,
    metrics: [
      { label: 'SKUs Monitored', value: `${active.length}`, tone: 'neutral' },
      { label: 'Urgent Restock', value: `${restockAlerts.length} SKUs`, tone: restockAlerts.length > 0 ? 'negative' : 'positive' },
      { label: 'Health Score', value: `${Math.round(((active.length - restockAlerts.length) / Math.max(active.length, 1)) * 100)}%`, tone: restockAlerts.length === 0 ? 'positive' : 'warning' },
    ],
    chartTitle: 'Current Stock Levels by SKU',
    chartBreakdown: active.slice(0, 6).map((r) => ({
      label: String(r[nCol] ?? 'Item'),
      value: toNumber(r[sCol]) ?? 0,
    })),
    structuredFindings: [
      {
        category: 'Urgent Reorder SKUs',
        finding:
          restockAlerts.length > 0
            ? restockAlerts.map((a) => `${String(a[nCol] ?? 'SKU')} (${a[sCol]} <= ${a[rCol] ?? 25} min)`).join(' • ')
            : 'All SKUs sit safely above reorder points.',
        impact: restockAlerts.length > 0 ? 'High' : 'Low',
      },
    ],
    recommendations: [
      restockAlerts.length > 0
        ? `Trigger draft POs for ${restockAlerts.map((a) => String(a[nCol])).join(', ')} immediately.`
        : 'No emergency reorders required this week.',
    ],
    risksAndChecks: ['Reorder threshold does not yet factor vendor lead-time spikes automatically.'],
    rawDetails: { restockCount: restockAlerts.length },
  };
}

function runLogisticsRoutingEngine(rows: Row[], inputs: Record<string, string | number>): ReferenceEngineOutput {
  const sampleOrders: Row[] = [
    { OrderID: 'ORD001', DestinationCity: 'Houston', PackageWeight: 100 },
    { OrderID: 'ORD002', DestinationCity: 'Dallas', PackageWeight: 200 },
    { OrderID: 'ORD003', DestinationCity: 'Austin', PackageWeight: 150 },
  ];
  const sampleVehicles: Row[] = [
    { VehicleID: 'V001', Capacity: 500, DepotCity: 'Houston' },
    { VehicleID: 'V002', Capacity: 300, DepotCity: 'Dallas' },
  ];

  const orders = rows.length > 0 && findColumn(rows, ['order', 'weight', 'destination', 'city']) ? rows : sampleOrders;
  const sec = parseSecondaryRows(inputs.secondaryDatasetJson);
  const vehicles = sec.length > 0 ? sec : sampleVehicles;

  const remainingCap = new Map<string, { depot: string; cap: number; used: number }>();
  vehicles.forEach((v, i) => {
    const id = String(v.VehicleID ?? v.id ?? `V-${i + 1}`);
    remainingCap.set(id, {
      depot: String(v.DepotCity ?? v.city ?? 'Hub'),
      cap: toNumber(v.Capacity ?? v.capacity) ?? 500,
      used: 0,
    });
  });

  const assignments = orders.map((ord, i) => {
    const orderId = String(ord.OrderID ?? ord.id ?? `ORD-${i + 1}`);
    const city = String(ord.DestinationCity ?? ord.city ?? 'Hub');
    const weight = toNumber(ord.PackageWeight ?? ord.weight) ?? 50;

    let chosenId: string | null = null;
    for (const [vid, info] of remainingCap.entries()) {
      if (info.cap - info.used >= weight && info.depot.toLowerCase() === city.toLowerCase()) {
        chosenId = vid;
        break;
      }
    }
    if (!chosenId) {
      for (const [vid, info] of remainingCap.entries()) {
        if (info.cap - info.used >= weight) {
          chosenId = vid;
          break;
        }
      }
    }
    if (chosenId) {
      remainingCap.get(chosenId)!.used += weight;
    }
    return { orderId, city, weight, vehicle: chosenId ?? 'Overflow / Unassigned' };
  });

  const assignedCount = assignments.filter((a) => a.vehicle !== 'Overflow / Unassigned').length;

  return {
    engineName: 'Capacity-Constrained Route Assigner',
    specFile: 'agents/76.md',
    usedBuiltInSample: rows.length === 0 || sec.length === 0,
    summary: `[RULE-BASED ENGINE] Routed ${assignedCount}/${assignments.length} delivery orders across ${vehicles.length} fleet vehicles respecting depot affinity and weight capacity.`,
    confidenceScore: 0.94,
    metrics: [
      { label: 'Orders Assigned', value: `${assignedCount}/${assignments.length}`, tone: assignedCount === assignments.length ? 'positive' : 'warning' },
      { label: 'Active Vehicles', value: `${vehicles.length}`, tone: 'neutral' },
      { label: 'Total Load', value: `${assignments.reduce((s, a) => s + a.weight, 0)} lbs`, tone: 'neutral' },
    ],
    chartTitle: 'Vehicle Capacity Utilization (lbs)',
    chartBreakdown: Array.from(remainingCap.entries()).map(([label, v]) => ({ label, value: v.used })),
    structuredFindings: [
      {
        category: 'Order-to-Vehicle Assignments',
        finding: assignments.map((a) => `${a.orderId} (${a.city}, ${a.weight} lbs) -> ${a.vehicle}`).join(' | '),
        impact: assignedCount === assignments.length ? 'Low' : 'High',
      },
    ],
    recommendations: [
      assignedCount < assignments.length
        ? 'Contract supplemental parcel carrier for overflow shipments exceeding fleet weight capacity.'
        : 'Dispatch consolidated manifest honoring morning delivery windows.',
    ],
    risksAndChecks: ['Time-window sequencing approximates shortest depot hub match until GIS routing API connects.'],
    rawDetails: { assignments },
  };
}

function runContractClauseEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
): ReferenceEngineOutput {
  const pasted = String(inputs.contractText ?? '');
  const datasetText = rows
    .slice(0, 30)
    .map((r) => Object.values(r).join(' '))
    .join('\n');
  const corpus = `${pasted}\n${datasetText}`.trim();

  const clauses = [
    { key: 'Termination', pattern: /terminat|cancel|notice period/i, risk: 'Verify notice window & convenience exit' },
    { key: 'Indemnity', pattern: /indemnif|hold harmless/i, risk: 'Check mutual cap vs uncapped indemnity' },
    { key: 'Limitation of Liability', pattern: /liability|consequential|cap/i, risk: 'Confirm damages cap >= 12mo fees' },
    { key: 'Auto-Renewal', pattern: /auto-?renew|evergreen|automatic renewal/i, risk: 'Calendar opt-out deadline 60 days prior' },
    { key: 'Payment Terms', pattern: /net\s*\d+|invoice|late fee|payment/i, risk: 'Align Net terms with AP cash cycle' },
  ];

  const found = corpus
    ? clauses.filter((c) => c.pattern.test(corpus))
    : [];

  return {
    engineName: 'Deterministic Contract Clause Scanner',
    specFile: 'agents/99.md',
    usedBuiltInSample: corpus.length === 0,
    summary: corpus
      ? `[RULE-BASED ENGINE] Scanned ${corpus.length.toLocaleString()} characters for ${String(inputs.agreementType ?? 'Agreement')} (${String(inputs.counterparty ?? 'Counterparty')}). Matched ${found.length} of ${clauses.length} critical clause categories.`
      : `[RULE-BASED ENGINE] Ready for contract text or uploaded PDF/DOCX extraction (${String(inputs.agreementType ?? 'Vendor MSA')}). Paste contract sections to scan clause risks locally.`,
    confidenceScore: corpus ? 0.91 : 0.78,
    metrics: [
      { label: 'Clauses Detected', value: `${found.length}/${clauses.length}`, tone: found.length > 0 ? 'neutral' : 'warning' },
      { label: 'Counsel Review', value: 'Mandatory', tone: 'warning' },
      { label: 'Chars Audited', value: `${corpus.length.toLocaleString()}`, tone: 'neutral' },
    ],
    structuredFindings: [
      {
        category: 'Key Clauses Extracted',
        finding:
          found.length > 0
            ? found.map((f) => `${f.key}: ${f.risk}`).join(' | ')
            : 'No raw contract text supplied yet — paste agreement text or upload a PDF/DOCX contract dataset.',
        impact: found.length > 0 ? 'High' : 'Medium',
      },
    ],
    recommendations: [
      'Escalate flagged indemnity and auto-renewal terms to qualified legal counsel.',
    ],
    risksAndChecks: [
      'AI-Generated Legal Assistance: Keyword/pattern scan cannot substitute for licensed attorney review.',
    ],
    rawDetails: { matchedClauses: found.map((f) => f.key), charCount: corpus.length },
  };
}

function runWorkflowBottleneckEngine(inputs: Record<string, string | number>): ReferenceEngineOutput {
  type Step = { step?: string; type?: string; bottleneck?: boolean };
  let steps: Step[] = [];
  if (typeof inputs.workflowJson === 'string' && inputs.workflowJson.trim()) {
    try {
      const parsed = JSON.parse(inputs.workflowJson) as unknown;
      if (Array.isArray(parsed)) steps = parsed as Step[];
    } catch {
      steps = [];
    }
  }
  if (steps.length === 0) {
    steps = [
      { step: 'Receive Request', type: 'manual', bottleneck: false },
      { step: 'Verify Info', type: 'manual', bottleneck: true },
      { step: 'Respond', type: 'manual', bottleneck: true },
    ];
  }
  const manualSteps = steps.filter((s) => String(s.type).toLowerCase() === 'manual');
  const bottlenecks = steps.filter((s) => Boolean(s.bottleneck));

  return {
    engineName: 'Workflow JSON Bottleneck Analyzer',
    specFile: 'agents/95.md',
    usedBuiltInSample: false,
    summary: `[RULE-BASED ENGINE] Audited ${steps.length} workflow nodes for "${String(inputs.processScope ?? 'Workflow')}": identified ${manualSteps.length} manual steps and ${bottlenecks.length} tagged bottleneck(s).`,
    confidenceScore: 0.94,
    metrics: [
      { label: 'Total Steps', value: `${steps.length}`, tone: 'neutral' },
      { label: 'Manual Steps', value: `${manualSteps.length}/${steps.length}`, tone: manualSteps.length > 1 ? 'warning' : 'positive' },
      { label: 'Bottlenecks', value: `${bottlenecks.length} Nodes`, tone: bottlenecks.length > 0 ? 'negative' : 'positive' },
    ],
    structuredFindings: [
      {
        category: 'Bottleneck Map',
        finding:
          bottlenecks.length > 0
            ? `Critical choke points: ${bottlenecks.map((b) => b.step ?? 'Unnamed Step').join(', ')}.`
            : 'No manual bottlenecks tagged in workflow graph.',
        impact: bottlenecks.length > 0 ? 'High' : 'Low',
      },
    ],
    recommendations: [
      `Convert ${bottlenecks.map((b) => b.step ?? 'manual steps').join(', ')} into trigger -> agent -> approval nodes in Workflow Studio.`,
    ],
    risksAndChecks: ['Ensure automated handoffs preserve an explicit audit trail for customer-facing responses.'],
    rawDetails: { stepCount: steps.length, manualCount: manualSteps.length, bottleneckCount: bottlenecks.length },
  };
}

function runProductRecommendationEngine(
  rows: Row[],
  inputs: Record<string, string | number>,
): ReferenceEngineOutput {
  const sampleCatalog: Row[] = [
    { product_id: 101, title: 'Botanical Vitamin C Serum', description: 'Gentle brightening organic skincare serum for sensitive skin ($54)' },
    { product_id: 102, title: 'Calming Oat Barrier Cream', description: 'Fragrance-free moisturizing gift set for sensitive skin recovery ($42)' },
    { product_id: 103, title: 'Luxury Ritual Gift Trio', description: 'Curated sensitive skin botanical serum + cleanser gift bundle ($79)' },
    { product_id: 104, title: 'Jade Sculpting Roller', description: 'Cooling facial massage stone accessory ($28)' },
  ];
  const catalog = rows.length > 0 && findColumn(rows, ['title', 'product', 'name', 'desc']) ? rows : sampleCatalog;
  const titleCol = findColumn(catalog, ['title', 'product', 'name']) ?? 'title';
  const descCol = findColumn(catalog, ['desc', 'category', 'tags']) ?? titleCol;

  const query = String(inputs.buyerPreference ?? 'sensitive skin serum gift').toLowerCase();
  const queryTokens = query.split(/[^a-z0-9]+/).filter((t) => t.length > 2);

  const ranked = catalog
    .map((item) => {
      const title = String(item[titleCol] ?? 'Product');
      const text = `${title} ${String(item[descCol] ?? '')}`.toLowerCase();
      const hits = queryTokens.filter((tok) => text.includes(tok)).length;
      const score = Math.round((hits / Math.max(queryTokens.length, 1)) * 100);
      return { title, score };
    })
    .sort((a, b) => b.score - a.score);

  const currentAov = Number(inputs.currentAov ?? 64) || 64;
  const targetAov = Number(inputs.targetAov ?? 82) || 82;

  return {
    engineName: 'Token-Similarity Product Recommender',
    specFile: 'agents/98.md',
    usedBuiltInSample: rows.length === 0,
    summary: `[RULE-BASED ENGINE] Ranked ${ranked.length} catalog items for "${String(inputs.buyerPreference ?? 'buyer query')}". Top match: ${ranked[0]?.title} (${ranked[0]?.score ?? 0}% token match) targeting $${currentAov} -> $${targetAov} AOV.`,
    confidenceScore: 0.91,
    metrics: [
      { label: 'Top Match', value: ranked[0]?.title.slice(0, 22) ?? 'N/A', tone: 'positive' },
      { label: 'Match Affinity', value: `${ranked[0]?.score ?? 0}%`, tone: 'positive' },
      { label: 'AOV Uplift Goal', value: `+$${Math.max(0, targetAov - currentAov)}`, tone: 'neutral' },
    ],
    chartTitle: 'Catalog Relevance Score (%)',
    chartBreakdown: ranked.slice(0, 5).map((r) => ({ label: r.title.slice(0, 18), value: r.score })),
    structuredFindings: [
      {
        category: 'Top Ranked Matches',
        finding: ranked.slice(0, 3).map((r, i) => `#${i + 1} ${r.title} (${r.score}%)`).join(' | '),
        impact: 'High',
      },
    ],
    recommendations: [
      `Feature "${ranked[0]?.title}" in post-add-to-cart drawer cross-sells.`,
      'Connect dense vector embeddings via remote AI service for semantic catalog search at >5,000 SKUs.',
    ],
    risksAndChecks: ['Local token overlap provides deterministic baseline; semantic synonyms require remote embedding model.'],
    rawDetails: { ranked: ranked.slice(0, 5) },
  };
}

export function runReferenceAgentEngine(
  agentId: string,
  inputs: Record<string, string | number>,
  dataset?: DatasetRecord,
): ReferenceEngineOutput | null {
  const rows = getDatasetRows(dataset);
  const name = dataset?.name;

  switch (agentId) {
    case 'fin-ledger':
      return runLedgerEngine(rows, name);
    case 'fin-fraud':
      return runFraudZScoreEngine(rows, inputs, name);
    case 'fin-invoicing':
      return runInvoicingEngine(rows, inputs);
    case 'fin-expense':
      return runExpenseComplianceEngine(rows, inputs, name);
    case 'fin-risk':
      return runFinancialRiskEngine(rows, inputs);
    case 'fin-budget':
      return runBudgetOptimizationEngine(rows, name);
    case 'proc-performance':
      return runSupplierPerformanceEngine(rows, inputs, name);
    case 'proc-inventory-reduce':
      return runInventoryReductionEngine(rows, inputs, name);
    case 'sales-territory':
      return runTerritoryEngine(rows, inputs, name);
    case 'ops-maintenance':
      return runMaintenanceSensorEngine(rows, inputs, name);
    case 'ops-field-service':
      return runFieldServiceMatchEngine(rows, inputs);
    case 'ops-inventory':
      return runInventoryReorderEngine(rows, name);
    case 'ops-logistics':
      return runLogisticsRoutingEngine(rows, inputs);
    case 'legal-contract-review':
      return runContractClauseEngine(rows, inputs);
    case 'gen-workflow-opt':
      return runWorkflowBottleneckEngine(inputs);
    case 'gen-product-rec':
      return runProductRecommendationEngine(rows, inputs);
    default:
      return null;
  }
}

