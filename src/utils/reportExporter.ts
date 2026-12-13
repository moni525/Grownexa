import type { AgentExecutionResult, OrchestrationRun } from '../types/domain';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadJsonFile(filename: string, data: unknown) {
  triggerDownload(filename, JSON.stringify(data, null, 2), 'application/json');
}

export function downloadAgentMarkdownReport(result: AgentExecutionResult, orgName: string) {
  const lines = [
    `# GROWNEXA — Specialized Agent Report`,
    ``,
    `- **Organization:** ${orgName}`,
    `- **Agent:** ${result.agentName} (\`${result.agentId}\`)`,
    `- **Grounding Mode:** ${result.groundingMode}`,
    `- **Executed At:** ${new Date(result.executedAt).toLocaleString()}`,
    `- **Confidence:** ${Math.round(result.confidenceScore * 100)}%`,
    ``,
    `## Executive Summary`,
    result.summary,
    ``,
    `## Key Metrics`,
    ...result.metrics.map((m) => `- **${m.label}:** ${m.value}${m.delta ? ` (${m.delta})` : ''}`),
    ``,
    ...(result.chartBreakdown && result.chartBreakdown.length > 0
      ? [
          `## ${result.chartTitle ?? 'Segment Breakdown'}`,
          ...result.chartBreakdown.map((b) => `- ${b.label}: ${b.value.toLocaleString()}`),
          ``,
        ]
      : []),
    `## Key Findings`,
    ...result.structuredFindings.map(
      (f) => `- **[${f.impact}] ${f.category}:** ${f.finding}`,
    ),
    ``,
    `## Recommended Actions`,
    ...result.recommendations.map((r, idx) => `${idx + 1}. ${r}`),
    ``,
    `## Risks & Verification Checks`,
    ...result.risksAndChecks.map((r) => `- ${r}`),
    ``,
    result.disclaimer ? `> ${result.disclaimer}` : '',
  ];

  triggerDownload(
    `grownexa-${result.agentId}-report-${new Date().toISOString().slice(0, 10)}.md`,
    lines.join('\n'),
    'text/markdown;charset=utf-8',
  );
}

export function downloadOrchestrationMarkdownReport(
  run: OrchestrationRun,
  orgName: string,
) {
  const lines = [
    `# GROWNEXA — Multi-Agent Executive Growth Report`,
    ``,
    `- **Organization:** ${orgName}`,
    `- **Objective:** ${run.objective}`,
    `- **Dataset Context:** ${run.datasetName ?? 'None attached'} (${run.groundingMode})`,
    `- **Generated At:** ${new Date(run.createdAt).toLocaleString()}`,
    `- **Estimated Impact:** ${run.estimatedImpact ?? 'N/A'}`,
    ``,
    `## Consolidated Summary`,
    run.consolidatedSummary ?? '',
    ``,
    `## Department Findings`,
    ...run.steps.map(
      (s, i) =>
        `### ${i + 1}. ${s.agentName} (${s.departmentId})\n- **Status:** ${s.status}\n- **Summary:** ${s.outputSummary ?? ''}`,
    ),
    ``,
    ...(run.chartBreakdown && run.chartBreakdown.length > 0
      ? [
          `## Dataset Segment Breakdown`,
          ...run.chartBreakdown.map((b) => `- ${b.label}: ${b.value.toLocaleString()}`),
          ``,
        ]
      : []),
    `## Strategic Action Plan`,
    ...(run.strategicPlan ?? []).map((p, i) => `${i + 1}. ${p}`),
  ];

  triggerDownload(
    `grownexa-orchestration-report-${new Date().toISOString().slice(0, 10)}.md`,
    lines.join('\n'),
    'text/markdown;charset=utf-8',
  );
}
