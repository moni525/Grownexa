import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEMO_APPROVALS,
  DEMO_DATASETS,
  DEMO_ORGANIZATION,
  DEMO_WORKFLOWS,
} from '../../src/data/demoWorkspace';
import type {
  AgentExecutionResult,
  ApprovalItem,
  AuditLogEntry,
  BrandKit,
  DatasetRecord,
  OrchestrationRun,
  OrganizationProfile,
  UserProfile,
  WebStudioProject,
  WorkflowDefinition,
} from '../../src/types/domain';

export interface StoredUserRecord extends UserProfile {
  passwordHash: string;
  organizationId: string;
}

export interface TenantScopedRecord<T> {
  organizationId: string;
  item: T;
}

export interface SessionRecord {
  userId: string;
  organizationId: string;
  createdAt: string;
  expiresAt: string;
}

export interface PersistedDatabase {
  users: StoredUserRecord[];
  sessions: Record<string, SessionRecord>;
  organizations: Record<string, OrganizationProfile>;
  approvals: TenantScopedRecord<ApprovalItem>[];
  workflows: TenantScopedRecord<WorkflowDefinition>[];
  datasets: TenantScopedRecord<DatasetRecord>[];
  executions: TenantScopedRecord<AgentExecutionResult>[];
  orchestrations: TenantScopedRecord<OrchestrationRun>[];
  websites: TenantScopedRecord<WebStudioProject>[];
  brands: TenantScopedRecord<BrandKit>[];
  auditLogs: AuditLogEntry[];
  disabledAgentIds: string[];
  disabledAgentsByOrg: Record<string, string[]>;
  disabledLanguageTags: string[];
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'grownexa-data')
  : path.resolve(process.cwd(), 'server', 'data');
const DB_PATH = path.join(DATA_DIR, 'grownexa-db.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function seedTenantWorkspace(orgId: string, db: PersistedDatabase): void {
  const scoped = <T>(items: T[]): TenantScopedRecord<T>[] =>
    items.map((item) => ({ organizationId: orgId, item: structuredClone(item) }));

  db.approvals = [
    ...db.approvals.filter((r) => r.organizationId !== orgId),
    ...scoped(DEMO_APPROVALS),
  ];
  db.workflows = [
    ...db.workflows.filter((r) => r.organizationId !== orgId),
    ...scoped(DEMO_WORKFLOWS),
  ];
  db.datasets = [
    ...db.datasets.filter((r) => r.organizationId !== orgId),
    ...scoped(DEMO_DATASETS),
  ];
  db.executions = db.executions.filter((r) => r.organizationId !== orgId);
  db.orchestrations = db.orchestrations.filter((r) => r.organizationId !== orgId);
  db.websites = db.websites.filter((r) => r.organizationId !== orgId);
  db.brands = db.brands.filter((r) => r.organizationId !== orgId);
}

function createSeedDatabase(): PersistedDatabase {
  const orgId = DEMO_ORGANIZATION.id;
  const db: PersistedDatabase = {
    users: [
      {
        id: 'usr-demo-founder',
        fullName: 'Aarav Mehta',
        email: 'founder@luminabotanicals.demo',
        role: 'Owner',
        jobTitle: 'Founder & CEO',
        avatarInitials: 'AM',
        passwordHash: hashPassword('DemoPass123!'),
        organizationId: orgId,
      },
    ],
    sessions: {},
    organizations: {
      [orgId]: structuredClone(DEMO_ORGANIZATION),
    },
    approvals: [],
    workflows: [],
    datasets: [],
    executions: [],
    orchestrations: [],
    websites: [],
    brands: [],
    auditLogs: [
      {
        id: 'audit-seed-1',
        timestamp: new Date().toISOString(),
        actorEmail: 'system@grownexa.local',
        actorRole: 'System',
        organizationId: orgId,
        action: 'WORKSPACE_SEEDED',
        target: orgId,
        status: 'success',
      },
    ],
    disabledAgentIds: [],
    disabledAgentsByOrg: {},
    disabledLanguageTags: [],
  };
  seedTenantWorkspace(orgId, db);
  return db;
}

function loadDatabase(): PersistedDatabase {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
      if (parsed.organizations && Array.isArray(parsed.users)) {
        const base = createSeedDatabase();
        return {
          ...base,
          ...parsed,
          auditLogs: parsed.auditLogs ?? base.auditLogs,
          websites: parsed.websites ?? [],
          brands: parsed.brands ?? [],
          disabledAgentIds: parsed.disabledAgentIds ?? [],
          disabledAgentsByOrg: parsed.disabledAgentsByOrg ?? {},
          disabledLanguageTags: parsed.disabledLanguageTags ?? [],
        };
      }
    }
  } catch (err) {
    console.warn('[GROWNEXA STORE] Re-seeding DB after read mismatch:', err);
  }
  const seeded = createSeedDatabase();
  saveDatabase(seeded);
  return seeded;
}

export function saveDatabase(db: PersistedDatabase): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('[GROWNEXA STORE] Unable to persist DB:', err);
  }
}

export const memoryStore: PersistedDatabase = loadDatabase();

export function getDisabledAgentsForOrg(orgId: string): string[] {
  const orgScoped = memoryStore.disabledAgentsByOrg[orgId] ?? [];
  return Array.from(new Set([...memoryStore.disabledAgentIds, ...orgScoped]));
}

export function appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): void {
  memoryStore.auditLogs = [
    {
      id: `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    },
    ...memoryStore.auditLogs,
  ].slice(0, 300);
}

export function resetTenantWorkspace(orgId: string): void {
  if (orgId === DEMO_ORGANIZATION.id) {
    memoryStore.organizations[orgId] = structuredClone(DEMO_ORGANIZATION);
  }
  memoryStore.disabledAgentsByOrg[orgId] = [];
  seedTenantWorkspace(orgId, memoryStore);
  saveDatabase(memoryStore);
}
