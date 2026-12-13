import type {
  AgentExecutionRequest,
  AgentExecutionResult,
  DatasetRecord,
  DepartmentId,
  OrchestrationRun,
} from '../../types/domain';

export interface AgentProviderHealth {
  reachable: boolean;
  mode: 'mock' | 'remote';
  detail: string;
}

/**
 * Replaceable AI Agent Integration Contract.
 * Both the built-in MockAgentAdapter and any future teammate-developed
 * remote AI service adapter implement this exact interface.
 */
export interface IAgentProvider {
  readonly id: string;
  readonly mode: 'mock' | 'remote';
  readonly displayName: string;

  executeAgent(request: AgentExecutionRequest): Promise<AgentExecutionResult>;

  runOrchestration(params: {
    objective: string;
    departments: DepartmentId[];
    agentIds?: string[];
    disabledAgentIds?: string[];
    datasetId?: string;
    datasetName?: string;
    dataset?: DatasetRecord;
    simulateError?: boolean;
  }): Promise<OrchestrationRun>;

  healthCheck(): Promise<AgentProviderHealth>;
}
