import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  agentGateway,
  GatewayNotConfiguredError,
  GatewayUpstreamError,
  GatewayExecutionRequestSchema,
  GatewayOrchestrationRequestSchema,
} from '../adapters/agentGateway';
import { ENV } from '../config/env';
import { SPECIALIZED_AGENTS } from '../../src/data/agents';
import { DEMO_ORGANIZATION } from '../../src/data/demoWorkspace';
import {
  appendAuditLog,
  getDisabledAgentsForOrg,
  hashPassword,
  memoryStore,
  resetTenantWorkspace,
  saveDatabase,
  seedTenantWorkspace,
  verifyPassword,
  type StoredUserRecord,
} from '../store/memoryStore';
import type {
  AgentExecutionResult,
  ApprovalItem,
  BrandKit,
  DatasetRecord,
  OrchestrationRun,
  OrganizationProfile,
  UserProfile,
  WebStudioProject,
  WorkflowDefinition,
} from '../../src/types/domain';

interface AuthenticatedRequest extends Request {
  authUser?: StoredUserRecord;
  authOrgId?: string;
  authToken?: string;
}

export const apiRouter = Router();

// In-memory login rate limiter (per IP + normalized email)
const failedLoginTracker = new Map<string, { count: number; resetAt: number }>();

export function clearLoginRateLimits(): void {
  failedLoginTracker.clear();
}

function getRateLimitKey(req: Request, email: string): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return `${ip}:${email.trim().toLowerCase()}`;
}

function toPublicUser(u: UserProfile): UserProfile {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    jobTitle: u.jobTitle,
    avatarInitials: u.avatarInitials,
    ...(u.preferredLanguageTag ? { preferredLanguageTag: u.preferredLanguageTag } : {}),
    ...(u.preferredLanguageName ? { preferredLanguageName: u.preferredLanguageName } : {}),
  };
}

export function canRoleReadDataset(
  role: UserProfile['role'],
  accessLevel?: DatasetRecord['accessLevel'],
): boolean {
  if (accessLevel === 'Restricted') {
    return role === 'Owner';
  }
  if (accessLevel === 'Admin Only') {
    return role === 'Owner' || role === 'Admin';
  }
  return true;
}

export function canRoleModifyDataset(
  role: UserProfile['role'],
  accessLevel?: DatasetRecord['accessLevel'],
): boolean {
  if (role === 'Viewer') return false;
  return canRoleReadDataset(role, accessLevel);
}

function issueSessionToken(userId: string, organizationId: string): {
  token: string;
  expiresAt: string;
} {
  const token = crypto.randomBytes(24).toString('hex');
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + ENV.SESSION_TTL_MINUTES * 60 * 1000,
  ).toISOString();
  memoryStore.sessions[token] = {
    userId,
    organizationId,
    createdAt: now.toISOString(),
    expiresAt,
  };
  return { token, expiresAt };
}

function getTenantSnapshot(orgId: string, role: UserProfile['role']) {
  const organization =
    memoryStore.organizations[orgId] ?? structuredClone(DEMO_ORGANIZATION);
  return {
    organization,
    datasets: memoryStore.datasets
      .filter(
        (r) =>
          r.organizationId === orgId &&
          canRoleReadDataset(role, r.item.accessLevel),
      )
      .map((r) => r.item),
    workflows: memoryStore.workflows
      .filter((r) => r.organizationId === orgId)
      .map((r) => r.item),
    approvals: memoryStore.approvals
      .filter((r) => r.organizationId === orgId)
      .map((r) => r.item),
    executions: memoryStore.executions
      .filter((r) => r.organizationId === orgId)
      .map((r) => r.item),
    orchestrations: memoryStore.orchestrations
      .filter((r) => r.organizationId === orgId)
      .map((r) => r.item),
    websites: memoryStore.websites
      .filter((r) => r.organizationId === orgId)
      .map((r) => r.item),
    brands: memoryStore.brands
      .filter((r) => r.organizationId === orgId)
      .map((r) => r.item),
    disabledAgentIds: getDisabledAgentsForOrg(orgId),
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required (missing Bearer token).' });
    return;
  }

  const session = memoryStore.sessions[token];
  if (!session) {
    res.status(401).json({ error: 'Invalid or revoked session token.' });
    return;
  }

  if (session.expiresAt && Date.now() > Date.parse(session.expiresAt)) {
    delete memoryStore.sessions[token];
    saveDatabase(memoryStore);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  const user = memoryStore.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Session user no longer exists.' });
    return;
  }

  req.authUser = user;
  req.authOrgId = session.organizationId;
  req.authToken = token;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || (req.authUser.role !== 'Owner' && req.authUser.role !== 'Admin')) {
    res.status(403).json({ error: 'Owner or Admin role required for this action.' });
    return;
  }
  next();
}

async function probeExternalAiHealth() {
  const configured = agentGateway.isConfigured();
  if (!configured) {
    return {
      remoteConfigured: false,
      upstreamReachable: false,
      apiKeyConfigured: agentGateway.hasApiKeyConfigured(),
      mlRuntime: null as string | null,
      registeredSpecs: 0,
      activeMode: 'Local Rule-Based + Mock Engine',
      openaiConfigured: false,
      geminiConfigured: false,
      message:
        'AGENT_SERVICE_URL is not configured yet. Using Dataset-Grounded + Rule-Based Engine in sandbox.',
    };
  }

  try {
    const res = await fetch(`${ENV.AGENT_SERVICE_URL.replace(/\/+$/, '')}/health`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) {
      return {
        remoteConfigured: true,
        upstreamReachable: false,
        apiKeyConfigured: agentGateway.hasApiKeyConfigured(),
        mlRuntime: null,
        registeredSpecs: 0,
        activeMode: 'Remote Configured (Unreachable)',
        openaiConfigured: false,
        geminiConfigured: false,
        message: `Configured at ${ENV.AGENT_SERVICE_URL}, returned HTTP ${res.status}.`,
      };
    }
    const body = (await res.json()) as {
      mlRuntime?: string;
      registeredSpecs?: number;
      activeMode?: string;
      openaiConfigured?: boolean;
      geminiConfigured?: boolean;
    };
    return {
      remoteConfigured: true,
      upstreamReachable: true,
      apiKeyConfigured: agentGateway.hasApiKeyConfigured(),
      mlRuntime: body.mlRuntime ?? 'External AI Agent Service',
      registeredSpecs: body.registeredSpecs ?? 48,
      activeMode: body.activeMode ?? 'Deterministic ML + NLP Engine',
      openaiConfigured: Boolean(body.openaiConfigured),
      geminiConfigured: Boolean(body.geminiConfigured),
      message: `Live connection to ${body.mlRuntime ?? 'AI Engine'} (${body.activeMode ?? 'Connected'}).`,
    };
  } catch {
    return {
      remoteConfigured: true,
      upstreamReachable: false,
      apiKeyConfigured: agentGateway.hasApiKeyConfigured(),
      mlRuntime: null,
      registeredSpecs: 0,
      activeMode: 'Remote Configured (Offline)',
      openaiConfigured: false,
      geminiConfigured: false,
      message: `AGENT_SERVICE_URL (${ENV.AGENT_SERVICE_URL}) is currently offline. Start Python engine with "npm run dev:ai".`,
    };
  }
}

apiRouter.get('/health', async (_req, res) => {
  const gateway = await probeExternalAiHealth();
  res.json({
    ok: true,
    service: 'grownexa-foundation-api',
    mode: 'multi-tenant-json-store',
    agentGatewayConfigured: gateway.remoteConfigured,
    agentGatewayReachable: gateway.upstreamReachable,
    aiEngineMode: gateway.activeMode,
  });
});

// Explicit Demo Login Endpoint
apiRouter.post('/auth/demo', (_req, res) => {
  const demoUser = memoryStore.users.find((u) => u.id === 'usr-demo-founder');
  if (!demoUser) {
    res.status(404).json({ error: 'Demo account unavailable.' });
    return;
  }
  const { token, expiresAt } = issueSessionToken(demoUser.id, demoUser.organizationId);
  appendAuditLog({
    actorEmail: demoUser.email,
    actorRole: demoUser.role,
    organizationId: demoUser.organizationId,
    action: 'DEMO_LOGIN',
    target: demoUser.organizationId,
    status: 'success',
  });
  saveDatabase(memoryStore);

  res.json({
    token,
    expiresAt,
    user: toPublicUser(demoUser),
    ...getTenantSnapshot(demoUser.organizationId, demoUser.role),
  });
});

// Strict Login with Rate Limiting & scrypt verification
apiRouter.post('/auth/login', (req, res) => {
  const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
  if (!email || !email.includes('@') || !password || password.length < 8) {
    res.status(400).json({ error: 'Valid email and password (8+ chars) are required.' });
    return;
  }

  const normalized = email.trim().toLowerCase();
  const limitKey = getRateLimitKey(req, normalized);
  const now = Date.now();
  const tracker = failedLoginTracker.get(limitKey);

  if (tracker && now < tracker.resetAt && tracker.count >= ENV.LOGIN_RATE_LIMIT_MAX) {
    const retrySeconds = Math.max(1, Math.ceil((tracker.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retrySeconds));
    appendAuditLog({
      actorEmail: normalized,
      actorRole: 'Anonymous',
      organizationId: 'unknown',
      action: 'LOGIN_RATE_LIMITED',
      target: normalized,
      status: 'denied',
    });
    saveDatabase(memoryStore);
    res.status(429).json({
      error: `Too many failed login attempts. Please try again in ${retrySeconds}s.`,
    });
    return;
  }

  if (tracker && now >= tracker.resetAt) {
    failedLoginTracker.delete(limitKey);
  }

  const existing = memoryStore.users.find(
    (u) => u.email.toLowerCase() === normalized,
  );

  if (!existing || !verifyPassword(password, existing.passwordHash)) {
    const current = failedLoginTracker.get(limitKey);
    const nextCount = current && now < current.resetAt ? current.count + 1 : 1;
    failedLoginTracker.set(limitKey, {
      count: nextCount,
      resetAt:
        current && now < current.resetAt
          ? current.resetAt
          : now + ENV.LOGIN_RATE_LIMIT_WINDOW_MS,
    });

    appendAuditLog({
      actorEmail: normalized,
      actorRole: 'Anonymous',
      organizationId: existing?.organizationId ?? 'unknown',
      action: 'LOGIN_FAILED',
      target: normalized,
      status: 'denied',
    });
    saveDatabase(memoryStore);
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  failedLoginTracker.delete(limitKey);
  const { token, expiresAt } = issueSessionToken(existing.id, existing.organizationId);
  appendAuditLog({
    actorEmail: existing.email,
    actorRole: existing.role,
    organizationId: existing.organizationId,
    action: 'LOGIN_SUCCESS',
    target: existing.id,
    status: 'success',
  });
  saveDatabase(memoryStore);

  res.json({
    token,
    expiresAt,
    user: toPublicUser(existing),
    ...getTenantSnapshot(existing.organizationId, existing.role),
  });
});

// Server-Side Logout & Token Revocation
apiRouter.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  const token = req.authToken!;
  delete memoryStore.sessions[token];
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: 'LOGOUT',
    target: req.authUser!.id,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json({ ok: true, revoked: true });
});

apiRouter.post('/auth/register', (req, res) => {
  const { fullName, email, password, orgName } = (req.body ?? {}) as {
    fullName?: string;
    email?: string;
    password?: string;
    orgName?: string;
  };

  if (
    !fullName ||
    !email ||
    !email.includes('@') ||
    !password ||
    password.length < 8 ||
    !orgName
  ) {
    res
      .status(400)
      .json({ error: 'All registration fields are required (password 8+ chars).' });
    return;
  }

  const normalized = email.trim().toLowerCase();
  if (memoryStore.users.some((u) => u.email.toLowerCase() === normalized)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const orgId = `org-${Date.now().toString(36)}`;
  memoryStore.organizations[orgId] = {
    ...structuredClone(DEMO_ORGANIZATION),
    id: orgId,
    name: orgName.trim(),
    onboardingCompleted: false,
  };
  seedTenantWorkspace(orgId, memoryStore);

  const newUser: StoredUserRecord = {
    id: `usr-${Date.now().toString(36)}`,
    fullName: fullName.trim(),
    email: normalized,
    role: 'Owner',
    jobTitle: 'Founder',
    avatarInitials: fullName
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
    passwordHash: hashPassword(password),
    organizationId: orgId,
  };

  memoryStore.users.push(newUser);
  const { token, expiresAt } = issueSessionToken(newUser.id, orgId);
  appendAuditLog({
    actorEmail: newUser.email,
    actorRole: newUser.role,
    organizationId: orgId,
    action: 'ORG_REGISTERED',
    target: orgName.trim(),
    status: 'success',
  });
  saveDatabase(memoryStore);

  res.status(201).json({
    token,
    expiresAt,
    user: toPublicUser(newUser),
    ...getTenantSnapshot(orgId, newUser.role),
  });
});

apiRouter.put('/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const { fullName, jobTitle, preferredLanguageTag, preferredLanguageName } = (req.body ?? {}) as {
    fullName?: string;
    jobTitle?: string;
    preferredLanguageTag?: string;
    preferredLanguageName?: string;
  };
  if (!fullName || fullName.trim().length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  user.fullName = fullName.trim();
  if (jobTitle !== undefined) user.jobTitle = jobTitle.trim();
  if (preferredLanguageTag) {
    user.preferredLanguageTag = preferredLanguageTag.trim();
    if (preferredLanguageName) {
      user.preferredLanguageName = preferredLanguageName.trim();
    }
    if (user.role === 'Owner' || user.role === 'Admin') {
      const org = memoryStore.organizations[req.authOrgId!];
      if (org) {
        org.languageTag = user.preferredLanguageTag;
        if (user.preferredLanguageName) org.languageName = user.preferredLanguageName;
      }
    }
  }
  user.avatarInitials = user.fullName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  appendAuditLog({
    actorEmail: user.email,
    actorRole: user.role,
    organizationId: req.authOrgId!,
    action: 'PROFILE_UPDATED',
    target: user.id,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json(toPublicUser(user));
});

apiRouter.put('/auth/preferences', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;
  const { languageTag, languageName } = (req.body ?? {}) as {
    languageTag?: string;
    languageName?: string;
  };
  if (!languageTag || languageTag.trim().length < 2 || !languageName || languageName.trim().length < 2) {
    res.status(400).json({ error: 'Valid languageTag and languageName are required.' });
    return;
  }
  user.preferredLanguageTag = languageTag.trim();
  user.preferredLanguageName = languageName.trim();

  const org = memoryStore.organizations[req.authOrgId!];
  if (org && (user.role === 'Owner' || user.role === 'Admin')) {
    org.languageTag = user.preferredLanguageTag;
    org.languageName = user.preferredLanguageName;
  }

  appendAuditLog({
    actorEmail: user.email,
    actorRole: user.role,
    organizationId: req.authOrgId!,
    action: 'LANGUAGE_PREFERENCE_UPDATED',
    target: `${user.id}:${user.preferredLanguageTag}`,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json({
    user: toPublicUser(user),
    organization: org
      ? {
          ...org,
          languageTag: user.preferredLanguageTag,
          languageName: user.preferredLanguageName,
        }
      : undefined,
  });
});

// Unified Tenant-Isolated Workspace Hydration
apiRouter.get('/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({
    user: toPublicUser(req.authUser!),
    ...getTenantSnapshot(req.authOrgId!, req.authUser!.role),
  });
});

apiRouter.post('/workspace/reset', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const orgId = req.authOrgId!;
  resetTenantWorkspace(orgId);
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: orgId,
    action: 'WORKSPACE_RESET',
    target: orgId,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json(getTenantSnapshot(orgId, req.authUser!.role));
});

// Organization
apiRouter.get('/organization', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json(memoryStore.organizations[req.authOrgId!]);
});

apiRouter.put('/organization', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const orgId = req.authOrgId!;
  const patch = (req.body ?? {}) as Partial<OrganizationProfile>;
  if (patch.name !== undefined && patch.name.trim().length < 2) {
    res.status(400).json({ error: 'Organization name must be at least 2 characters.' });
    return;
  }
  memoryStore.organizations[orgId] = {
    ...memoryStore.organizations[orgId],
    ...patch,
    id: orgId,
  };
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: orgId,
    action: 'ORGANIZATION_UPDATED',
    target: memoryStore.organizations[orgId].name,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json(memoryStore.organizations[orgId]);
});

// Approvals
apiRouter.get('/approvals', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json(
    memoryStore.approvals
      .filter((r) => r.organizationId === req.authOrgId)
      .map((r) => r.item),
  );
});

apiRouter.post('/approvals', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers cannot create approval requests.' });
    return;
  }
  const item = req.body as ApprovalItem;
  if (!item?.id || !item?.title) {
    res.status(400).json({ error: 'Approval id and title are required.' });
    return;
  }
  memoryStore.approvals = [
    { organizationId: req.authOrgId!, item },
    ...memoryStore.approvals,
  ];
  saveDatabase(memoryStore);
  res.status(201).json(item);
});

apiRouter.post('/approvals/:id/decision', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { status, decisionNote } = (req.body ?? {}) as {
    status?: 'approved' | 'rejected';
    decisionNote?: string;
  };
  if (status !== 'approved' && status !== 'rejected') {
    res.status(400).json({ error: 'Decision status must be approved or rejected.' });
    return;
  }

  const idx = memoryStore.approvals.findIndex(
    (r) => r.organizationId === req.authOrgId && r.item.id === id,
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Approval item not found in your organization.' });
    return;
  }

  memoryStore.approvals[idx].item = {
    ...memoryStore.approvals[idx].item,
    status,
    decisionNote,
    decidedAt: new Date().toISOString(),
  };
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: `APPROVAL_${status.toUpperCase()}`,
    target: String(id),
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json(memoryStore.approvals[idx].item);
});

// Workflows
apiRouter.get('/workflows', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json(
    memoryStore.workflows
      .filter((r) => r.organizationId === req.authOrgId)
      .map((r) => r.item),
  );
});

apiRouter.post('/workflows', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers cannot create workflows.' });
    return;
  }
  const wf = req.body as WorkflowDefinition;
  if (!wf?.name) {
    res.status(400).json({ error: 'Workflow name is required.' });
    return;
  }
  memoryStore.workflows = [
    { organizationId: req.authOrgId!, item: wf },
    ...memoryStore.workflows,
  ];
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: 'WORKFLOW_CREATED',
    target: wf.name,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.status(201).json(wf);
});

apiRouter.post('/workflows/:id/toggle', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers cannot modify workflows.' });
    return;
  }
  const idx = memoryStore.workflows.findIndex(
    (r) => r.organizationId === req.authOrgId && r.item.id === req.params.id,
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  const { isActive } = (req.body ?? {}) as { isActive?: boolean };
  memoryStore.workflows[idx].item = {
    ...memoryStore.workflows[idx].item,
    isActive: Boolean(isActive),
  };
  saveDatabase(memoryStore);
  res.json(memoryStore.workflows[idx].item);
});

apiRouter.post('/workflows/:id/run', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers cannot execute workflows.' });
    return;
  }
  const idx = memoryStore.workflows.findIndex(
    (r) => r.organizationId === req.authOrgId && r.item.id === req.params.id,
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  const target = memoryStore.workflows[idx].item;
  const disabledIds = getDisabledAgentsForOrg(req.authOrgId!);
  const blockedNode = target.nodes.find(
    (n) => n.agentId && disabledIds.includes(n.agentId),
  );
  if (blockedNode) {
    res.status(403).json({
      error: `Workflow blocked: agent "${blockedNode.agentId}" is disabled by organization admin.`,
    });
    return;
  }

  const hasApproval = target.nodes.some((n) => n.type === 'approval');
  const nowIso = new Date().toISOString();
  const executionLogs = target.nodes.map((n, idx) => ({
    timestamp: new Date(Date.now() + idx * 120).toISOString(),
    nodeLabel: n.label,
    status: (n.type === 'approval' ? 'waiting_approval' : 'completed') as 'completed' | 'waiting_approval',
    message:
      n.type === 'approval'
        ? `Paused at human approval gate (${n.configSummary}).`
        : `Executed ${n.type} step "${n.label}" successfully (retry policy: max ${target.retryPolicy?.maxRetries ?? 2}).`,
  }));

  memoryStore.workflows[idx].item = {
    ...target,
    lastRunAt: nowIso,
    lastRunStatus: hasApproval ? 'Pending Approval' : 'Success',
    executionLogs: [...executionLogs, ...(target.executionLogs ?? [])].slice(0, 30),
    nodes: target.nodes.map((n) => ({
      ...n,
      status: n.type === 'approval' ? 'waiting_approval' : 'completed',
    })),
  };
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: 'WORKFLOW_EXECUTED',
    target: target.id,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json(memoryStore.workflows[idx].item);
});

// Parse PDF / DOCX documents via Python AI Engine (or Node fallback)
apiRouter.post('/datasets/parse-document', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers cannot upload or parse datasets.' });
    return;
  }
  const { fileName, contentBase64 } = (req.body ?? {}) as {
    fileName?: string;
    contentBase64?: string;
  };
  if (!fileName || !contentBase64) {
    res.status(400).json({ error: 'fileName and contentBase64 are required.' });
    return;
  }
  const buffer = Buffer.from(contentBase64, 'base64');

  if (ENV.AGENT_SERVICE_URL) {
    try {
      const form = new FormData();
      form.append('file', new Blob([buffer]), fileName);
      const headers: Record<string, string> = {};
      if (ENV.AGENT_SERVICE_API_KEY) {
        headers['X-API-Key'] = ENV.AGENT_SERVICE_API_KEY;
        headers.Authorization = `Bearer ${ENV.AGENT_SERVICE_API_KEY}`;
      }
      const upstream = await fetch(
        `${ENV.AGENT_SERVICE_URL.replace(/\/+$/, '')}/parse-document`,
        {
          method: 'POST',
          headers,
          body: form,
          signal: AbortSignal.timeout(15000),
        },
      );
      if (upstream.ok) {
        const parsed = await upstream.json();
        res.json(parsed);
        return;
      }
    } catch {
      // Fallback to local extraction if Python service is unavailable
    }
  }

  // Local fallback extraction
  const textProbe = buffer.toString('utf8');
  const matches = textProbe.match(/[A-Za-z0-9][A-Za-z0-9 ,.;:!?'"()/%$-]{10,}/g) ?? [];
  const rows =
    matches.length > 0
      ? matches.slice(0, 50).map((m, idx) => ({
          section_index: idx + 1,
          extracted_text: m.slice(0, 400),
        }))
      : [
          {
            document_name: fileName,
            extracted_text: 'Binary stream indexed (start Python ai_engine on :8001 for full pypdf/python-docx parsing).',
          },
        ];

  res.json({
    fileName,
    fileType: fileName.split('.').pop()?.toUpperCase() || 'PDF',
    headers: Object.keys(rows[0]),
    rows,
    rowCount: rows.length,
  });
});

// Datasets (with accessLevel RBAC & Tenant Isolation)
apiRouter.get('/datasets', requireAuth, (req: AuthenticatedRequest, res) => {
  const role = req.authUser!.role;
  res.json(
    memoryStore.datasets
      .filter(
        (r) =>
          r.organizationId === req.authOrgId &&
          canRoleReadDataset(role, r.item.accessLevel),
      )
      .map((r) => r.item),
  );
});

apiRouter.get('/datasets/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const entry = memoryStore.datasets.find(
    (r) => r.organizationId === req.authOrgId && r.item.id === req.params.id,
  );
  if (!entry) {
    res.status(404).json({ error: 'Dataset not found in your organization.' });
    return;
  }
  if (!canRoleReadDataset(req.authUser!.role, entry.item.accessLevel)) {
    appendAuditLog({
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      organizationId: req.authOrgId!,
      action: 'DATASET_ACCESS_DENIED',
      target: entry.item.id,
      status: 'denied',
    });
    saveDatabase(memoryStore);
    res.status(403).json({
      error: `Access denied: "${entry.item.accessLevel}" dataset requires elevated role permissions.`,
    });
    return;
  }
  res.json(entry.item);
});

apiRouter.post('/datasets', requireAuth, (req: AuthenticatedRequest, res) => {
  const role = req.authUser!.role;
  const ds = req.body as DatasetRecord;
  if (!ds?.id || !ds?.name) {
    res.status(400).json({ error: 'Dataset id and name are required.' });
    return;
  }

  const existing = memoryStore.datasets.find(
    (r) => r.organizationId === req.authOrgId && r.item.id === ds.id,
  );
  const existingLevel = existing?.item.accessLevel;
  const targetLevel = ds.accessLevel ?? existingLevel ?? 'Organization';

  if (
    !canRoleModifyDataset(role, existingLevel) ||
    !canRoleModifyDataset(role, targetLevel)
  ) {
    appendAuditLog({
      actorEmail: req.authUser!.email,
      actorRole: role,
      organizationId: req.authOrgId!,
      action: 'DATASET_WRITE_DENIED',
      target: ds.id,
      status: 'denied',
    });
    saveDatabase(memoryStore);
    res.status(403).json({
      error: 'Insufficient permissions to create or modify this dataset access level.',
    });
    return;
  }

  memoryStore.datasets = [
    { organizationId: req.authOrgId!, item: { ...ds, accessLevel: targetLevel } },
    ...memoryStore.datasets.filter(
      (r) => !(r.organizationId === req.authOrgId && r.item.id === ds.id),
    ),
  ];
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: role,
    organizationId: req.authOrgId!,
    action: 'DATASET_SAVED',
    target: ds.name,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.status(201).json({ ...ds, accessLevel: targetLevel });
});

apiRouter.patch('/datasets/:id/mapping', requireAuth, (req: AuthenticatedRequest, res) => {
  const idx = memoryStore.datasets.findIndex(
    (r) => r.organizationId === req.authOrgId && r.item.id === req.params.id,
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Dataset not found.' });
    return;
  }
  if (!canRoleModifyDataset(req.authUser!.role, memoryStore.datasets[idx].item.accessLevel)) {
    res.status(403).json({
      error: 'Insufficient permissions to modify dataset department mappings.',
    });
    return;
  }
  const { mappedDepartments } = (req.body ?? {}) as {
    mappedDepartments?: DatasetRecord['mappedDepartments'];
  };
  if (!Array.isArray(mappedDepartments)) {
    res.status(400).json({ error: 'mappedDepartments array is required.' });
    return;
  }
  memoryStore.datasets[idx].item = {
    ...memoryStore.datasets[idx].item,
    mappedDepartments,
    status: mappedDepartments.length > 0 ? 'Ready' : 'Needs Mapping',
  };
  saveDatabase(memoryStore);
  res.json(memoryStore.datasets[idx].item);
});

apiRouter.delete('/datasets/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const existing = memoryStore.datasets.find(
    (r) => r.organizationId === req.authOrgId && r.item.id === req.params.id,
  );
  if (!existing) {
    res.status(404).json({ error: 'Dataset not found.' });
    return;
  }
  if (!canRoleModifyDataset(req.authUser!.role, existing.item.accessLevel)) {
    res.status(403).json({
      error: 'Insufficient permissions to delete this dataset.',
    });
    return;
  }
  memoryStore.datasets = memoryStore.datasets.filter(
    (r) => !(r.organizationId === req.authOrgId && r.item.id === req.params.id),
  );
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: 'DATASET_DELETED',
    target: String(req.params.id),
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json({ deleted: true });
});

// Executions & Orchestrations History (enforcing disabledAgentIds)
apiRouter.post('/executions', requireAuth, (req: AuthenticatedRequest, res) => {
  const exec = req.body as AgentExecutionResult;
  if (!exec?.executionId || !exec?.agentId) {
    res.status(400).json({ error: 'executionId and agentId are required.' });
    return;
  }
  const disabledIds = getDisabledAgentsForOrg(req.authOrgId!);
  if (disabledIds.includes(exec.agentId)) {
    res.status(403).json({
      error: `Agent "${exec.agentId}" is disabled by your organization administrator.`,
    });
    return;
  }
  memoryStore.executions = [
    { organizationId: req.authOrgId!, item: exec },
    ...memoryStore.executions,
  ].slice(0, 100);
  saveDatabase(memoryStore);
  res.status(201).json(exec);
});

apiRouter.post('/orchestrations', requireAuth, (req: AuthenticatedRequest, res) => {
  const run = req.body as OrchestrationRun;
  if (!run?.id || !run?.objective) {
    res.status(400).json({ error: 'Orchestration id and objective are required.' });
    return;
  }
  const disabledIds = getDisabledAgentsForOrg(req.authOrgId!);
  const blockedStep = (run.steps ?? []).find((s) => disabledIds.includes(s.agentId));
  if (blockedStep) {
    res.status(403).json({
      error: `Orchestration blocked: agent "${blockedStep.agentId}" is disabled.`,
    });
    return;
  }
  memoryStore.orchestrations = [
    { organizationId: req.authOrgId!, item: run },
    ...memoryStore.orchestrations,
  ].slice(0, 50);
  saveDatabase(memoryStore);
  res.status(201).json(run);
});

// WebStudio Projects & Brand Studio Kits
apiRouter.post('/websites', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers cannot modify WebStudio projects.' });
    return;
  }
  const site = req.body as WebStudioProject;
  if (!site?.id || !site?.name) {
    res.status(400).json({ error: 'Website project id and name required.' });
    return;
  }
  memoryStore.websites = [
    { organizationId: req.authOrgId!, item: site },
    ...memoryStore.websites.filter(
      (r) => !(r.organizationId === req.authOrgId && r.item.id === site.id),
    ),
  ];
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: 'WEBSTUDIO_SAVED',
    target: site.name,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.status(201).json(site);
});

apiRouter.post('/websites/:id/publish', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers cannot publish WebStudio projects.' });
    return;
  }
  const idx = memoryStore.websites.findIndex(
    (r) => r.organizationId === req.authOrgId && r.item.id === req.params.id,
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Save the WebStudio project before publishing.' });
    return;
  }
  const existing = memoryStore.websites[idx].item;
  const slugBase = existing.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'site';
  const slug = existing.publishedSlug || `${slugBase}-${existing.id.slice(-4)}`;
  const published: WebStudioProject = {
    ...existing,
    status: 'Live Hosted',
    publishedSlug: slug,
    publishedUrl: `/sites/${slug}`,
    publishedAt: new Date().toISOString(),
  };
  memoryStore.websites[idx].item = published;
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: 'WEBSTUDIO_PUBLISHED',
    target: `${published.name} (${published.publishedUrl})`,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json(published);
});

apiRouter.post('/brands', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers cannot modify Brand Kits.' });
    return;
  }
  const brand = req.body as BrandKit;
  if (!brand?.id || !brand?.brandName) {
    res.status(400).json({ error: 'Brand kit id and brandName required.' });
    return;
  }
  memoryStore.brands = [
    { organizationId: req.authOrgId!, item: brand },
    ...memoryStore.brands.filter(
      (r) => !(r.organizationId === req.authOrgId && r.item.id === brand.id),
    ),
  ];
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: 'BRAND_KIT_SAVED',
    target: brand.brandName,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.status(201).json(brand);
});

// Admin Overview, User Provisioning & Agent Governance (RBAC guarded)
apiRouter.get('/admin/overview', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
  const orgId = req.authOrgId!;
  const gateway = await probeExternalAiHealth();
  res.json({
    organizations: [memoryStore.organizations[orgId]].filter(Boolean),
    users: memoryStore.users
      .filter((u) => u.organizationId === orgId)
      .map(toPublicUser),
    auditLogs: memoryStore.auditLogs.filter((l) => l.organizationId === orgId),
    disabledAgentIds: getDisabledAgentsForOrg(orgId),
    disabledLanguageTags: memoryStore.disabledLanguageTags,
    agentGatewayConfigured: gateway.remoteConfigured,
    agentGatewayReachable: gateway.upstreamReachable,
    gatewayHealth: gateway,
  });
});

apiRouter.post('/admin/users', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { fullName, email, password, role, jobTitle } = (req.body ?? {}) as {
    fullName?: string;
    email?: string;
    password?: string;
    role?: UserProfile['role'];
    jobTitle?: string;
  };

  if (!fullName || !email || !email.includes('@') || !password || password.length < 8) {
    res.status(400).json({ error: 'Valid fullName, email, and 8+ char password required.' });
    return;
  }
  const allowedRoles: UserProfile['role'][] = ['Admin', 'Analyst', 'Viewer'];
  const assignedRole = role && allowedRoles.includes(role) ? role : 'Analyst';

  const normalized = email.trim().toLowerCase();
  if (memoryStore.users.some((u) => u.email.toLowerCase() === normalized)) {
    res.status(409).json({ error: 'Email already registered.' });
    return;
  }

  const newUser: StoredUserRecord = {
    id: `usr-${Date.now().toString(36)}`,
    fullName: fullName.trim(),
    email: normalized,
    role: assignedRole,
    jobTitle: jobTitle?.trim() || assignedRole,
    avatarInitials: fullName
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
    passwordHash: hashPassword(password),
    organizationId: req.authOrgId!,
  };

  memoryStore.users.push(newUser);
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: 'USER_PROVISIONED',
    target: `${newUser.email} (${assignedRole})`,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.status(201).json(toPublicUser(newUser));
});

apiRouter.post('/admin/agents/toggle', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { agentId, disabled } = (req.body ?? {}) as { agentId?: string; disabled?: boolean };
  if (!agentId) {
    res.status(400).json({ error: 'agentId required' });
    return;
  }
  const orgId = req.authOrgId!;
  const current = new Set(memoryStore.disabledAgentsByOrg[orgId] ?? []);
  if (disabled) {
    current.add(agentId);
  } else {
    current.delete(agentId);
    memoryStore.disabledAgentIds = memoryStore.disabledAgentIds.filter((id) => id !== agentId);
  }
  memoryStore.disabledAgentsByOrg[orgId] = Array.from(current);

  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: orgId,
    action: disabled ? 'AGENT_DISABLED' : 'AGENT_ENABLED',
    target: agentId,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json({ disabledAgentIds: getDisabledAgentsForOrg(orgId) });
});

apiRouter.post('/admin/languages/toggle', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { bcp47, disabled } = (req.body ?? {}) as { bcp47?: string; disabled?: boolean };
  if (!bcp47) {
    res.status(400).json({ error: 'bcp47 language tag is required' });
    return;
  }
  const current = new Set(memoryStore.disabledLanguageTags);
  if (disabled) {
    current.add(bcp47);
  } else {
    current.delete(bcp47);
  }
  memoryStore.disabledLanguageTags = Array.from(current);
  appendAuditLog({
    actorEmail: req.authUser!.email,
    actorRole: req.authUser!.role,
    organizationId: req.authOrgId!,
    action: disabled ? 'LANGUAGE_DISABLED' : 'LANGUAGE_ENABLED',
    target: bcp47,
    status: 'success',
  });
  saveDatabase(memoryStore);
  res.json({ disabledLanguageTags: memoryStore.disabledLanguageTags });
});

// Replaceable AI Agent Gateway (Zod-validated + RBAC + Dataset ACL enforced)
apiRouter.get('/agents/gateway-health', async (_req, res) => {
  const gateway = await probeExternalAiHealth();
  res.json(gateway);
});

function resolveAuthorizedDatasetPayload(
  req: AuthenticatedRequest,
  res: Response,
  datasetId?: string,
): { allowed: boolean; datasetProfile?: Record<string, unknown> } {
  if (!datasetId) return { allowed: true };

  const entry = memoryStore.datasets.find(
    (r) => r.organizationId === req.authOrgId && r.item.id === datasetId,
  );
  if (!entry) {
    res.status(404).json({ error: 'Referenced dataset not found in your organization.' });
    return { allowed: false };
  }
  if (!canRoleReadDataset(req.authUser!.role, entry.item.accessLevel)) {
    appendAuditLog({
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      organizationId: req.authOrgId!,
      action: 'AGENT_DATASET_ACCESS_DENIED',
      target: datasetId,
      status: 'denied',
    });
    saveDatabase(memoryStore);
    res.status(403).json({
      error: `Access denied: you do not have permission to run agents on "${entry.item.accessLevel}" datasets.`,
    });
    return { allowed: false };
  }

  const rows =
    entry.item.records && entry.item.records.length > 0
      ? entry.item.records
      : entry.item.previewRows;

  return {
    allowed: true,
    datasetProfile: {
      datasetId: entry.item.id,
      datasetName: entry.item.name,
      rowCount: entry.item.rowCount,
      columns: entry.item.columns.map((c) => ({
        name: c.name,
        detectedType: c.detectedType,
        missingCount: c.missingCount,
        uniqueCount: c.uniqueCount,
      })),
      records: rows.slice(0, 1000),
    },
  };
}

apiRouter.post('/agents/execute', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers do not have permission to execute AI agents.' });
    return;
  }

  const parsed = GatewayExecutionRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: `Invalid agent execution payload: ${parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ')}`,
    });
    return;
  }

  const disabledIds = getDisabledAgentsForOrg(req.authOrgId!);
  if (disabledIds.includes(parsed.data.agentId)) {
    appendAuditLog({
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      organizationId: req.authOrgId!,
      action: 'AGENT_EXECUTION_DENIED',
      target: parsed.data.agentId,
      status: 'denied',
    });
    saveDatabase(memoryStore);
    res.status(403).json({
      error: `Agent "${parsed.data.agentId}" is disabled by your organization administrator.`,
    });
    return;
  }

  const dsResolution = resolveAuthorizedDatasetPayload(req, res, parsed.data.datasetId);
  if (!dsResolution.allowed) return;

  const gatewayPayload = {
    ...parsed.data,
    datasetProfile: parsed.data.datasetProfile ?? (dsResolution.datasetProfile as typeof parsed.data.datasetProfile),
  };

  try {
    const result = await agentGateway.execute(gatewayPayload);
    res.json(result);
  } catch (err) {
    if (err instanceof GatewayNotConfiguredError || err instanceof GatewayUpstreamError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(502).json({
      error: err instanceof Error ? err.message : 'External agent execution failed.',
    });
  }
});

apiRouter.post('/agents/orchestrate', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'Viewer') {
    res.status(403).json({ error: 'Viewers do not have permission to run orchestration.' });
    return;
  }

  const parsed = GatewayOrchestrationRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: `Invalid orchestration payload: ${parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ')}`,
    });
    return;
  }

  const disabledIds = getDisabledAgentsForOrg(req.authOrgId!);
  const explicitBlocked = (parsed.data.agentIds ?? []).find((id) =>
    disabledIds.includes(id),
  );
  if (explicitBlocked) {
    res.status(403).json({
      error: `Orchestration blocked: agent "${explicitBlocked}" is disabled by your organization administrator.`,
    });
    return;
  }

  // Also ensure each requested department still has at least one enabled agent
  for (const deptId of parsed.data.departments) {
    const deptAgents = SPECIALIZED_AGENTS.filter((a) => a.departmentId === deptId);
    const primaryAgent = deptAgents[0];
    if (
      primaryAgent &&
      disabledIds.includes(primaryAgent.id) &&
      deptAgents.every((a) => disabledIds.includes(a.id))
    ) {
      res.status(403).json({
        error: `Orchestration blocked: all agents in department "${deptId}" are disabled.`,
      });
      return;
    }
  }

  const dsResolution = resolveAuthorizedDatasetPayload(req, res, parsed.data.datasetId);
  if (!dsResolution.allowed) return;

  const gatewayPayload = {
    ...parsed.data,
    datasetProfile: parsed.data.datasetProfile ?? (dsResolution.datasetProfile as typeof parsed.data.datasetProfile),
  };

  try {
    const result = await agentGateway.orchestrate(gatewayPayload);
    res.json(result);
  } catch (err) {
    if (err instanceof GatewayNotConfiguredError || err instanceof GatewayUpstreamError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(502).json({
      error: err instanceof Error ? err.message : 'External orchestration failed.',
    });
  }
});
