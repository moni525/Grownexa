from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


class DatasetColumnSchema(BaseModel):
    name: str
    detectedType: str = "string"
    missingCount: int = 0
    uniqueCount: int = 0


class DatasetProfilePayload(BaseModel):
    datasetId: str | None = None
    datasetName: str | None = None
    rowCount: int = 0
    columns: list[DatasetColumnSchema] = Field(default_factory=list)
    records: list[dict[str, Any]] = Field(default_factory=list)


class ExecuteAgentRequest(BaseModel):
    agentId: str
    departmentId: str
    inputs: dict[str, Any] = Field(default_factory=dict)
    datasetId: str | None = None
    datasetName: str | None = None
    datasetProfile: DatasetProfilePayload | None = None


class OrchestrateRequest(BaseModel):
    objective: str
    departments: list[str]
    agentIds: list[str] | None = None
    datasetId: str | None = None
    datasetName: str | None = None
    datasetProfile: DatasetProfilePayload | None = None


class ExecutionMetric(BaseModel):
    label: str
    value: str
    delta: str | None = None
    tone: Literal["positive", "negative", "neutral", "warning"] = "neutral"


class StructuredFinding(BaseModel):
    category: str
    finding: str
    impact: Literal["High", "Medium", "Low"]


class ChartPoint(BaseModel):
    label: str
    value: float


class ExecuteAgentResponse(BaseModel):
    executionId: str
    agentId: str
    departmentId: str
    status: Literal["completed", "pending_approval", "failed"]
    summary: str
    confidenceScore: float
    durationMs: int
    providerLabel: str
    metrics: list[ExecutionMetric]
    chartTitle: str | None = None
    chartBreakdown: list[ChartPoint] | None = None
    structuredFindings: list[StructuredFinding]
    recommendations: list[str]
    risksAndChecks: list[str]
    requiresApproval: bool = False
    approvalReason: str | None = None
    disclaimer: str | None = None
    rawPayload: dict[str, Any] = Field(default_factory=dict)


class OrchestrationStepOut(BaseModel):
    id: str
    departmentId: str
    agentId: str
    agentName: str
    taskDescription: str
    dependsOn: list[str] = Field(default_factory=list)
    status: Literal["queued", "running", "awaiting_approval", "completed", "failed"]
    outputSummary: str
    metrics: list[ExecutionMetric] = Field(default_factory=list)
    sharedContextKeys: list[str] = Field(default_factory=list)


class OrchestrateResponse(BaseModel):
    id: str
    objective: str
    status: Literal["running", "awaiting_approval", "completed", "failed"]
    consolidatedSummary: str
    steps: list[OrchestrationStepOut]
    strategicPlan: list[str]
    estimatedImpact: str
    chartBreakdown: list[ChartPoint] | None = None
    graphEngine: str = "GROWNEXA-LangGraph-DAG-v1"
