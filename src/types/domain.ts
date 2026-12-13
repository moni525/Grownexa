export type ImplementationStatus =
  | 'Live'
  | 'Demo'
  | 'In Development'
  | 'Integration Required';

export type DepartmentId =
  | 'finance'
  | 'hr'
  | 'procurement'
  | 'sales'
  | 'marketing'
  | 'it-support'
  | 'customer-service'
  | 'operations'
  | 'legal-compliance'
  | 'general-business';

export type AgentCategory = 'business' | 'webstudio' | 'lingua';

export interface Department {
  id: DepartmentId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  accentColor: 'blue' | 'violet' | 'cyan' | 'emerald' | 'amber' | 'rose';
  leadMetricLabel: string;
  leadMetricValue: string;
  datasetCategories: string[];
  oversightNotice?: string;
}

export type AgentFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'dataset'
  | 'secondaryDataset';

export interface AgentInputField {
  key: string;
  label: string;
  type: AgentFieldType;
  placeholder?: string;
  required?: boolean;
  options?: string[];
  defaultValue?: string | number;
  helperText?: string;
}

export interface SpecializedAgent {
  id: string;
  name: string;
  departmentId: DepartmentId;
  category?: AgentCategory;
  role: string;
  description: string;
  capabilities: string[];
  status: ImplementationStatus;
  humanOversightRequired: boolean;
  oversightReason?: string;
  recommendedDatasets: string[];
  referenceSpecFile?: string;
  inputSchema: AgentInputField[];
  outputStructure: string[];
}

export interface AgentExecutionMetric {
  label: string;
  value: string;
  delta?: string;
  tone?: 'positive' | 'negative' | 'neutral' | 'warning';
}

export type GroundingMode = 'uploaded-dataset' | 'demo-dataset' | 'parameters-only';

export interface ChartBreakdownPoint {
  label: string;
  value: number;
}

export interface AgentExecutionResult {
  executionId: string;
  agentId: string;
  agentName: string;
  departmentId: DepartmentId;
  status: 'completed' | 'pending_approval' | 'failed';
  mode: 'mock' | 'remote';
  groundingMode: GroundingMode;
  providerLabel: string;
  executedAt: string;
  durationMs: number;
  summary: string;
  confidenceScore: number;
  metrics: AgentExecutionMetric[];
  chartTitle?: string;
  chartBreakdown?: ChartBreakdownPoint[];
  structuredFindings: Array<{
    category: string;
    finding: string;
    impact: 'High' | 'Medium' | 'Low';
  }>;
  recommendations: string[];
  risksAndChecks: string[];
  requiresApproval: boolean;
  approvalReason?: string;
  disclaimer?: string;
  rawPayload?: Record<string, unknown>;
}

export interface AgentExecutionRequest {
  agent: SpecializedAgent;
  inputs: Record<string, string | number>;
  datasetId?: string;
  datasetName?: string;
  dataset?: DatasetRecord;
  disabledAgentIds?: string[];
  simulateError?: boolean;
}

export interface OrchestrationStep {
  id: string;
  departmentId: DepartmentId;
  agentId: string;
  agentName: string;
  taskDescription: string;
  dependsOn: string[];
  status: 'queued' | 'running' | 'awaiting_approval' | 'completed' | 'failed';
  outputSummary?: string;
  metrics?: AgentExecutionMetric[];
  sharedContextKeys?: string[];
}

export interface OrchestrationRun {
  id: string;
  objective: string;
  createdAt: string;
  mode: 'mock' | 'remote';
  groundingMode: GroundingMode;
  datasetName?: string;
  status: 'running' | 'awaiting_approval' | 'completed' | 'failed';
  steps: OrchestrationStep[];
  consolidatedSummary?: string;
  strategicPlan?: string[];
  estimatedImpact?: string;
  chartBreakdown?: ChartBreakdownPoint[];
  graphEngine?: string;
}

export interface DatasetColumnProfile {
  name: string;
  detectedType: 'string' | 'number' | 'date' | 'currency' | 'boolean';
  missingCount: number;
  uniqueCount: number;
  sampleValues: string[];
}

export interface DatasetVersion {
  version: number;
  createdAt: string;
  note: string;
  rowCount: number;
  qualityScore: number;
}

export interface DatasetRecord {
  id: string;
  name: string;
  fileName: string;
  fileType: 'CSV' | 'XLSX' | 'XLS' | 'JSON' | 'PDF' | 'DOCX';
  sizeBytes: number;
  uploadedAt: string;
  rowCount: number;
  columnCount: number;
  duplicateRows: number;
  qualityScore: number;
  status: 'Ready' | 'Needs Mapping' | 'Demo Sample';
  isDemo: boolean;
  accessLevel?: 'Organization' | 'Admin Only' | 'Restricted';
  versions?: DatasetVersion[];
  mappedDepartments: DepartmentId[];
  recommendedAgents: string[];
  columns: DatasetColumnProfile[];
  previewRows: Record<string, string | number>[];
  records?: Record<string, string | number>[];
}

export interface WorkflowNode {
  id: string;
  stepOrder: number;
  type: 'trigger' | 'agent' | 'condition' | 'approval' | 'action';
  label: string;
  departmentId?: DepartmentId;
  agentId?: string;
  configSummary: string;
  status: 'idle' | 'running' | 'completed' | 'waiting_approval' | 'error';
}

export interface WorkflowExecutionLog {
  timestamp: string;
  nodeLabel: string;
  status: 'completed' | 'waiting_approval' | 'retried' | 'error';
  message: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  triggerLabel: string;
  isActive: boolean;
  isDemo: boolean;
  lastRunAt?: string;
  lastRunStatus?: 'Success' | 'Pending Approval' | 'Failed' | 'Never Run';
  successRate: number;
  retryPolicy?: { maxRetries: number; backoffSeconds: number };
  executionLogs?: WorkflowExecutionLog[];
  nodes: WorkflowNode[];
}

export interface ApprovalItem {
  id: string;
  title: string;
  description: string;
  departmentId: DepartmentId;
  agentId: string;
  agentName: string;
  requestedBy: string;
  requestedAt: string;
  riskLevel: 'High' | 'Medium' | 'Low';
  category: 'Financial' | 'Employment' | 'Legal' | 'Procurement' | 'External Action';
  impactSummary: string;
  status: 'pending' | 'approved' | 'rejected';
  decisionNote?: string;
  decidedAt?: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Analyst' | 'Viewer';
  jobTitle: string;
  avatarInitials: string;
  preferredLanguageTag?: string;
  preferredLanguageName?: string;
}

export interface OrganizationProfile {
  id: string;
  name: string;
  industry: string;
  businessModel: 'Ecommerce' | 'SaaS' | 'Retail & Services' | 'B2B Operations' | 'Agency';
  teamSize: string;
  countryCode: string;
  countryName: string;
  currency: string;
  languageTag: string;
  languageName: string;
  timezone: string;
  plan: 'Starter' | 'Growth' | 'Enterprise';
  onboardingCompleted: boolean;
  enabledDepartments: DepartmentId[];
  primaryGoals: string[];
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'approval' | 'agent' | 'dataset' | 'system';
  link?: string;
}

export interface WebStudioSection {
  id: string;
  type:
    | 'hero'
    | 'features'
    | 'products'
    | 'services'
    | 'pricing'
    | 'testimonials'
    | 'faq'
    | 'booking'
    | 'contact'
    | 'gallery'
    | 'blog'
    | 'careers'
    | 'footer';
  title: string;
  subtitle: string;
  ctaText?: string;
  imageUrl?: string;
  videoUrl?: string;
  layout?: 'grid' | 'split' | 'stacked';
  items: Array<{ heading: string; body: string; badge?: string }>;
}

export interface WebStudioProject {
  id: string;
  name: string;
  category: string;
  prompt: string;
  primaryColor: string;
  accentColor: string;
  fontFamily: 'Plus Jakarta Sans' | 'Inter' | 'Playfair Display' | 'Space Grotesk';
  pages: string[];
  sections: WebStudioSection[];
  status: 'Draft' | 'Local Preview Ready' | 'Live Hosted' | 'Domain Pending Verification';
  customDomain?: string;
  publishedSlug?: string;
  publishedUrl?: string;
  publishedAt?: string;
  headerLinks?: string[];
  footerText?: string;
  updatedAt: string;
  version: number;
}

export interface BrandKit {
  id: string;
  brandName: string;
  tagline: string;
  industry: string;
  logoStyle: 'hex-prism' | 'minimal-monogram' | 'aurora-crest' | 'orbit-mark';
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    surface: string;
    text: string;
  };
  headingFont: string;
  bodyFont: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorEmail: string;
  actorRole: string;
  organizationId: string;
  action: string;
  target: string;
  status: 'success' | 'denied' | 'error';
}
