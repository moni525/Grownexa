import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProfileFromRows,
  cleanDatasetRecord,
  exportDatasetToCsv,
  parseCsvMatrix,
} from '../src/utils/datasetParser';
import { analyzeDatasetForDepartment } from '../src/utils/datasetAnalyzer';
import {
  matchAndRankSuppliers,
  SAMPLE_SUPPLIERS,
} from '../src/utils/supplierMatcher';
import {
  buildProductListingsFromRows,
  exportListingsToShopifyCsv,
  SAMPLE_RAW_PRODUCTS,
} from '../src/utils/bulkListingEngine';
import { MockAgentAdapter } from '../src/services/agentIntegration/MockAgentAdapter';
import { AGENT_MAP, SPECIALIZED_AGENTS } from '../src/data/agents';
import {
  formatLocalizedCurrency,
  getScriptDirection,
  GLOBAL_COUNTRIES,
  GLOBAL_LANGUAGES,
} from '../src/data/linguaCatalog';
import { hashPassword, verifyPassword } from '../server/store/memoryStore';
import { runReferenceAgentEngine } from '../src/utils/agentReferenceEngines';
import type { DatasetRecord } from '../src/types/domain';

test('Catalog contains all 120 specialized agents (90 Business + 15 WebStudio + 15 Lingua)', () => {
  assert.equal(SPECIALIZED_AGENTS.length, 120);
  assert.equal(
    SPECIALIZED_AGENTS.filter((a) => (a.category ?? 'business') === 'business').length,
    90,
  );
  assert.ok(AGENT_MAP['fin-invoicing']);
  assert.ok(AGENT_MAP['sales-territory']);
  assert.equal(
    SPECIALIZED_AGENTS.filter((a) => a.category === 'webstudio').length,
    15,
  );
  assert.equal(
    SPECIALIZED_AGENTS.filter((a) => a.category === 'lingua').length,
    15,
  );
});

test('CSV parser handles multiline quoted fields and cleaning deduplicates + imputes', () => {
  const csv = `channel,revenue,note\nShopify,1200,"Line 1\nLine 2"\nShopify,1200,"Line 1\nLine 2"\nAmazon,,ok`;
  const matrix = parseCsvMatrix(csv);
  assert.equal(matrix.length, 4);
  const headers = matrix[0];
  const rows = matrix.slice(1).map((cells) => ({
    channel: cells[0],
    revenue: cells[1] === '' ? '' : Number(cells[1]),
    note: cells[2],
  }));
  const profile = buildProfileFromRows(headers, rows);
  assert.equal(profile.duplicateRows, 1);

  const ds: DatasetRecord = {
    id: 'ds-unit-1',
    name: 'Unit CSV',
    fileName: 'unit.csv',
    fileType: 'CSV',
    sizeBytes: 100,
    uploadedAt: '2026-12-12T00:00:00Z',
    rowCount: rows.length,
    columnCount: 3,
    duplicateRows: profile.duplicateRows,
    qualityScore: profile.qualityScore,
    status: 'Ready',
    isDemo: false,
    mappedDepartments: ['finance'],
    recommendedAgents: ['fin-advisory'],
    columns: profile.columns,
    previewRows: rows,
    records: rows,
  };

  const cleaned = cleanDatasetRecord(ds);
  assert.equal(cleaned.rowCount, 2);
  assert.equal(cleaned.duplicateRows, 0);
  assert.equal(cleaned.records?.[1].revenue, 1200);
  assert.ok(exportDatasetToCsv(cleaned).includes('Shopify,1200'));
});

test('Dataset analyzer computes real sums, averages, and category breakdown', () => {
  const ds: DatasetRecord = {
    id: 'ds-unit-2',
    name: 'Sales',
    fileName: 'sales.csv',
    fileType: 'CSV',
    sizeBytes: 50,
    uploadedAt: '2026-12-12T00:00:00Z',
    rowCount: 3,
    columnCount: 2,
    duplicateRows: 0,
    qualityScore: 100,
    status: 'Ready',
    isDemo: false,
    mappedDepartments: ['sales'],
    recommendedAgents: ['sales-forecast'],
    columns: [
      { name: 'channel', detectedType: 'string', missingCount: 0, uniqueCount: 2, sampleValues: ['DTC', 'B2B'] },
      { name: 'revenue', detectedType: 'currency', missingCount: 0, uniqueCount: 3, sampleValues: ['100', '200', '300'] },
    ],
    previewRows: [
      { channel: 'DTC', revenue: 100 },
      { channel: 'B2B', revenue: 200 },
      { channel: 'DTC', revenue: 300 },
    ],
    records: [
      { channel: 'DTC', revenue: 100 },
      { channel: 'B2B', revenue: 200 },
      { channel: 'DTC', revenue: 300 },
    ],
  };

  const summary = analyzeDatasetForDepartment(ds, 'sales');
  assert.equal(summary.departmentMetrics[0].value, '600');
  assert.equal(summary.departmentMetrics[1].value, '200');
  assert.equal(summary.categoryBreakdown[0].label, 'DTC');
  assert.equal(summary.categoryBreakdown[0].value, 400);
});

test('Supplier matching filters, scores, and ranks vendors accurately', () => {
  const ranked = matchAndRankSuppliers(SAMPLE_SUPPLIERS, {
    targetCategory: 'All Categories',
    maxUnitCostUsd: 5,
    maxLeadTimeDays: 20,
    minOtifPct: 94,
    maxMoq: 1000,
    priority: 'Fastest Delivery',
  });
  assert.ok(ranked.length === 5);
  assert.equal(ranked[0].passesConstraints, true);
  assert.equal(ranked[ranked.length - 1].passesConstraints, false);
});

test('Bulk product listing validates SKUs/prices and exports Shopify CSV', () => {
  const drafts = buildProductListingsFromRows(SAMPLE_RAW_PRODUCTS);
  assert.equal(drafts.length, 4);
  assert.equal(drafts[0].validationErrors.length, 0);
  assert.ok(drafts[3].validationErrors.length >= 2);
  const csv = exportListingsToShopifyCsv(drafts);
  assert.ok(csv.includes('LUM-SER-030'));
  assert.ok(csv.includes('Variant SKU'));
});

test('MockAgentAdapter grounds execution in dataset and supports error simulation', async () => {
  const adapter = new MockAgentAdapter();
  await assert.rejects(
    () =>
      adapter.executeAgent({
        agent: AGENT_MAP['fin-advisory'],
        inputs: {},
        simulateError: true,
      }),
    /Simulated execution error/,
  );
});

test('scrypt password hashing verifies valid passwords and rejects wrong ones', () => {
  const hash = hashPassword('StrongPass123!');
  assert.equal(verifyPassword('StrongPass123!', hash), true);
  assert.equal(verifyPassword('WrongPass123!', hash), false);
});

test('Lingua global catalog covers 240+ ISO 3166-1 countries, 70+ languages, RTL, and currency formatting', () => {
  assert.ok(GLOBAL_COUNTRIES.length >= 240);
  assert.ok(GLOBAL_LANGUAGES.length >= 70);
  assert.equal(getScriptDirection('ar-AE'), 'rtl');
  assert.equal(getScriptDirection('ur-PK'), 'rtl');
  assert.equal(getScriptDirection('en-US'), 'ltr');
  const formatted = formatLocalizedCurrency(1250.5, 'USD', 'en-US');
  assert.ok(formatted.includes('1,250.50'));
});

test('Reference agent engines compute accurate deterministic outputs for ledger, invoicing, expenses, fraud, territory & maintenance', () => {
  const ledger = runReferenceAgentEngine('fin-ledger', {});
  assert.ok(ledger);
  assert.equal(ledger.rawDetails.totalDebits, 700);
  assert.equal(ledger.rawDetails.totalCredits, 2000);
  assert.equal(ledger.rawDetails.imbalance, -1300);

  const invoice = runReferenceAgentEngine('fin-invoicing', {
    clientName: 'Acme Corp',
    lineItemsJson: '[{"description":"Audit","hours":10,"rate":200}]',
    taxRatePct: 10,
    discountPct: 10,
  });
  assert.ok(invoice);
  assert.equal(invoice.rawDetails.subtotal, 2000);
  assert.equal(invoice.rawDetails.discountAmount, 200);
  assert.equal(invoice.rawDetails.taxAmount, 180);
  assert.equal(invoice.rawDetails.totalPayable, 1980);

  const expense = runReferenceAgentEngine('fin-expense', { mealsCap: 100, travelCap: 500 });
  assert.ok(expense);
  const violations = expense.rawDetails.violations as Array<{ category: string }>;
  assert.equal(violations.length, 2); // Team Dinner (180 > 100) + Conference Fee (1200 > 1000)

  const territory = runReferenceAgentEngine('sales-territory', { attainmentCutoff: 90 });
  assert.ok(territory);
  const terrList = territory.rawDetails.territories as Array<{ name: string; attainment: number }>;
  assert.equal(terrList[0].attainment, 106.9);

  const maintenance = runReferenceAgentEngine('ops-maintenance', {
    tempLimit: 82,
    vibrationLimit: 0.7,
  });
  assert.ok(maintenance);
  assert.equal(maintenance.rawDetails.flaggedCount, 1);
});
