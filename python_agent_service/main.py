"""
GROWNEXA External AI Agent Microservice (FastAPI + Pandas + Optional OpenAI/LangChain)

Contract matches `server/adapters/agentGateway.ts` Zod schemas (`/health`, `/execute`, `/orchestrate`).
Configure `AGENT_SERVICE_URL=http://localhost:8000` in Node backend to connect.
"""

import os
import uuid
from typing import Any, Dict, List, Optional

import pandas as pd
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field

from agent_registry import AGENT_SPEC_MAP

load_dotenv()

API_KEY = os.getenv("AGENT_SERVICE_API_KEY", "").strip()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()

app = FastAPI(
    title="GROWNEXA Python Agent Microservice",
    version="1.0.0",
    description="Reference Python FastAPI + Pandas/LangChain service compatible with GROWNEXA AgentGateway.",
)


class DatasetColumn(BaseModel):
    name: str
    detectedType: str
    missingCount: Optional[int] = None
    uniqueCount: Optional[int] = None


class DatasetProfileTransfer(BaseModel):
    datasetId: Optional[str] = None
    datasetName: Optional[str] = None
    rowCount: int = 0
    columns: Optional[List[DatasetColumn]] = None
    records: Optional[List[Dict[str, Any]]] = None


class ExecuteRequest(BaseModel):
    agentId: str
    departmentId: str
    inputs: Dict[str, Any] = Field(default_factory=dict)
    datasetId: Optional[str] = None
    datasetName: Optional[str] = None
    datasetProfile: Optional[DatasetProfileTransfer] = None


class OrchestrateRequest(BaseModel):
    objective: str
    departments: List[str]
    agentIds: Optional[List[str]] = None
    datasetId: Optional[str] = None
    datasetName: Optional[str] = None
    datasetProfile: Optional[DatasetProfileTransfer] = None


def verify_api_key(
    x_api_key: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
) -> None:
    if not API_KEY:
        return
    bearer = authorization[7:].strip() if authorization and authorization.startswith("Bearer ") else ""
    if x_api_key != API_KEY and bearer != API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid AGENT_SERVICE_API_KEY.",
        )


def summarize_dataframe(profile: Optional[DatasetProfileTransfer]) -> str:
    if not profile or not profile.records:
        return "No dataset rows attached."
    df = pd.DataFrame(profile.records)
    numeric_cols = df.select_dtypes(include=["number"]).columns.tolist()
    if not numeric_cols:
        return f"Loaded {len(df)} rows across {len(df.columns)} columns ({', '.join(df.columns[:6])})."
    first_col = numeric_cols[0]
    return (
        f"Analyzed {len(df)} rows across {len(df.columns)} columns. "
        f"Numeric column '{first_col}': sum={df[first_col].sum():,.2f}, mean={df[first_col].mean():,.2f}."
    )


def maybe_run_llm(system_role: str, prompt_body: str) -> Optional[str]:
    if not OPENAI_API_KEY:
        return None
    try:
        from langchain_openai import ChatOpenAI

        llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.3, api_key=OPENAI_API_KEY)
        response = llm.invoke(f"Role: {system_role}\n\n{prompt_body}")
        return str(response.content)
    except Exception:
        return None


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "ok": True,
        "service": "grownexa-python-agent-service",
        "registeredSpecs": len(AGENT_SPEC_MAP),
        "llmConfigured": bool(OPENAI_API_KEY),
        "apiKeyRequired": bool(API_KEY),
    }


@app.post("/execute", dependencies=[Depends(verify_api_key)])
def execute_agent(req: ExecuteRequest) -> Dict[str, Any]:
    spec_meta = AGENT_SPEC_MAP.get(
        req.agentId,
        {"spec": "custom", "role": f"{req.departmentId} Specialist", "requiresApproval": False},
    )
    data_summary = summarize_dataframe(req.datasetProfile)
    prompt_body = (
        f"Agent ID: {req.agentId}\nDepartment: {req.departmentId}\n"
        f"Inputs: {req.inputs}\nDataset Context: {data_summary}\n"
        f"Provide concise executive findings and 3 action items."
    )
    llm_text = maybe_run_llm(spec_meta["role"], prompt_body)
    requires_approval = bool(spec_meta.get("requiresApproval", False))

    summary_text = (
        llm_text[:500]
        if llm_text
        else f"[Python Service • {spec_meta['spec']}] {spec_meta['role']} processed {req.datasetName or 'parameters'}. {data_summary}"
    )

    return {
        "executionId": f"exec-py-{uuid.uuid4().hex[:8]}",
        "agentId": req.agentId,
        "departmentId": req.departmentId,
        "status": "pending_approval" if requires_approval else "completed",
        "summary": summary_text,
        "confidenceScore": 0.93 if llm_text else 0.88,
        "metrics": [
            {"label": "Engine", "value": "OpenAI GPT-4o-mini" if llm_text else "Pandas Deterministic", "tone": "positive"},
            {"label": "Rows Processed", "value": str(req.datasetProfile.rowCount if req.datasetProfile else 0), "tone": "neutral"},
        ],
        "structuredFindings": [
            {
                "category": spec_meta["role"],
                "finding": data_summary,
                "impact": "High",
            }
        ],
        "recommendations": [
            "Review Python microservice telemetry and validate KPI variance before operational execution.",
        ],
        "risksAndChecks": [
            f"Executed via Python FastAPI reference microservice ({spec_meta['spec']}).",
        ],
        "requiresApproval": requires_approval,
        "approvalReason": "High-impact action requires Approval Center sign-off." if requires_approval else None,
    }


@app.post("/orchestrate", dependencies=[Depends(verify_api_key)])
def orchestrate(req: OrchestrateRequest) -> Dict[str, Any]:
    data_summary = summarize_dataframe(req.datasetProfile)
    steps: List[Dict[str, Any]] = []
    agent_ids = req.agentIds or []

    for idx, dept in enumerate(req.departments):
        candidate_id = agent_ids[idx] if idx < len(agent_ids) else f"{dept}-lead"
        steps.append(
            {
                "id": f"py-step-{idx + 1}",
                "departmentId": dept,
                "agentId": candidate_id,
                "agentName": AGENT_SPEC_MAP.get(candidate_id, {}).get("role", f"{dept} Agent"),
                "taskDescription": f"Analyze '{req.objective}' using {dept} signals.",
                "dependsOn": [],
                "status": "completed",
                "outputSummary": data_summary,
            }
        )

    return {
        "id": f"orch-py-{uuid.uuid4().hex[:8]}",
        "objective": req.objective,
        "status": "completed",
        "consolidatedSummary": f"[Python Orchestrator] Coordinated {len(steps)} department steps for objective '{req.objective}'. {data_summary}",
        "steps": steps,
        "strategicPlan": [
            "Align Finance margin caps with Procurement and Inventory safety buffers.",
            "Execute high-leverage Marketing/Sales quick wins grounded in uploaded KPI rows.",
        ],
        "estimatedImpact": "+15% to +22% operational efficiency (modeled)",
    }
