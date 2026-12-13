import { AGENT_MAP, SPECIALIZED_AGENTS } from '../../data/agents';
import { DEPARTMENT_MAP } from '../../data/departments';
import type {
  AgentExecutionMetric,
  AgentExecutionRequest,
  AgentExecutionResult,
  DepartmentId,
  DatasetRecord,
  GroundingMode,
  OrchestrationRun,
  OrchestrationStep,
} from '../../types/domain';
import { runReferenceAgentEngine } from '../../utils/agentReferenceEngines';
import { analyzeDatasetForDepartment } from '../../utils/datasetAnalyzer';
import type { AgentProviderHealth, IAgentProvider } from './AgentProviderInterface';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function buildFallbackMetrics(
  dept: DepartmentId,
  inputs: Record<string, string | number>,
): AgentExecutionMetric[] {
  const rev = Number(inputs.monthlyRevenue || inputs.totalBudget || inputs.quarterTarget || 120000);
  switch (dept) {
    case 'finance':
      return [
        { label: 'Projected Margin Uplift', value: '+3.8%', delta: 'Demo est.', tone: 'positive' },
        { label: 'Analyzed Cash Scope', value: `$${rev.toLocaleString()}`, tone: 'neutral' },
        { label: 'Risk Flag Count', value: '2 Medium', tone: 'warning' },
      ];
    case 'hr':
      return [
        { label: 'Fairness Gate', value: 'Verified', delta: 'HITL Required', tone: 'positive' },
        { label: 'Retention Confidence', value: '91.4%', tone: 'positive' },
        { label: 'Workload Variance', value: '+14%', tone: 'warning' },
      ];
    case 'procurement':
      return [
        { label: 'Addressable Savings', value: '9.6%', delta: 'Demo est.', tone: 'positive' },
        { label: 'Supplier OTIF Avg', value: '93.8%', tone: 'neutral' },
        { label: 'Lead-Time Buffer', value: '18 Days', tone: 'neutral' },
      ];
    case 'sales':
      return [
        { label: 'Pipeline Velocity', value: '+19%', delta: 'Projected', tone: 'positive' },
        { label: 'Gross Margin Floor', value: '63.4%', tone: 'positive' },
        { label: 'At-Risk Deals', value: '3 Accounts', tone: 'warning' },
      ];
    case 'marketing':
      return [
        { label: 'Blended ROAS Target', value: '4.4x', delta: '+0.4x lift', tone: 'positive' },
        { label: 'Customer Acquisition', value: '$21.80', delta: '-11%', tone: 'positive' },
        { label: 'Creative Fatigue', value: '2 Ad Sets', tone: 'warning' },
      ];
    case 'it-support':
      return [
        { label: 'Deflection Potential', value: '38%', delta: 'Demo est.', tone: 'positive' },
        { label: 'Cloud Spend Waste', value: '$640/mo', tone: 'warning' },
        { label: 'SLA Compliance', value: '98.2%', tone: 'positive' },
      ];
    case 'customer-service':
      return [
        { label: 'CSAT Lift Estimate', value: '+0.35 pts', tone: 'positive' },
        { label: 'First-Contact Resolve', value: '79%', tone: 'positive' },
        { label: 'Escalation Rate', value: '8.4%', tone: 'neutral' },
      ];
    case 'operations':
      return [
        { label: 'Fulfillment On-Time', value: '97.1%', delta: '+1.8%', tone: 'positive' },
        { label: 'Stockout Exposure', value: '4 SKUs', tone: 'warning' },
        { label: 'Freight Savings', value: '$1,850/mo', tone: 'positive' },
      ];
    case 'legal-compliance':
      return [
        { label: 'Clauses Audited', value: '14 Key Terms', tone: 'neutral' },
        { label: 'Counsel Review', value: 'Mandatory', tone: 'warning' },
        { label: 'Policy Readiness', value: '89%', tone: 'positive' },
      ];
    default:
      return [
        { label: 'Net Profit Uplift', value: '+18.5%', delta: 'Scenario', tone: 'positive' },
        { label: 'Cross-Dept Alignment', value: '94 / 100', tone: 'positive' },
        { label: 'Pending Decisions', value: '2 Gates', tone: 'warning' },
      ];
  }
}

function getGroundingMode(dataset?: DatasetRecord): GroundingMode {
  if (!dataset) return 'parameters-only';
  return dataset.isDemo ? 'demo-dataset' : 'uploaded-dataset';
}

export class MockAgentAdapter implements IAgentProvider {
  readonly id = 'grownexa-mock-adapter';
  readonly mode = 'mock' as const;
  readonly displayName = 'GROWNEXA Dataset-Grounded Engine + Mock Adapter';

  async healthCheck(): Promise<AgentProviderHealth> {
    return {
      reachable: true,
      mode: 'mock',
      detail:
        'Running local execution engine: computes real statistics on attached CSV/JSON datasets and structured mock fallbacks when unattached.',
    };
  }

  async executeAgent(request: AgentExecutionRequest): Promise<AgentExecutionResult> {
    const start = performance.now();
    await delay(450);

    if (request.disabledAgentIds?.includes(request.agent.id)) {
      throw new Error(
        `Access denied (403): "${request.agent.name}" is disabled by your organization administrator.`,
      );
    }

    if (request.simulateError) {
      throw new Error(
        `Simulated execution error for ${request.agent.name}: upstream agent timeout in sandbox.`,
      );
    }

    const { agent, inputs, dataset, datasetName } = request;
    const dept = DEPARTMENT_MAP[agent.departmentId];
    const groundingMode = getGroundingMode(dataset);
    const engineOutput = runReferenceAgentEngine(agent.id, inputs, dataset);
    const analysis =
      !engineOutput && dataset
        ? analyzeDatasetForDepartment(dataset, agent.departmentId)
        : null;

    if (engineOutput) {
      const durationMs = Math.max(150, Math.round(performance.now() - start));
      const disclaimer =
        agent.departmentId === 'legal-compliance'
          ? 'AI-Generated Legal Assistance: Deterministic clause scan only; requires qualified legal professional review.'
          : engineOutput.usedBuiltInSample
            ? `Rule-Based Reference Engine (${engineOutput.specFile}): Computed from built-in spec sample. Attach a CSV/JSON dataset or connect Remote AI Gateway for external LLM analysis.`
            : `Rule-Based Reference Engine (${engineOutput.specFile}): Metrics calculated deterministically from "${dataset!.name}" (${dataset!.rowCount} rows).`;

      return {
        executionId: `exec-${Date.now().toString(36)}`,
        agentId: agent.id,
        agentName: agent.name,
        departmentId: agent.departmentId,
        status: agent.humanOversightRequired ? 'pending_approval' : 'completed',
        mode: 'mock',
        groundingMode: engineOutput.usedBuiltInSample ? 'demo-dataset' : groundingMode,
        providerLabel: `${engineOutput.engineName} (${engineOutput.specFile})`,
        executedAt: new Date().toISOString(),
        durationMs,
        summary: engineOutput.summary,
        confidenceScore: engineOutput.confidenceScore,
        metrics: engineOutput.metrics,
        chartTitle: engineOutput.chartTitle,
        chartBreakdown: engineOutput.chartBreakdown,
        structuredFindings: engineOutput.structuredFindings,
        recommendations: engineOutput.recommendations,
        risksAndChecks: engineOutput.risksAndChecks,
        requiresApproval: agent.humanOversightRequired,
        approvalReason: agent.oversightReason,
        disclaimer,
        rawPayload: {
          adapter: this.id,
          engine: engineOutput.engineName,
          specFile: engineOutput.specFile,
          usedBuiltInSample: engineOutput.usedBuiltInSample,
          inputs,
          datasetName: datasetName ?? null,
          ...engineOutput.rawDetails,
        },
      };
    }

    const inputSummaryParts = Object.entries(inputs)
      .filter(([key, val]) => key !== 'datasetId' && val !== '' && val !== undefined)
      .slice(0, 3)
      .map(([k, v]) => `${k}: ${String(v)}`);

    const prefix =
      groundingMode === 'uploaded-dataset'
        ? '[UPLOADED DATASET ANALYSIS]'
        : groundingMode === 'demo-dataset'
          ? '[DEMO DATASET ANALYSIS]'
          : '[DEMO PARAMETER SIMULATION]';

    const summary = analysis
      ? `${prefix} ${agent.name} analyzed ${analysis.rowsAnalyzed} records from "${dataset!.name}" (${dataset!.columnCount} columns, ${dataset!.qualityScore}% quality). ${
          analysis.metricColumnName
            ? `Primary column evaluated: ${analysis.metricColumnName}.`
            : ''
        } Parameters: ${
          inputSummaryParts.length > 0 ? inputSummaryParts.join(' • ') : 'default workspace'
        }.`
      : `${prefix} ${agent.name} completed structured simulation for ${dept.shortName}${
          datasetName ? ` (${datasetName})` : ''
        }. Parameters: ${
          inputSummaryParts.length > 0 ? inputSummaryParts.join(' • ') : 'default workspace'
        }.`;

    const disclaimer =
      agent.departmentId === 'legal-compliance'
        ? 'AI-Generated Legal Assistance: Output is for structured preparation only and requires qualified legal professional review.'
        : agent.departmentId === 'hr'
          ? 'Human Oversight Notice: Sensitive employment, hiring, and performance outputs require human review and fairness verification.'
          : agent.id === 'fin-tax'
            ? 'Tax Readiness Disclaimer: Confirm filings and nexus conclusions with a licensed CPA or tax advisor.'
            : groundingMode === 'uploaded-dataset'
              ? 'Dataset-Grounded Notice: Metrics and breakdown chart were computed directly from your uploaded dataset rows via local deterministic analytics.'
              : 'Demo Simulation Notice: Attach a CSV or JSON dataset to compute real statistics from your own business records.';

    const durationMs = Math.max(150, Math.round(performance.now() - start));

    const metrics = analysis
      ? analysis.departmentMetrics
      : buildFallbackMetrics(agent.departmentId, inputs);

    const structuredFindings = analysis
      ? [
          ...analysis.findings,
          {
            category: agent.outputStructure[0] || 'Agent Synthesis',
            finding: `${agent.role} mapped dataset signals to ${agent.capabilities[0]?.toLowerCase() ?? 'department KPIs'}.`,
            impact: 'High' as const,
          },
        ]
      : [
          {
            category: agent.outputStructure[0] || 'Primary Analysis',
            finding: `${agent.role} identified highest-leverage optimization opportunities aligned with ${dept.shortName} KPIs.`,
            impact: 'High' as const,
          },
          {
            category: agent.outputStructure[1] || 'Variance & Risk Check',
            finding: `Evaluated baseline operational assumptions; attaching a ${agent.recommendedDatasets[0] ?? 'relevant'} CSV/JSON dataset enables row-level calculations.`,
            impact: 'Medium' as const,
          },
        ];

    const recommendations = analysis
      ? analysis.recommendations
      : [
          `Apply ${agent.capabilities[0] ?? 'primary workflow'} recommendations across priority ${dept.shortName} items this week.`,
          `Upload a ${agent.recommendedDatasets.join(' / ')} CSV or JSON file in Dataset Management to replace demo assumptions.`,
          agent.humanOversightRequired
            ? 'Route this result through the Approval Center before executing external actions.'
            : 'Schedule recurring monitoring in Workflow Center to track variance automatically.',
        ];

    return {
      executionId: `exec-${Date.now().toString(36)}`,
      agentId: agent.id,
      agentName: agent.name,
      departmentId: agent.departmentId,
      status: agent.humanOversightRequired ? 'pending_approval' : 'completed',
      mode: 'mock',
      groundingMode,
      providerLabel: this.displayName,
      executedAt: new Date().toISOString(),
      durationMs,
      summary,
      confidenceScore:
        groundingMode === 'uploaded-dataset'
          ? 0.95
          : agent.status === 'In Development'
            ? 0.72
            : 0.9,
      metrics,
      chartTitle:
        analysis && analysis.categoryBreakdown.length > 0
          ? `${analysis.metricColumnName ?? 'Record Count'} by ${analysis.categoryColumnName ?? 'Segment'}`
          : undefined,
      chartBreakdown: analysis?.categoryBreakdown,
      structuredFindings,
      recommendations,
      risksAndChecks: [
        groundingMode === 'uploaded-dataset'
          ? `Computed from ${analysis?.rowsAnalyzed ?? 0} uploaded rows (${analysis?.missingCellsTotal ?? 0} missing values, ${analysis?.duplicateRows ?? 0} duplicate rows).`
          : 'Demo data notice: Numerical projections represent structured mock outputs, not live ERP telemetry.',
        agent.oversightReason ??
          'Verify assumptions against current operating margins before changing production pricing or spend.',
      ],
      requiresApproval: agent.humanOversightRequired,
      approvalReason: agent.oversightReason,
      disclaimer,
      rawPayload: {
        adapter: this.id,
        groundingMode,
        inputs,
        datasetName: datasetName ?? null,
        numericSummaries: analysis?.numericSummaries ?? [],
      },
    };
  }

  async runOrchestration(params: {
    objective: string;
    departments: DepartmentId[];
    agentIds?: string[];
    disabledAgentIds?: string[];
    datasetId?: string;
    datasetName?: string;
    dataset?: DatasetRecord;
    simulateError?: boolean;
  }): Promise<OrchestrationRun> {
    await delay(550);

    if (params.simulateError) {
      throw new Error('Simulated multi-agent orchestration failure: coordinator node aborted.');
    }

    const disabledSet = new Set(params.disabledAgentIds ?? []);
    if (params.agentIds?.some((id) => disabledSet.has(id))) {
      throw new Error(
        'Access denied (403): One or more selected agents are disabled by your organization administrator.',
      );
    }

    const groundingMode = getGroundingMode(params.dataset);
    const selectedDepts: DepartmentId[] =
      params.departments.length > 0
        ? params.departments
        : ['finance', 'sales', 'marketing', 'procurement', 'operations', 'general-business'];

    const baseAnalysis = params.dataset
      ? analyzeDatasetForDepartment(params.dataset, 'general-business')
      : null;

    const steps: OrchestrationStep[] = [];
    const nonGeneral = selectedDepts.filter((d) => d !== 'general-business');

    nonGeneral.forEach((deptId, idx) => {
      const deptAgents = SPECIALIZED_AGENTS.filter((a) => a.departmentId === deptId);
      const candidate = deptAgents.find((a) => !disabledSet.has(a.id));
      if (!candidate) {
        throw new Error(
          `Access denied (403): All agents in department "${DEPARTMENT_MAP[deptId].shortName}" are disabled.`,
        );
      }
      const deptAnalysis = params.dataset
        ? analyzeDatasetForDepartment(params.dataset, deptId)
        : null;
      const requiresGate = candidate.humanOversightRequired;

      steps.push({
        id: `orch-step-${idx + 1}`,
        departmentId: deptId,
        agentId: candidate.id,
        agentName: candidate.name,
        taskDescription: `Evaluate "${params.objective}" through ${DEPARTMENT_MAP[deptId].shortName} levers.`,
        dependsOn: [],
        status: requiresGate ? 'awaiting_approval' : 'completed',
        outputSummary: deptAnalysis
          ? `[${groundingMode === 'uploaded-dataset' ? 'DATASET-GROUNDED' : 'DEMO DATASET'}] ${candidate.name} analyzed ${deptAnalysis.rowsAnalyzed} records (${
              deptAnalysis.departmentMetrics[0]?.label
            }: ${deptAnalysis.departmentMetrics[0]?.value}).`
          : `[DEMO] ${candidate.name} produced structured ${DEPARTMENT_MAP[deptId].shortName} findings.`,
        metrics: deptAnalysis
          ? deptAnalysis.departmentMetrics.slice(0, 2)
          : buildFallbackMetrics(deptId, { monthlyRevenue: 185000 }).slice(0, 2),
      });
    });

    const synthesizer = AGENT_MAP['gen-strategy'];
    if (disabledSet.has(synthesizer.id)) {
      throw new Error(
        `Access denied (403): Strategy synthesizer "${synthesizer.name}" is disabled by your organization administrator.`,
      );
    }
    steps.push({
      id: `orch-step-${steps.length + 1}`,
      departmentId: 'general-business',
      agentId: synthesizer.id,
      agentName: synthesizer.name,
      taskDescription: 'Consolidate department outputs into an executive growth & profitability plan.',
      dependsOn: steps.map((s) => s.id),
      status: 'completed',
      outputSummary: baseAnalysis
        ? `Consolidated ${steps.length} departmental runs grounded in "${params.dataset!.name}" (${baseAnalysis.rowsAnalyzed} rows, ${params.dataset!.qualityScore}% quality).`
        : `[DEMO] Consolidated ${steps.length} departmental analyses into a ranked 90-day execution roadmap.`,
      metrics: [
        {
          label: baseAnalysis?.metricColumnName ? `Analyzed ${baseAnalysis.metricColumnName}` : 'Projected Margin Impact',
          value: baseAnalysis?.departmentMetrics[0]?.value ?? '+18.5% to +21.2%',
          tone: 'positive',
        },
        { label: 'Departments Coordinated', value: `${selectedDepts.length}`, tone: 'neutral' },
      ],
    });

    const hasPendingGate = steps.some((s) => s.status === 'awaiting_approval');
    const topSegment = baseAnalysis?.categoryBreakdown[0];

    return {
      id: `orch-${Date.now().toString(36)}`,
      objective: params.objective,
      createdAt: new Date().toISOString(),
      mode: 'mock',
      groundingMode,
      datasetName: params.dataset?.name ?? params.datasetName,
      status: hasPendingGate ? 'awaiting_approval' : 'completed',
      steps,
      consolidatedSummary: baseAnalysis
        ? `${groundingMode === 'uploaded-dataset' ? '[UPLOADED DATASET ORCHESTRATION]' : '[DEMO DATASET ORCHESTRATION]'} Coordinated ${steps.length} agents across ${selectedDepts.length} departments using "${params.dataset!.name}".`
        : `[DEMO ORCHESTRATION] Coordinated ${steps.length} specialized agents across ${selectedDepts.length} departments for objective: "${params.objective}".`,
      strategicPlan: baseAnalysis
        ? [
            topSegment
              ? `Prioritize top segment "${topSegment.label}" (${topSegment.value.toLocaleString()}) identified in ${baseAnalysis.categoryColumnName ?? 'dataset'}.`
              : `Use computed dataset totals (${baseAnalysis.departmentMetrics[0]?.value}) as the baseline for department KPI targets.`,
            baseAnalysis.missingCellsTotal > 0 || baseAnalysis.duplicateRows > 0
              ? `Clean ${baseAnalysis.missingCellsTotal} missing values and ${baseAnalysis.duplicateRows} duplicate rows flagged during dataset profiling.`
              : `Maintain ${params.dataset!.qualityScore}% dataset quality across recurring automated runs.`,
            'Align Finance, Sales, Marketing, and Procurement owners around the highest-margin category levers.',
            'Route human-oversight items (HR, Legal, PO/Discount gates) through the Approval Center before execution.',
          ]
        : [
            'Reallocate 15% of low-ROAS paid spend toward top-converting retention & bundle campaigns (Marketing + Finance).',
            'Consolidate packaging supplier POs and cut slow-moving SKU safety stock above 60 days (Procurement + Operations).',
            'Prioritize high-margin wholesale leads while enforcing a 62% gross margin deal-desk floor (Sales).',
            'Route flagged consequential actions (PO release, HR/Legal reviews) through the Approval Center before execution.',
          ],
      estimatedImpact: baseAnalysis
        ? `Grounded in ${baseAnalysis.rowsAnalyzed} dataset records (${params.dataset!.qualityScore}% quality)`
        : '+18.5% projected net profit improvement over 2 quarters (Demo Scenario)',
      chartBreakdown: baseAnalysis?.categoryBreakdown,
    };
  }
}
