import type {
  DatasetColumnProfile,
  DatasetRecord,
  DepartmentId,
} from '../types/domain';

const DEPT_KEYWORDS: Record<DepartmentId, string[]> = {
  finance: ['revenue', 'expense', 'amount', 'price', 'cost', 'invoice', 'tax', 'profit', 'margin', 'ledger', 'payout', 'budget'],
  hr: ['employee', 'salary', 'attendance', 'hire', 'candidate', 'role', 'tenure', 'performance', 'department', 'overtime'],
  procurement: ['supplier', 'vendor', 'po', 'purchase', 'lead_time', 'moq', 'otif', 'defect', 'contract'],
  sales: ['lead', 'deal', 'pipeline', 'prospect', 'crm', 'quote', 'opportunity', 'account', 'conversion', 'order'],
  marketing: ['campaign', 'click', 'impression', 'roas', 'ad', 'spend', 'cpc', 'ctr', 'channel', 'utm'],
  'it-support': ['ticket', 'incident', 'log', 'severity', 'latency', 'asset', 'cloud', 'cpu', 'error'],
  'customer-service': ['complaint', 'review', 'rating', 'csat', 'nps', 'feedback', 'support', 'refund', 'chat'],
  operations: ['inventory', 'sku', 'warehouse', 'stock', 'shipment', 'carrier', 'delivery', 'maintenance', 'fulfill'],
  'legal-compliance': ['clause', 'policy', 'gdpr', 'privacy', 'compliance', 'regulatory', 'nda', 'liability'],
  'general-business': ['kpi', 'quarter', 'target', 'growth', 'summary', 'metric'],
};

const DEPT_DEFAULT_AGENTS: Record<DepartmentId, string[]> = {
  finance: ['fin-advisory', 'fin-prediction', 'fin-fraud'],
  hr: ['hr-recruitment', 'hr-sentiment', 'hr-burnout'],
  procurement: ['proc-supplier-risk', 'proc-spend', 'proc-performance'],
  sales: ['sales-lead-scoring', 'sales-forecast', 'sales-crm'],
  marketing: ['mkt-campaign', 'mkt-segmentation', 'mkt-seo'],
  'it-support': ['it-ticket-reduce', 'it-threat', 'it-cloud-cost'],
  'customer-service': ['cs-sentiment', 'cs-complaint', 'cs-feedback'],
  operations: ['ops-inventory', 'ops-logistics', 'ops-supply-chain'],
  'legal-compliance': ['legal-contract-review', 'legal-privacy', 'legal-policy'],
  'general-business': ['gen-kpi', 'gen-reporting', 'gen-strategy'],
};

function detectColumnType(values: string[]): DatasetColumnProfile['detectedType'] {
  const nonEmpty = values.filter((v) => v.trim() !== '');
  if (nonEmpty.length === 0) return 'string';

  const boolCount = nonEmpty.filter((v) => /^(true|false|yes|no)$/i.test(v.trim())).length;
  if (boolCount === nonEmpty.length) return 'boolean';

  const currencyCount = nonEmpty.filter((v) => /^[$€£¥]?-?\d[\d,]*(\.\d+)?$/.test(v.trim())).length;
  if (currencyCount === nonEmpty.length && nonEmpty.some((v) => /[$€£¥]|\.\d{2}$/.test(v))) {
    return 'currency';
  }

  const numCount = nonEmpty.filter((v) => !Number.isNaN(Number(v.replace(/,/g, '')))).length;
  if (numCount === nonEmpty.length) return 'number';

  const dateCount = nonEmpty.filter((v) => /^\d{4}-\d{2}-\d{2}/.test(v.trim()) || !Number.isNaN(Date.parse(v))).length;
  if (dateCount === nonEmpty.length && nonEmpty.some((v) => v.includes('-') || v.includes('/'))) {
    return 'date';
  }

  return 'string';
}

/** RFC-4180 compliant CSV parser supporting multiline quoted cells */
export function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        currentCell += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i += 1;
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }
  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c.length > 0)) {
    rows.push(currentRow);
  }
  return rows;
}

export function recommendMappings(columnNames: string[], fileName: string): {
  departments: DepartmentId[];
  agents: string[];
} {
  const haystack = `${fileName} ${columnNames.join(' ')}`.toLowerCase();
  const scores: Array<{ dept: DepartmentId; score: number }> = [];

  (Object.keys(DEPT_KEYWORDS) as DepartmentId[]).forEach((dept) => {
    const hits = DEPT_KEYWORDS[dept].filter((kw) => haystack.includes(kw)).length;
    if (hits > 0) scores.push({ dept, score: hits });
  });

  scores.sort((a, b) => b.score - a.score);
  const departments =
    scores.length > 0
      ? scores.slice(0, 3).map((s) => s.dept)
      : (['general-business'] as DepartmentId[]);

  const agents = Array.from(
    new Set(departments.flatMap((d) => DEPT_DEFAULT_AGENTS[d]).slice(0, 5)),
  );

  return { departments, agents };
}

export function buildProfileFromRows(
  headers: string[],
  rows: Record<string, string | number>[],
): {
  columns: DatasetColumnProfile[];
  duplicateRows: number;
  qualityScore: number;
} {
  const columns: DatasetColumnProfile[] = headers.map((h) => {
    const colValues = rows.map((r) => String(r[h] ?? ''));
    const missingCount = colValues.filter((v) => v.trim() === '').length;
    const nonEmpty = colValues.filter((v) => v.trim() !== '');
    return {
      name: h,
      detectedType: detectColumnType(colValues),
      missingCount,
      uniqueCount: new Set(nonEmpty).size,
      sampleValues: nonEmpty.slice(0, 3),
    };
  });

  const serializedRows = rows.map((r) => JSON.stringify(r));
  const duplicateRows = serializedRows.length - new Set(serializedRows).size;
  const totalCells = Math.max(1, rows.length * Math.max(1, headers.length));
  const missingCells = columns.reduce((acc, c) => acc + c.missingCount, 0);
  const qualityScore = Math.max(
    45,
    Math.min(
      100,
      Math.round(
        100 -
          (missingCells / totalCells) * 60 -
          (duplicateRows / Math.max(1, rows.length)) * 30,
      ),
    ),
  );

  return { columns, duplicateRows, qualityScore };
}

export async function parseUploadedDatasetFile(file: File): Promise<DatasetRecord> {
  const ext = file.name.split('.').pop()?.toUpperCase() ?? '';
  const allowed: DatasetRecord['fileType'][] = ['CSV', 'XLSX', 'XLS', 'JSON', 'PDF', 'DOCX'];
  const fileType: DatasetRecord['fileType'] = allowed.includes(ext as DatasetRecord['fileType'])
    ? (ext as DatasetRecord['fileType'])
    : 'CSV';

  let rows: Record<string, string | number>[] = [];
  let headers: string[] = [];

  if (fileType === 'CSV') {
    const text = await file.text();
    const matrix = parseCsvMatrix(text);
    if (matrix.length === 0) {
      throw new Error('The selected CSV file is empty.');
    }
    headers = matrix[0].map((h, i) => h || `column_${i + 1}`);
    rows = matrix.slice(1).map((cells) => {
      const record: Record<string, string | number> = {};
      headers.forEach((h, idx) => {
        const raw = cells[idx] ?? '';
        const num = Number(raw);
        record[h] = raw !== '' && !Number.isNaN(num) ? num : raw;
      });
      return record;
    });
  } else if (fileType === 'XLSX' || fileType === 'XLS') {
    const XLSX = await import('xlsx');
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('The Excel workbook has no readable sheets.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    });
    if (rawObjects.length === 0) {
      throw new Error(`Sheet "${firstSheetName}" contains no rows.`);
    }
    const keySet = new Set<string>();
    rawObjects.forEach((obj) => Object.keys(obj).forEach((k) => keySet.add(k)));
    headers = Array.from(keySet);
    rows = rawObjects.map((obj) => {
      const rec: Record<string, string | number> = {};
      headers.forEach((h) => {
        const v = obj[h];
        rec[h] = typeof v === 'number' || typeof v === 'string' ? v : String(v ?? '');
      });
      return rec;
    });
  } else if (fileType === 'JSON') {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    const arr = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' && parsed !== null
        ? [parsed]
        : [];
    if (arr.length === 0) {
      throw new Error('JSON file must contain an object or non-empty array of records.');
    }
    const keySet = new Set<string>();
    arr.slice(0, 100).forEach((item) => {
      if (typeof item === 'object' && item !== null) {
        Object.keys(item).forEach((k) => keySet.add(k));
      }
    });
    headers = Array.from(keySet);
    rows = arr.map((item) => {
      const obj = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
      const rec: Record<string, string | number> = {};
      headers.forEach((h) => {
        const val = obj[h];
        rec[h] = typeof val === 'number' || typeof val === 'string' ? val : JSON.stringify(val ?? '');
      });
      return rec;
    });
  } else {
    // PDF / DOCX: send to backend /api/datasets/parse-document (pypdf / python-docx) with local fallback
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    const base64 = btoa(binary);

    let parsedRemote = false;
    try {
      const token = localStorage.getItem('grownexa_session_token_v1');
      if (token) {
        const resp = await fetch('/api/datasets/parse-document', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ fileName: file.name, contentBase64: base64 }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            headers?: string[];
            rows?: Array<Record<string, string | number>>;
          };
          if (data.headers?.length && data.rows?.length) {
            headers = data.headers;
            rows = data.rows;
            parsedRemote = true;
          }
        }
      }
    } catch {
      // Fallback to local snippet probe below
    }

    if (!parsedRemote) {
      const textProbe = new TextDecoder('utf-8', { fatal: false }).decode(buf);
      const readableMatches =
        textProbe.match(/[A-Za-z0-9][A-Za-z0-9 ,.;:!?'"()/%$-]{12,}/g) ?? [];
      const snippet = readableMatches.slice(0, 4).join(' | ').slice(0, 220);

      headers = ['document_name', 'format', 'size_kb', 'extracted_text_preview'];
      rows = [
        {
          document_name: file.name,
          format: fileType,
          size_kb: Math.max(1, Math.round(file.size / 1024)),
          extracted_text_preview:
            snippet ||
            'Binary document stream indexed (connect Python AI Engine for full PDF/DOCX extraction)',
        },
      ];
    }
  }

  const { columns, duplicateRows, qualityScore } = buildProfileFromRows(headers, rows);
  const mapping = recommendMappings(headers, file.name);
  const now = new Date().toISOString();

  return {
    id: `ds-${Date.now().toString(36)}`,
    name: file.name.replace(/\.[^/.]+$/, ''),
    fileName: file.name,
    fileType,
    sizeBytes: file.size,
    uploadedAt: now,
    rowCount: rows.length,
    columnCount: headers.length,
    duplicateRows,
    qualityScore,
    status: mapping.departments.length > 0 ? 'Ready' : 'Needs Mapping',
    isDemo: false,
    accessLevel: 'Organization',
    versions: [
      {
        version: 1,
        createdAt: now,
        note: `Initial upload (${fileType})`,
        rowCount: rows.length,
        qualityScore,
      },
    ],
    mappedDepartments: mapping.departments,
    recommendedAgents: mapping.agents,
    columns,
    previewRows: rows.slice(0, 12),
    records: rows.slice(0, 1000),
  };
}

/** Deduplicate rows and impute missing numeric/string cells cleanly */
export function cleanDatasetRecord(dataset: DatasetRecord): DatasetRecord {
  const sourceRows =
    dataset.records && dataset.records.length > 0
      ? dataset.records
      : dataset.previewRows;

  const seen = new Set<string>();
  const deduped: Record<string, string | number>[] = [];
  sourceRows.forEach((row) => {
    const key = JSON.stringify(row);
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push({ ...row });
    }
  });

  const colMeans = new Map<string, number>();
  dataset.columns.forEach((col) => {
    if (col.detectedType === 'number' || col.detectedType === 'currency') {
      const vals = deduped
        .map((r) => r[col.name])
        .filter((raw) => raw !== undefined && raw !== null && String(raw).trim() !== '')
        .map((raw) => Number(raw))
        .filter((n) => !Number.isNaN(n));
      if (vals.length > 0) {
        const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
        colMeans.set(col.name, Math.round(mean * 100) / 100);
      }
    }
  });

  const cleanedRows = deduped.map((row) => {
    const next = { ...row };
    dataset.columns.forEach((col) => {
      const val = next[col.name];
      if (val === undefined || val === null || String(val).trim() === '') {
        next[col.name] = colMeans.get(col.name) ?? 'N/A';
      }
    });
    return next;
  });

  const headers = dataset.columns.map((c) => c.name);
  const { columns, duplicateRows, qualityScore } = buildProfileFromRows(
    headers,
    cleanedRows,
  );
  const nextVersionNum = (dataset.versions?.length ?? 1) + 1;

  return {
    ...dataset,
    rowCount: cleanedRows.length,
    duplicateRows,
    qualityScore,
    columns,
    previewRows: cleanedRows.slice(0, 12),
    records: cleanedRows,
    versions: [
      {
        version: nextVersionNum,
        createdAt: new Date().toISOString(),
        note: `Cleaned: removed ${sourceRows.length - deduped.length} duplicates & imputed missing cells`,
        rowCount: cleanedRows.length,
        qualityScore,
      },
      ...(dataset.versions ?? []),
    ],
  };
}

export function exportDatasetToCsv(dataset: DatasetRecord): string {
  const rows =
    dataset.records && dataset.records.length > 0
      ? dataset.records
      : dataset.previewRows;
  const headers = dataset.columns.map((c) => c.name);
  const escape = (val: unknown) => {
    const s = String(val ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  return [
    headers.map(escape).join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ].join('\n');
}
