import { getStoredToken } from '../apiClient';
import type {
  AgentExecutionRequest,
  AgentExecutionResult,
  DatasetRecord,
  DepartmentId,
  OrchestrationRun,
} from '../../types/domain';
import type { AgentProviderHealth, IAgentProvider } from './AgentProviderInterface';

/**
 * Replaceable HTTP Adapter for an independently developed AI Agent Service.
 * Routes authenticated requests through GROWNEXA's backend `/api/agents/*` gateway
 * and forwards full dataset records safely (capped at 1000 rows).
 */
export class RemoteHttpAgentAdapter implements IAgentProvider {
  readonly id = 'grownexa-remote-http-adapter';
  readonly mode = 'remote' as const;
  readonly displayName = 'External AI Agent Gateway (/api/agents)';

  private readonly baseUrl: string;

  constructor(baseUrl = '/api/agents') {
    this.baseUrl = baseUrl;
  }

  private authHeaders(): Record<string, string> {
    const token = getStoredToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  private serializeDatasetProfile(dataset?: DatasetRecord) {
    if (!dataset) return undefined;
    const rows =
      dataset.records && dataset.records.length > 0
        ? dataset.records
        : dataset.previewRows;
    return {
      datasetId: dataset.id,
      datasetName: dataset.name,
      rowCount: dataset.rowCount,
      columns: dataset.columns.map((c) => ({
        name: c.name,
        detectedType: c.detectedType,
        missingCount: c.missingCount,
        uniqueCount: c.uniqueCount,
      })),
      records: rows.slice(0, 1000),
    };
  }

  async healthCheck(): Promise<AgentProviderHealth> {
    try {
      const res = await fetch(`${this.baseUrl}/gateway-health`);
      if (!res.ok) {
        return {
          reachable: false,
          mode: 'remote',
          detail: `Backend gateway returned HTTP ${res.status}`,
        };
      }
      const data = (await res.json()) as {
        remoteConfigured?: boolean;
        apiKeyConfigured?: boolean;
        message?: string;
      };
      return {
        reachable: Boolean(data.remoteConfigured),
        mode: 'remote',
        detail: `${
          data.message ??
          'Remote AI agent service is not configured yet (set AGENT_SERVICE_URL on the backend).'
        } (API Key: ${data.apiKeyConfigured ? 'Configured' : 'Unset'})`,
      };
    } catch {
      return {
        reachable: false,
        mode: 'remote',
        detail: 'Unable to reach GROWNEXA backend gateway at /api/agents.',
      };
    }
  }

  async executeAgent(request: AgentExecutionRequest): Promise<AgentExecutionResult> {
    const res = await fetch(`${this.baseUrl}/execute`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify({
        agentId: request.agent.id,
        departmentId: request.agent.departmentId,
        inputs: request.inputs,
        datasetId: request.datasetId,
        datasetName: request.datasetName,
        datasetProfile: this.serializeDatasetProfile(request.dataset),
      }),
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (payload as { error?: string }).error ??
          `Remote agent execution failed (HTTP ${res.status}).`,
      );
    }

    return payload as AgentExecutionResult;
  }

  async runOrchestration(params: {
    objective: string;
    departments: DepartmentId[];
    agentIds?: string[];
    datasetId?: string;
    datasetName?: string;
    dataset?: DatasetRecord;
  }): Promise<OrchestrationRun> {
    const res = await fetch(`${this.baseUrl}/orchestrate`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify({
        objective: params.objective,
        departments: params.departments,
        agentIds: params.agentIds,
        datasetId: params.datasetId,
        datasetName: params.datasetName,
        datasetProfile: this.serializeDatasetProfile(params.dataset),
      }),
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (payload as { error?: string }).error ??
          `Remote orchestration failed (HTTP ${res.status}).`,
      );
    }

    return payload as OrchestrationRun;
  }
}
