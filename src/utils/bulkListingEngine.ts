import type { DatasetRecord } from '../types/domain';

export interface ProductListingDraft {
  id: string;
  sku: string;
  rawName: string;
  price: number;
  stockQty: number;
  category: string;
  attributes: string;
  generatedTitle: string;
  generatedDescription: string;
  validationErrors: string[];
  approved: boolean;
}

export const SAMPLE_RAW_PRODUCTS: Array<Record<string, string | number>> = [
  {
    sku: 'LUM-SER-030',
    product_name: 'vitamin c glow serum 30ml',
    price: 42.0,
    inventory: 240,
    attributes: 'cold-pressed, vegan, amber glass dropper',
  },
  {
    sku: 'LUM-CLN-120',
    product_name: 'chamomile gentle gel cleanser 120ml',
    price: 28.5,
    inventory: 185,
    attributes: 'sulfate-free, pH balanced, sensitive skin',
  },
  {
    sku: 'LUM-KIT-001',
    product_name: 'botanical evening ritual bundle',
    price: 89.0,
    inventory: 64,
    attributes: 'gift box, refillable, 3-piece skincare set',
  },
  {
    sku: '',
    product_name: 'hydrating mist 50ml',
    price: -5,
    inventory: 12,
    attributes: 'rosewater, travel size',
  },
];

function inferCategory(name: string, attrs: string): string {
  const text = `${name} ${attrs}`.toLowerCase();
  if (/serum|cleanser|mist|skincare|cream|lotion|botanical/.test(text)) {
    return 'Beauty & Skincare';
  }
  if (/shirt|hoodie|dress|apparel|cotton|jacket/.test(text)) {
    return 'Apparel & Fashion';
  }
  if (/tea|coffee|snack|organic|protein/.test(text)) {
    return 'Food & Beverage';
  }
  if (/charger|usb|cable|keyboard|audio|tech/.test(text)) {
    return 'Consumer Electronics';
  }
  return 'General Ecommerce';
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

export function buildProductListingsFromRows(
  rows: Array<Record<string, string | number>>,
): ProductListingDraft[] {
  const seenSkus = new Set<string>();

  return rows.map((row, idx) => {
    const sku = String(row.sku ?? row.SKU ?? row.product_id ?? '').trim();
    const rawName = String(
      row.product_name ?? row.name ?? row.title ?? `Product ${idx + 1}`,
    ).trim();
    const price = Number(
      String(row.price ?? row.unit_price ?? row.gross_revenue ?? 0).replace(/[$,\s]/g, ''),
    );
    const stockQty = Number(row.inventory ?? row.stock ?? row.qty ?? 0);
    const attributes = String(
      row.attributes ?? row.tags ?? row.variant ?? 'Standard retail edition',
    ).trim();

    const errors: string[] = [];
    if (!sku) errors.push('Missing SKU');
    else if (seenSkus.has(sku)) errors.push(`Duplicate SKU (${sku})`);
    if (sku) seenSkus.add(sku);

    if (!rawName || rawName.length < 3) errors.push('Name too short');
    if (Number.isNaN(price) || price <= 0) errors.push('Price must be > 0');
    if (Number.isNaN(stockQty) || stockQty < 0) errors.push('Invalid stock qty');

    const category = inferCategory(rawName, attributes);
    const cleanName = toTitleCase(rawName);
    const firstAttr = attributes.split(',')[0]?.trim() || 'Premium Quality';
    const generatedTitle = `${cleanName} — ${toTitleCase(firstAttr)} (${category})`;
    const generatedDescription = `Shop ${cleanName} in ${category}. Crafted with ${attributes}. Backed by transparent inventory availability (${Math.max(
      0,
      Number.isNaN(stockQty) ? 0 : stockQty,
    )} units ready to ship).`;

    return {
      id: `prod-${idx + 1}-${Date.now().toString(36)}`,
      sku,
      rawName,
      price: Number.isNaN(price) ? 0 : price,
      stockQty: Number.isNaN(stockQty) ? 0 : stockQty,
      category,
      attributes,
      generatedTitle,
      generatedDescription,
      validationErrors: errors,
      approved: errors.length === 0,
    };
  });
}

export function extractProductRowsFromDataset(
  dataset?: DatasetRecord,
): Array<Record<string, string | number>> {
  if (!dataset) return SAMPLE_RAW_PRODUCTS;
  const rows =
    dataset.records && dataset.records.length > 0
      ? dataset.records
      : dataset.previewRows;
  return rows.slice(0, 100);
}

export function exportListingsToShopifyCsv(items: ProductListingDraft[]): string {
  const headers = [
    'Handle',
    'Title',
    'Body (HTML)',
    'Type',
    'Tags',
    'Variant SKU',
    'Variant Price',
    'Variant Inventory Qty',
    'Status',
  ];
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  return [
    headers.join(','),
    ...items.map((p) => {
      const handle = (p.sku || p.rawName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      return [
        handle,
        p.generatedTitle,
        `<p>${p.generatedDescription}</p>`,
        p.category,
        p.attributes,
        p.sku,
        p.price.toFixed(2),
        p.stockQty,
        p.approved ? 'active' : 'draft',
      ]
        .map(esc)
        .join(',');
    }),
  ].join('\n');
}
