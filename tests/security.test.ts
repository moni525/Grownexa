import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app';
import { GatewayUpstreamError } from '../server/adapters/agentGateway';
import { clearLoginRateLimits } from '../server/routes/api';
import { hashPassword, memoryStore, saveDatabase } from '../server/store/memoryStore';
import { MockAgentAdapter } from '../src/services/agentIntegration/MockAgentAdapter';
import { AGENT_MAP } from '../src/data/agents';
import { saveSettingsWithSync } from '../src/utils/settingsUpdater';

let server: http.Server;
let baseUrl: string;
let dbSnapshot: string;

before(async () => {
  dbSnapshot = JSON.stringify(memoryStore);
  const app = createApp();
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve())),
  );
  // Restore clean store snapshot so tests leave no stray tenants or tokens
  const restored = JSON.parse(dbSnapshot);
  Object.assign(memoryStore, restored);
  saveDatabase(memoryStore);
  clearLoginRateLimits();
  delete process.env.SESSION_TTL_MINUTES;
  delete process.env.LOGIN_RATE_LIMIT_MAX;
  delete process.env.AGENT_SERVICE_URL;
  delete process.env.AGENT_SERVICE_API_KEY;
});

async function api(path: string, init?: RequestInit) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, body };
}

test('Disabled agent enforcement blocks execution, orchestration, and non-admin toggles', async () => {
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Owner AgentTest',
      email: `owner.agent.${Date.now()}@test.io`,
      password: 'Password123!',
      orgName: 'Agent Guard Org',
    }),
  });
  assert.equal(reg.status, 201);
  const ownerToken = reg.body.token as string;

  // Provision an Analyst in same org
  const analystRes = await api('/api/admin/users', {
    method: 'POST',
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: JSON.stringify({
      fullName: 'Analyst User',
      email: `analyst.${Date.now()}@test.io`,
      password: 'Password123!',
      role: 'Analyst',
    }),
  });
  assert.equal(analystRes.status, 201);

  const analystLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: analystRes.body.email,
      password: 'Password123!',
    }),
  });
  const analystToken = analystLogin.body.token as string;

  // Non-admin cannot toggle agents
  const nonAdminToggle = await api('/api/admin/agents/toggle', {
    method: 'POST',
    headers: { Authorization: `Bearer ${analystToken}` },
    body: JSON.stringify({ agentId: 'fin-advisory', disabled: true }),
  });
  assert.equal(nonAdminToggle.status, 403);

  // Admin disables fin-advisory
  const adminToggle = await api('/api/admin/agents/toggle', {
    method: 'POST',
    headers: { Authorization: `Bearer ${ownerToken}` },
    body: JSON.stringify({ agentId: 'fin-advisory', disabled: true }),
  });
  assert.equal(adminToggle.status, 200);
  assert.ok(adminToggle.body.disabledAgentIds.includes('fin-advisory'));

  // Gateway execute returns 403 for disabled agent
  const execBlocked = await api('/api/agents/execute', {
    method: 'POST',
    headers: { Authorization: `Bearer ${analystToken}` },
    body: JSON.stringify({
      agentId: 'fin-advisory',
      departmentId: 'finance',
      inputs: {},
    }),
  });
  assert.equal(execBlocked.status, 403);

  // Gateway orchestrate returns 403 when explicit disabled agentId passed
  const orchBlocked = await api('/api/agents/orchestrate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${analystToken}` },
    body: JSON.stringify({
      objective: 'Increase profit',
      departments: ['finance', 'sales'],
      agentIds: ['fin-advisory', 'sales-lead-scoring'],
    }),
  });
  assert.equal(orchBlocked.status, 403);

  // MockAgentAdapter enforces disabledAgentIds locally too
  const mock = new MockAgentAdapter();
  await assert.rejects(
    () =>
      mock.executeAgent({
        agent: AGENT_MAP['fin-advisory'],
        inputs: {},
        disabledAgentIds: ['fin-advisory'],
      }),
    /disabled/i,
  );
});

test('Dataset accessLevel RBAC & cross-tenant isolation enforced on backend', async () => {
  const orgAReg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Owner OrgA',
      email: `owner.a.${Date.now()}@test.io`,
      password: 'Password123!',
      orgName: 'Org Alpha',
    }),
  });
  const ownerAToken = orgAReg.body.token as string;

  // Create Admin, Analyst, and Viewer in Org A
  const mkUser = async (role: 'Admin' | 'Analyst' | 'Viewer') => {
    const email = `${role.toLowerCase()}.${Date.now()}.${Math.random()}@test.io`;
    await api('/api/admin/users', {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerAToken}` },
      body: JSON.stringify({
        fullName: `${role} Alpha`,
        email,
        password: 'Password123!',
        role,
      }),
    });
    const login = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'Password123!' }),
    });
    return login.body.token as string;
  };

  const adminToken = await mkUser('Admin');
  const analystToken = await mkUser('Analyst');
  const viewerToken = await mkUser('Viewer');

  // Owner uploads Admin Only and Restricted datasets
  const adminOnlyDs = await api('/api/datasets', {
    method: 'POST',
    headers: { Authorization: `Bearer ${ownerAToken}` },
    body: JSON.stringify({
      id: 'ds-admin-only-1',
      name: 'Payroll Secret',
      fileName: 'payroll.csv',
      fileType: 'CSV',
      sizeBytes: 100,
      uploadedAt: new Date().toISOString(),
      rowCount: 2,
      columnCount: 2,
      duplicateRows: 0,
      qualityScore: 100,
      status: 'Ready',
      isDemo: false,
      accessLevel: 'Admin Only',
      mappedDepartments: ['hr'],
      recommendedAgents: ['hr-benefits'],
      columns: [{ name: 'salary', detectedType: 'currency', missingCount: 0, uniqueCount: 2, sampleValues: ['90000'] }],
      previewRows: [{ salary: 90000 }, { salary: 95000 }],
      records: [{ salary: 90000 }, { salary: 95000 }],
    }),
  });
  assert.equal(adminOnlyDs.status, 201);

  const restrictedDs = await api('/api/datasets', {
    method: 'POST',
    headers: { Authorization: `Bearer ${ownerAToken}` },
    body: JSON.stringify({
      id: 'ds-restricted-1',
      name: 'M&A Board Confidential',
      fileName: 'board.csv',
      fileType: 'CSV',
      sizeBytes: 100,
      uploadedAt: new Date().toISOString(),
      rowCount: 1,
      columnCount: 1,
      duplicateRows: 0,
      qualityScore: 100,
      status: 'Ready',
      isDemo: false,
      accessLevel: 'Restricted',
      mappedDepartments: ['finance'],
      recommendedAgents: ['fin-advisory'],
      columns: [],
      previewRows: [{ val: 1 }],
    }),
  });
  assert.equal(restrictedDs.status, 201);

  // Admin can read Admin Only (200) but gets 403 on Restricted
  assert.equal(
    (await api('/api/datasets/ds-admin-only-1', { headers: { Authorization: `Bearer ${adminToken}` } })).status,
    200,
  );
  assert.equal(
    (await api('/api/datasets/ds-restricted-1', { headers: { Authorization: `Bearer ${adminToken}` } })).status,
    403,
  );

  // Analyst gets 403 on Admin Only dataset read and agent execution using it
  assert.equal(
    (await api('/api/datasets/ds-admin-only-1', { headers: { Authorization: `Bearer ${analystToken}` } })).status,
    403,
  );
  const analystExecRestricted = await api('/api/agents/execute', {
    method: 'POST',
    headers: { Authorization: `Bearer ${analystToken}` },
    body: JSON.stringify({
      agentId: 'hr-benefits',
      departmentId: 'hr',
      inputs: {},
      datasetId: 'ds-admin-only-1',
    }),
  });
  assert.equal(analystExecRestricted.status, 403);

  // Viewer cannot mutate datasets or execute agents
  assert.equal(
    (await api('/api/datasets/ds-demo-transactions', { method: 'DELETE', headers: { Authorization: `Bearer ${viewerToken}` } })).status,
    403,
  );
  assert.equal(
    (await api('/api/agents/execute', {
      method: 'POST',
      headers: { Authorization: `Bearer ${viewerToken}` },
      body: JSON.stringify({ agentId: 'fin-advisory', departmentId: 'finance', inputs: {} }),
    })).status,
    403,
  );

  // Tenant B cannot see or access Org A's dataset
  const orgBReg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Owner OrgB',
      email: `owner.b.${Date.now()}@test.io`,
      password: 'Password123!',
      orgName: 'Org Beta',
    }),
  });
  const orgBToken = orgBReg.body.token as string;
  assert.equal(
    (await api('/api/datasets/ds-admin-only-1', { headers: { Authorization: `Bearer ${orgBToken}` } })).status,
    404,
  );
});

test('Session expiration, logout revocation, and login rate limiting', async () => {
  process.env.SESSION_TTL_MINUTES = '0.001'; // ~60ms
  process.env.LOGIN_RATE_LIMIT_MAX = '3';
  clearLoginRateLimits();

  const email = `ttl.user.${Date.now()}@test.io`;
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'TTL User',
      email,
      password: 'Password123!',
      orgName: 'TTL Org',
    }),
  });
  const shortToken = reg.body.token as string;

  await new Promise((r) => setTimeout(r, 90));
  const expiredRes = await api('/api/workspace', {
    headers: { Authorization: `Bearer ${shortToken}` },
  });
  assert.equal(expiredRes.status, 401);
  assert.match(String(expiredRes.body.error), /expired/i);

  // Restore normal TTL and test logout invalidation
  process.env.SESSION_TTL_MINUTES = '60';
  const loginRes = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: 'Password123!' }),
  });
  assert.equal(loginRes.status, 200);
  const validToken = loginRes.body.token as string;

  const logoutRes = await api('/api/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${validToken}` },
  });
  assert.equal(logoutRes.status, 200);

  const afterLogout = await api('/api/workspace', {
    headers: { Authorization: `Bearer ${validToken}` },
  });
  assert.equal(afterLogout.status, 401);

  // Login rate limiting: 3 failed attempts -> 4th returns 429
  for (let i = 0; i < 3; i += 1) {
    const fail = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'WrongPassword!' }),
    });
    assert.equal(fail.status, 401);
  }
  const locked = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: 'WrongPassword!' }),
  });
  assert.equal(locked.status, 429);
  assert.ok(locked.headers.get('retry-after'));
});

test('Agent gateway validates Zod schema, forwards API key, and transfers full dataset records', async () => {
  // Start mock external teammate AI service
  let receivedHeaders: http.IncomingHttpHeaders = {};
  let receivedBody: Record<string, unknown> = {};

  const upstream = http.createServer(async (req, res) => {
    receivedHeaders = req.headers;
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    receivedBody = JSON.parse(Buffer.concat(chunks).toString('utf-8')) as Record<string, unknown>;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        summary: 'External AI analyzed full dataset rows.',
        status: 'completed',
        recommendations: ['Expand top channel'],
      }),
    );
  });
  await new Promise<void>((resolve) => upstream.listen(0, resolve));
  const upstreamPort = (upstream.address() as AddressInfo).port;

  process.env.AGENT_SERVICE_URL = `http://127.0.0.1:${upstreamPort}`;
  process.env.AGENT_SERVICE_API_KEY = 'teammate-secret-key-999';

  try {
    const demo = await api('/api/auth/demo', { method: 'POST' });
    const token = demo.body.token as string;

    // Unauthenticated rejected
    assert.equal(
      (await api('/api/agents/execute', { method: 'POST', body: JSON.stringify({}) })).status,
      401,
    );

    // Invalid Zod payload rejected with 400
    assert.equal(
      (
        await api('/api/agents/execute', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify({ agentId: '', departmentId: '' }),
        })
      ).status,
      400,
    );

    // Upload a dataset with 20 rows (more than 12 previewRows) and run gateway
    const twentyRows = Array.from({ length: 20 }, (_, i) => ({
      sku: `SKU-${i + 1}`,
      revenue: 100 + i,
    }));
    await api('/api/datasets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        id: 'ds-full-rows-test',
        name: 'Twenty Row Dataset',
        fileName: 'twenty.csv',
        fileType: 'CSV',
        sizeBytes: 500,
        uploadedAt: new Date().toISOString(),
        rowCount: 20,
        columnCount: 2,
        duplicateRows: 0,
        qualityScore: 100,
        status: 'Ready',
        isDemo: false,
        mappedDepartments: ['finance'],
        recommendedAgents: ['fin-advisory'],
        columns: [
          { name: 'sku', detectedType: 'string', missingCount: 0, uniqueCount: 20, sampleValues: ['SKU-1'] },
          { name: 'revenue', detectedType: 'currency', missingCount: 0, uniqueCount: 20, sampleValues: ['100'] },
        ],
        previewRows: twentyRows.slice(0, 12),
        records: twentyRows,
      }),
    });

    const execRes = await api('/api/agents/execute', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        agentId: 'fin-advisory',
        departmentId: 'finance',
        inputs: { monthlyRevenue: 50000 },
        datasetId: 'ds-full-rows-test',
        datasetName: 'Twenty Row Dataset',
      }),
    });

    assert.equal(execRes.status, 200);
    assert.equal(execRes.body.summary, 'External AI analyzed full dataset rows.');
    assert.equal(receivedHeaders['x-api-key'], 'teammate-secret-key-999');
    assert.equal(receivedHeaders.authorization, 'Bearer teammate-secret-key-999');
    const transferred = receivedBody.datasetProfile as { records?: unknown[] };
    assert.equal(transferred.records?.length, 20);
  } finally {
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
    delete process.env.AGENT_SERVICE_URL;
    delete process.env.AGENT_SERVICE_API_KEY;
  }
});

test('Settings save helper synchronizes languageTag + languageName and propagates errors', async () => {
  let savedOrgTag = '';
  let savedOrgLangName = '';

  const okResult = await saveSettingsWithSync(
    {
      fullName: 'Priya Sharma',
      jobTitle: 'COO',
      orgName: 'Grownexa Demo',
      currency: 'INR',
      languageTag: 'hi-IN',
      plan: 'Growth',
    },
    {
      updateUserProfile: async () => {},
      updateOrganization: async (patch) => {
        savedOrgTag = patch.languageTag ?? '';
        savedOrgLangName = patch.languageName ?? '';
      },
    },
  );

  assert.equal(okResult.languageTag, 'hi-IN');
  assert.equal(okResult.languageName, 'Hindi');
  assert.equal(savedOrgTag, 'hi-IN');
  assert.equal(savedOrgLangName, 'Hindi');

  // Propagates backend error instead of succeeding silently
  await assert.rejects(
    () =>
      saveSettingsWithSync(
        {
          fullName: 'Priya Sharma',
          jobTitle: 'COO',
          orgName: 'Grownexa Demo',
          currency: 'INR',
          languageTag: 'ar-AE',
          plan: 'Growth',
        },
        {
          updateUserProfile: async () => {
            throw new Error('HTTP 500: Profile database write failed');
          },
          updateOrganization: async () => {},
        },
      ),
    /Profile database write failed/,
  );
});

test('WebStudio local publish serves HTML at /sites/:slug, and Admin language toggle + parse-document work', async () => {
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Web Owner',
      email: `webowner.${Date.now()}@test.io`,
      password: 'Password123!',
      orgName: 'Ayur Spa Co',
    }),
  });
  assert.equal(reg.status, 201);
  const token = reg.body.token as string;

  const saveSite = await api('/api/websites', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      id: 'site-pub-1',
      name: 'Ayur Spa',
      category: 'Beauty & Wellness',
      prompt: 'Luxury Ayurvedic spa',
      primaryColor: '#7C3AED',
      accentColor: '#F59E0B',
      fontFamily: 'Plus Jakarta Sans',
      pages: ['Homepage', 'Booking'],
      sections: [
        {
          id: 's1',
          type: 'hero',
          title: 'Ayur Spa Flagship',
          subtitle: 'Botanical treatments',
          items: [],
        },
      ],
      status: 'Local Preview Ready',
      updatedAt: new Date().toISOString(),
      version: 1,
    }),
  });
  assert.equal(saveSite.status, 201);

  const pub = await api('/api/websites/site-pub-1/publish', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(pub.status, 200);
  assert.equal(pub.body.status, 'Live Hosted');
  assert.ok(typeof pub.body.publishedUrl === 'string' && pub.body.publishedUrl.startsWith('/sites/'));

  const htmlRes = await fetch(`${baseUrl}${pub.body.publishedUrl}`);
  assert.equal(htmlRes.status, 200);
  const html = await htmlRes.text();
  assert.ok(html.includes('Ayur Spa Flagship'));

  const langToggle = await api('/api/admin/languages/toggle', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ bcp47: 'de-DE', disabled: true }),
  });
  assert.equal(langToggle.status, 200);
  assert.ok(langToggle.body.disabledLanguageTags.includes('de-DE'));

  const docRes = await api('/api/datasets/parse-document', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      fileName: 'notes.pdf',
      contentBase64: Buffer.from('Quarterly revenue target is 250000 USD for Q4.', 'utf8').toString('base64'),
    }),
  });
  assert.equal(docRes.status, 200);
  assert.ok(docRes.body.rowCount >= 1);
});

test('GatewayUpstreamError preserves statusCode and non-admins can save personal language without 403', async () => {
  const errDefault = new GatewayUpstreamError('Upstream timeout');
  assert.equal(errDefault.statusCode, 502);
  const errCustom = new GatewayUpstreamError('Bad schema', 422);
  assert.equal(errCustom.statusCode, 422);

  const orgOwner = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Pref Owner',
      email: `pref.owner.${Date.now()}@test.io`,
      password: 'Password123!',
      orgName: 'Pref Co',
    }),
  });
  const ownerToken = orgOwner.body.token as string;
  const orgId = (orgOwner.body.organization as { id: string }).id;

  const analystEmail = `pref.analyst.${Date.now()}@test.io`;
  memoryStore.users.push({
    id: `usr-analyst-${Date.now()}`,
    fullName: 'Pref Analyst',
    email: analystEmail,
    role: 'Analyst',
    jobTitle: 'Data Analyst',
    avatarInitials: 'PA',
    passwordHash: hashPassword('Password123!'),
    organizationId: orgId,
  });
  const analystLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: analystEmail, password: 'Password123!' }),
  });
  const analystToken = analystLogin.body.token as string;

  // Non-admin saves personal language preference via /api/auth/preferences -> 200
  const prefRes = await api('/api/auth/preferences', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${analystToken}` },
    body: JSON.stringify({ languageTag: 'fr-FR', languageName: 'French' }),
  });
  assert.equal(prefRes.status, 200);

  // Analyst refresh via /api/workspace keeps their preference, while org remains en-US
  const wsRes = await api('/api/workspace', {
    headers: { Authorization: `Bearer ${analystToken}` },
  });
  assert.equal(wsRes.status, 200);
  assert.equal((wsRes.body.user as { preferredLanguageTag: string }).preferredLanguageTag, 'fr-FR');
  assert.equal((wsRes.body.organization as { languageTag: string }).languageTag, 'en-US');

  // Analyst still blocked (403) from org-wide mutation & approval decisions
  assert.equal(
    (await api('/api/organization', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${analystToken}` },
      body: JSON.stringify({ name: 'Hacked' }),
    })).status,
    403,
  );
  assert.equal(
    (await api('/api/approvals/apr-demo-1/decision', {
      method: 'POST',
      headers: { Authorization: `Bearer ${analystToken}` },
      body: JSON.stringify({ status: 'approved' }),
    })).status,
    403,
  );
  assert.ok(ownerToken);
});
