import type {
  AgentExecutionResult,
  ApprovalItem,
  AuditLogEntry,
  BrandKit,
  DatasetRecord,
  DepartmentId,
  OrchestrationRun,
  OrganizationProfile,
  UserProfile,
  WebStudioProject,
  WorkflowDefinition,
} from '../types/domain';

export interface GatewayHealthPayload {
  remoteConfigured: boolean;
  upstreamReachable: boolean;
  apiKeyConfigured: boolean;
  mlRuntime: string | null;
  registeredSpecs: number;
  activeMode: string;
  openaiConfigured: boolean;
  geminiConfigured: boolean;
  message: string;
}

export interface BackendHealth {
  ok: boolean;
  service: string;
  mode: string;
  agentGatewayConfigured: boolean;
  agentGatewayReachable?: boolean;
  aiEngineMode?: string;
}

export interface WorkspaceSnapshot {
  user?: UserProfile;
  organization: OrganizationProfile;
  datasets: DatasetRecord[];
  workflows: WorkflowDefinition[];
  approvals: ApprovalItem[];
  executions: AgentExecutionResult[];
  orchestrations: OrchestrationRun[];
  websites: WebStudioProject[];
  brands: BrandKit[];
  disabledAgentIds?: string[];
}

export interface AdminOverviewPayload {
  organizations: OrganizationProfile[];
  users: UserProfile[];
  auditLogs: AuditLogEntry[];
  disabledAgentIds: string[];
  disabledLanguageTags: string[];
  agentGatewayConfigured: boolean;
  agentGatewayReachable?: boolean;
  gatewayHealth?: GatewayHealthPayload;
}

const TOKEN_STORAGE_KEY = 'grownexa_session_token_v1';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  return body as T;
}

export const apiService = {
  checkHealth: () => requestJson<BackendHealth>('/api/health'),

  getGatewayHealth: () => requestJson<GatewayHealthPayload>('/api/agents/gateway-health'),

  getWorkspace: () => requestJson<WorkspaceSnapshot>('/api/workspace'),

  resetWorkspace: () =>
    requestJson<WorkspaceSnapshot>('/api/workspace/reset', {
      method: 'POST',
    }),

  demoLogin: () =>
    requestJson<{ token: string; user: UserProfile } & WorkspaceSnapshot>(
      '/api/auth/demo',
      { method: 'POST' },
    ),

  logout: () =>
    requestJson<{ ok: boolean; revoked: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  login: (email: string, password: string) =>
    requestJson<{ token: string; user: UserProfile } & WorkspaceSnapshot>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
    ),

  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    orgName: string;
  }) =>
    requestJson<{ token: string; user: UserProfile } & WorkspaceSnapshot>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  updateProfile: (payload: {
    fullName: string;
    jobTitle: string;
    preferredLanguageTag?: string;
    preferredLanguageName?: string;
  }) =>
    requestJson<UserProfile>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updatePreferences: (payload: { languageTag: string; languageName: string }) =>
    requestJson<{ user: UserProfile; organization?: OrganizationProfile }>('/api/auth/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  saveOrganization: (org: OrganizationProfile) =>
    requestJson<OrganizationProfile>('/api/organization', {
      method: 'PUT',
      body: JSON.stringify(org),
    }),

  createApproval: (item: ApprovalItem) =>
    requestJson<ApprovalItem>('/api/approvals', {
      method: 'POST',
      body: JSON.stringify(item),
    }),

  decideApproval: (
    id: string,
    status: 'approved' | 'rejected',
    decisionNote?: string,
  ) =>
    requestJson<ApprovalItem>(`/api/approvals/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ status, decisionNote }),
    }),

  toggleWorkflow: (id: string, isActive: boolean) =>
    requestJson<WorkflowDefinition>(`/api/workflows/${id}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ isActive }),
    }),

  runWorkflow: (id: string) =>
    requestJson<WorkflowDefinition>(`/api/workflows/${id}/run`, {
      method: 'POST',
    }),

  createWorkflow: (workflow: WorkflowDefinition) =>
    requestJson<WorkflowDefinition>('/api/workflows', {
      method: 'POST',
      body: JSON.stringify(workflow),
    }),

  parseDocumentDataset: (fileName: string, contentBase64: string) =>
    requestJson<{
      fileName: string;
      fileType: string;
      headers: string[];
      rows: Array<Record<string, string | number>>;
      rowCount: number;
    }>('/api/datasets/parse-document', {
      method: 'POST',
      body: JSON.stringify({ fileName, contentBase64 }),
    }),

  registerDataset: (dataset: DatasetRecord) =>
    requestJson<DatasetRecord>('/api/datasets', {
      method: 'POST',
      body: JSON.stringify(dataset),
    }),

  updateDatasetMapping: (id: string, mappedDepartments: DepartmentId[]) =>
    requestJson<DatasetRecord>(`/api/datasets/${id}/mapping`, {
      method: 'PATCH',
      body: JSON.stringify({ mappedDepartments }),
    }),

  deleteDataset: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/datasets/${id}`, {
      method: 'DELETE',
    }),

  recordExecution: (execution: AgentExecutionResult) =>
    requestJson<AgentExecutionResult>('/api/executions', {
      method: 'POST',
      body: JSON.stringify(execution),
    }),

  recordOrchestration: (run: OrchestrationRun) =>
    requestJson<OrchestrationRun>('/api/orchestrations', {
      method: 'POST',
      body: JSON.stringify(run),
    }),

  saveWebsite: (site: WebStudioProject) =>
    requestJson<WebStudioProject>('/api/websites', {
      method: 'POST',
      body: JSON.stringify(site),
    }),

  publishWebsite: (id: string) =>
    requestJson<WebStudioProject>(`/api/websites/${id}/publish`, {
      method: 'POST',
    }),

  saveBrand: (brand: BrandKit) =>
    requestJson<BrandKit>('/api/brands', {
      method: 'POST',
      body: JSON.stringify(brand),
    }),

  getAdminOverview: () => requestJson<AdminOverviewPayload>('/api/admin/overview'),

  provisionAdminUser: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: 'Admin' | 'Analyst' | 'Viewer';
  }) =>
    requestJson<UserProfile>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleAdminAgent: (agentId: string, disabled: boolean) =>
    requestJson<{ disabledAgentIds: string[] }>('/api/admin/agents/toggle', {
      method: 'POST',
      body: JSON.stringify({ agentId, disabled }),
    }),

  toggleAdminLanguage: (bcp47: string, disabled: boolean) =>
    requestJson<{ disabledLanguageTags: string[] }>('/api/admin/languages/toggle', {
      method: 'POST',
      body: JSON.stringify({ bcp47, disabled }),
    }),
};
