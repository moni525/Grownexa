import { z } from 'zod';
import { ENV } from '../config/env';

/**
 * Zod Request & Response Schemas for the Teammate AI Agent Service Contract.
 * Preserves flexibility via `.passthrough()` so an independently developed
 * AI microservice can include additional provider metadata without breaking validation.
 */
export const DatasetProfileTransferSchema = z.object({
  datasetId: z.string().optional(),
  datasetName: z.string().optional(),
  rowCount: z.number().int().nonnegative(),
  columns: z
    .array(
      z.object({
        name: z.string(),
        detectedType: z.string(),
        missingCount: z.number().int().nonnegative().optional(),
        uniqueCount: z.number().int().nonnegative().optional(),
      }),
    )
    .optional(),
  records: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))).max(1000).optional(),
});

export const GatewayExecutionRequestSchema = z.object({
  agentId: z.string().min(1, 'agentId is required'),
  departmentId: z.string().min(1, 'departmentId is required'),
  inputs: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  datasetId: z.string().optional(),
  datasetName: z.string().optional(),
  datasetProfile: DatasetProfileTransferSchema.optional(),
});

export const GatewayOrchestrationRequestSchema = z.object({
  objective: z.string().min(4, 'objective must be at least 4 characters'),
  departments: z.array(z.string().min(1)).min(1, 'Select at least 1 department'),
  agentIds: z.array(z.string().min(1)).optional(),
  datasetId: z.string().optional(),
  datasetName: z.string().optional(),
  datasetProfile: DatasetProfileTransferSchema.optional(),
});

export const ExternalExecutionResponseSchema = z
  .object({
    executionId: z.string().optional(),
    agentId: z.string().optional(),
    departmentId: z.string().optional(),
    status: z.enum(['completed', 'pending_approval', 'failed']).optional(),
    summary: z.string().min(1, 'External agent response must include a summary'),
    confidenceScore: z.number().min(0).max(1).optional(),
    metrics: z
      .array(
        z.object({
          label: z.string(),
          value: z.string(),
          delta: z.string().optional(),
          tone: z.enum(['positive', 'negative', 'neutral', 'warning']).optional(),
        }),
      )
      .optional(),
    structuredFindings: z
      .array(
        z.object({
          category: z.string(),
          finding: z.string(),
          impact: z.enum(['High', 'Medium', 'Low']),
        }),
      )
      .optional(),
    recommendations: z.array(z.string()).optional(),
    risksAndChecks: z.array(z.string()).optional(),
    requiresApproval: z.boolean().optional(),
    approvalReason: z.string().optional(),
    disclaimer: z.string().optional(),
  })
  .passthrough();

export const ExternalOrchestrationResponseSchema = z
  .object({
    id: z.string().optional(),
    objective: z.string().optional(),
    status: z.enum(['running', 'awaiting_approval', 'completed', 'failed']).optional(),
    consolidatedSummary: z.string().min(1, 'External orchestration must include consolidatedSummary'),
    steps: z
      .array(
        z.object({
          id: z.string(),
          departmentId: z.string(),
          agentId: z.string(),
          agentName: z.string(),
          taskDescription: z.string().optional(),
          dependsOn: z.array(z.string()).optional(),
          status: z.enum(['queued', 'running', 'awaiting_approval', 'completed', 'failed']),
          outputSummary: z.string().optional(),
        }),
      )
      .optional(),
    strategicPlan: z.array(z.string()).optional(),
    estimatedImpact: z.string().optional(),
  })
  .passthrough();

export type GatewayExecutionPayload = z.infer<typeof GatewayExecutionRequestSchema>;
export type GatewayOrchestrationPayload = z.infer<typeof GatewayOrchestrationRequestSchema>;

function buildUpstreamHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (ENV.AGENT_SERVICE_API_KEY) {
    headers['X-API-Key'] = ENV.AGENT_SERVICE_API_KEY;
    headers['Authorization'] = `Bearer ${ENV.AGENT_SERVICE_API_KEY}`;
  }
  return headers;
}

async function postToExternalService(path: string, body: unknown): Promise<unknown> {
  const rawUrl = ENV.AGENT_SERVICE_URL.replace(/\/+$/, '');
  const baseUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `http://${rawUrl}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: buildUpstreamHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });

  const text = await res.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new GatewayUpstreamError(
        `External agent service returned invalid JSON (HTTP ${res.status}).`,
        502,
      );
    }
  }

  if (!res.ok) {
    const errMsg =
      typeof parsed === 'object' &&
      parsed !== null &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : `External agent service returned HTTP ${res.status}`;
    throw new GatewayUpstreamError(errMsg, res.status >= 400 && res.status < 600 ? res.status : 502);
  }

  return parsed;
}

export const agentGateway = {
  isConfigured(): boolean {
    return Boolean(ENV.AGENT_SERVICE_URL);
  },

  hasApiKeyConfigured(): boolean {
    return Boolean(ENV.AGENT_SERVICE_API_KEY);
  },

  async execute(payload: GatewayExecutionPayload) {
    if (!ENV.AGENT_SERVICE_URL) {
      throw new GatewayNotConfiguredError(
        'Integration Required: AGENT_SERVICE_URL is not configured on the backend. Switch to MockAgentAdapter in Settings for demo execution.',
      );
    }

    const raw = await postToExternalService('/execute', payload);
    const validated = ExternalExecutionResponseSchema.safeParse(raw);
    if (!validated.success) {
      throw new GatewayUpstreamError(
        `External agent response failed schema validation: ${validated.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ')}`,
        502,
      );
    }

    return {
      executionId: validated.data.executionId ?? `exec-ext-${Date.now().toString(36)}`,
      agentId: validated.data.agentId ?? payload.agentId,
      departmentId: validated.data.departmentId ?? payload.departmentId,
      status: validated.data.status ?? 'completed',
      mode: 'remote' as const,
      groundingMode: payload.datasetProfile ? 'uploaded-dataset' : 'parameters-only',
      providerLabel: 'External AI Agent Gateway',
      executedAt: new Date().toISOString(),
      confidenceScore: validated.data.confidenceScore ?? 0.85,
      metrics: validated.data.metrics ?? [],
      structuredFindings: validated.data.structuredFindings ?? [],
      recommendations: validated.data.recommendations ?? [],
      risksAndChecks: validated.data.risksAndChecks ?? [],
      requiresApproval: validated.data.requiresApproval ?? false,
      approvalReason: validated.data.approvalReason,
      disclaimer: validated.data.disclaimer,
      ...validated.data,
    };
  },

  async orchestrate(payload: GatewayOrchestrationPayload) {
    if (!ENV.AGENT_SERVICE_URL) {
      throw new GatewayNotConfiguredError(
        'Integration Required: AGENT_SERVICE_URL is not configured for remote orchestration. Switch to MockAgentAdapter in Settings.',
      );
    }

    const raw = await postToExternalService('/orchestrate', payload);
    const validated = ExternalOrchestrationResponseSchema.safeParse(raw);
    if (!validated.success) {
      throw new GatewayUpstreamError(
        `External orchestration response failed schema validation: ${validated.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ')}`,
        502,
      );
    }

    return {
      id: validated.data.id ?? `orch-ext-${Date.now().toString(36)}`,
      objective: validated.data.objective ?? payload.objective,
      createdAt: new Date().toISOString(),
      mode: 'remote' as const,
      groundingMode: payload.datasetProfile ? 'uploaded-dataset' : 'parameters-only',
      datasetName: payload.datasetName,
      status: validated.data.status ?? 'completed',
      steps: validated.data.steps ?? [],
      strategicPlan: validated.data.strategicPlan ?? [],
      ...validated.data,
    };
  },
};

export class GatewayNotConfiguredError extends Error {
  readonly statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'GatewayNotConfiguredError';
  }
}

export class GatewayUpstreamError extends Error {
  readonly statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'GatewayUpstreamError';
    this.statusCode = statusCode;
  }
}
