import { createContext, useContext } from 'react';
import type { AgentProviderMode } from '../services/agentIntegration/agentRegistry';
import type { GatewayHealthPayload } from '../services/apiClient';
import type {
  AgentExecutionResult,
  ApprovalItem,
  BrandKit,
  DatasetRecord,
  DepartmentId,
  NotificationItem,
  OrchestrationRun,
  OrganizationProfile,
  UserProfile,
  WebStudioProject,
  WorkflowDefinition,
} from '../types/domain';

export interface GrownexaContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  organization: OrganizationProfile;
  agentMode: AgentProviderMode;
  backendOnline: boolean;
  gatewayHealth: GatewayHealthPayload | null;
  refreshGatewayHealth: () => Promise<void>;
  syncError: string | null;
  clearSyncError: () => void;
  datasets: DatasetRecord[];
  workflows: WorkflowDefinition[];
  approvals: ApprovalItem[];
  notifications: NotificationItem[];
  executionHistory: AgentExecutionResult[];
  orchestrationHistory: OrchestrationRun[];
  websites: WebStudioProject[];
  brands: BrandKit[];
  disabledAgentIds: string[];
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    orgName: string;
  }) => Promise<void>;
  enterDemoWorkspace: () => Promise<void>;
  logout: () => Promise<void>;
  setDisabledAgentIds: (ids: string[]) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
  updateOrganization: (patch: Partial<OrganizationProfile>) => Promise<void>;
  updateLanguagePreference: (languageTag: string, languageName: string) => Promise<void>;
  setAgentMode: (mode: AgentProviderMode) => void;
  addDataset: (dataset: DatasetRecord) => Promise<void>;
  updateDataset: (dataset: DatasetRecord) => Promise<void>;
  deleteDataset: (id: string) => Promise<void>;
  updateDatasetDepartments: (id: string, departments: DepartmentId[]) => Promise<void>;
  toggleWorkflow: (id: string) => Promise<void>;
  runWorkflow: (id: string) => Promise<WorkflowDefinition>;
  createWorkflow: (wf: WorkflowDefinition) => Promise<void>;
  createApproval: (item: ApprovalItem) => Promise<void>;
  decideApproval: (
    id: string,
    status: 'approved' | 'rejected',
    note?: string,
  ) => Promise<void>;
  recordExecution: (result: AgentExecutionResult) => Promise<void>;
  recordOrchestration: (run: OrchestrationRun) => Promise<void>;
  saveWebsiteProject: (site: WebStudioProject) => Promise<void>;
  publishWebsiteProject: (site: WebStudioProject) => Promise<WebStudioProject>;
  saveBrandKit: (brand: BrandKit) => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoState: () => Promise<void>;
}

export const GrownexaContext = createContext<GrownexaContextValue | null>(null);

export function useGrownexa(): GrownexaContextValue {
  const ctx = useContext(GrownexaContext);
  if (!ctx) {
    throw new Error('useGrownexa must be used inside GrownexaProvider');
  }
  return ctx;
}
