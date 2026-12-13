from __future__ import annotations

import uuid
from typing import Any

from agent_logic import execute_specialized_agent
from models import (
    ExecuteAgentRequest,
    ExecutionMetric,
    OrchestrateRequest,
    OrchestrateResponse,
    OrchestrationStepOut,
)

PRIMARY_DEPARTMENT_AGENTS = {
    "finance": ("fin-advisory", "Individual Financial Advisory Agent"),
    "hr": ("hr-burnout", "Employee Burnout Prediction Agent"),
    "procurement": ("proc-supplier-risk", "Supplier Risk Assessment Agent"),
    "sales": ("sales-lead-scoring", "Lead Scoring Agent"),
    "marketing": ("mkt-campaign", "Campaign Optimization Agent"),
    "it-support": ("it-threat", "Security Threat Detection Agent"),
    "customer-service": ("cs-sentiment", "Sentiment Analysis Agent"),
    "operations": ("ops-supply-chain", "Supply Chain Optimization Agent"),
    "legal-compliance": ("legal-contract-review", "Contract Review Agent"),
    "general-business": ("gen-strategy", "Business Strategy Advisor"),
}


class GraphOrchestrator:
    """
    LangGraph-compatible DAG execution engine that coordinates specialized
    department nodes, passes structured state between stages, enforces human
    approval gates, and synthesizes the consolidated growth plan.
    """

    def run(self, req: OrchestrateRequest) -> OrchestrateResponse:
        selected = req.departments or [
            "finance",
            "sales",
            "marketing",
            "procurement",
            "operations",
            "general-business",
        ]
        non_general = [d for d in selected if d != "general-business"]
        shared_state: dict[str, Any] = {}
        steps: list[OrchestrationStepOut] = []
        primary_chart = None

        # Stage 1: Parallel-capable department analysis nodes
        for idx, dept in enumerate(non_general, start=1):
            agent_id, agent_name = PRIMARY_DEPARTMENT_AGENTS.get(
                dept, (f"{dept}-lead", f"{dept.title()} Lead Agent")
            )
            if req.agentIds and idx - 1 < len(req.agentIds):
                requested_id = req.agentIds[idx - 1]
                if requested_id and requested_id != "gen-strategy":
                    agent_id = requested_id
                    agent_name = requested_id.replace("-", " ").title()

            res = execute_specialized_agent(
                ExecuteAgentRequest(
                    agentId=agent_id,
                    departmentId=dept,
                    inputs={"objective": req.objective},
                    datasetId=req.datasetId,
                    datasetName=req.datasetName,
                    datasetProfile=req.datasetProfile,
                )
            )
            if primary_chart is None and res.chartBreakdown:
                primary_chart = res.chartBreakdown

            shared_state[dept] = {
                "agentId": agent_id,
                "metrics": [m.model_dump() for m in res.metrics],
                "topFinding": res.structuredFindings[0].finding if res.structuredFindings else "",
                "requiresApproval": res.requiresApproval,
            }

            steps.append(
                OrchestrationStepOut(
                    id=f"orch-step-{idx}",
                    departmentId=dept,
                    agentId=agent_id,
                    agentName=agent_name,
                    taskDescription=f"Analyze '{req.objective}' through {dept} ML & domain models.",
                    dependsOn=[],
                    status="awaiting_approval" if res.requiresApproval else "completed",
                    outputSummary=res.summary,
                    metrics=res.metrics[:2],
                    sharedContextKeys=[dept],
                )
            )

        # Stage 2: General Business Strategy Synthesizer consuming Stage 1 shared state
        synth_id, synth_name = PRIMARY_DEPARTMENT_AGENTS["general-business"]
        synth_res = execute_specialized_agent(
            ExecuteAgentRequest(
                agentId=synth_id,
                departmentId="general-business",
                inputs={"objective": req.objective},
                datasetId=req.datasetId,
                datasetName=req.datasetName,
                datasetProfile=req.datasetProfile,
            ),
            shared_context=shared_state,
        )

        synth_step_id = f"orch-step-{len(steps) + 1}"
        steps.append(
            OrchestrationStepOut(
                id=synth_step_id,
                departmentId="general-business",
                agentId=synth_id,
                agentName=synth_name,
                taskDescription="Consolidate cross-department state into a prioritized strategic plan.",
                dependsOn=[s.id for s in steps],
                status="completed",
                outputSummary=f"Synthesized {len(steps)} department state payloads into unified recommendations.",
                metrics=synth_res.metrics[:2]
                + [ExecutionMetric(label="Departments Coordinated", value=str(len(selected)), tone="neutral")],
                sharedContextKeys=list(shared_state.keys()),
            )
        )

        awaiting_approval = any(s.status == "awaiting_approval" for s in steps)
        plan = [
            f"[{dept.upper()}] {payload['topFinding']}"
            for dept, payload in shared_state.items()
            if payload.get("topFinding")
        ]
        if not plan:
            plan = synth_res.recommendations

        ds_label = (
            req.datasetProfile.datasetName
            if req.datasetProfile and req.datasetProfile.datasetName
            else req.datasetName
        )

        return OrchestrateResponse(
            id=f"orch-py-{uuid.uuid4().hex[:10]}",
            objective=req.objective,
            status="awaiting_approval" if awaiting_approval else "completed",
            consolidatedSummary=(
                f"[PYTHON GRAPH ORCHESTRATOR] Coordinated {len(steps)} agents across {len(selected)} departments"
                + (f' grounded in "{ds_label}" ({len(req.datasetProfile.records)} rows).' if req.datasetProfile and req.datasetProfile.records else " using parameter models.")
            ),
            steps=steps,
            strategicPlan=plan[:6],
            estimatedImpact=(
                f"ML-grounded across {len(req.datasetProfile.records)} records"
                if req.datasetProfile and req.datasetProfile.records
                else "Parameter-modeled multi-department synthesis"
            ),
            chartBreakdown=primary_chart,
        )
