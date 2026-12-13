from __future__ import annotations

import os
import time
import uuid
from typing import Any

from ml_processors import (
    _to_numeric_series,
    build_dataframe,
    compute_category_breakdown,
    identify_columns,
    pick_primary_category,
    pick_primary_metric,
    run_anomaly_detection,
    run_nlp_text_analysis,
    run_segmentation_clustering,
    run_time_series_forecast,
)
from models import (
    ExecuteAgentRequest,
    ExecuteAgentResponse,
    ExecutionMetric,
    StructuredFinding,
)

HUMAN_OVERSIGHT_DEPARTMENTS = {"hr", "legal-compliance"}
HUMAN_OVERSIGHT_AGENTS = {
    "fin-fraud",
    "fin-tax",
    "fin-automation",
    "proc-po-auto",
    "proc-negotiation",
    "sales-negotiation",
    "it-incident",
    "gen-execution",
    "lang-qa",
}

DEPARTMENT_OVERSIGHT_REASONS = {
    "hr": "Sensitive employment, hiring, burnout, and performance outputs enforce mandatory human oversight and fairness checks.",
    "legal-compliance": "Legal outputs are AI-generated assistance only and require qualified legal professional review before action.",
}


def get_llm_provider_status() -> dict[str, Any]:
    openai_key = bool(os.getenv("OPENAI_API_KEY", "").strip())
    gemini_key = bool(os.getenv("GEMINI_API_KEY", "").strip())
    return {
        "mlRuntime": "Python 3.12 + FastAPI + Pandas + NumPy + Scikit-learn",
        "orchestrator": "GROWNEXA LangGraph-Compatible DAG Engine",
        "openaiConfigured": openai_key,
        "geminiConfigured": gemini_key,
        "activeMode": "LLM + ML Hybrid" if (openai_key or gemini_key) else "Deterministic ML + NLP Engine",
    }


def _safe_float(val: Any, default: float) -> float:
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def execute_specialized_agent(
    req: ExecuteAgentRequest,
    shared_context: dict[str, Any] | None = None,
) -> ExecuteAgentResponse:
    t0 = time.perf_counter()
    df = build_dataframe(req.datasetProfile)
    has_data = not df.empty

    requires_approval = (
        req.departmentId in HUMAN_OVERSIGHT_DEPARTMENTS
        or req.agentId in HUMAN_OVERSIGHT_AGENTS
    )
    approval_reason = DEPARTMENT_OVERSIGHT_REASONS.get(
        req.departmentId,
        "Consequential financial, procurement, security, or external action requires human sign-off."
        if requires_approval
        else None,
    )

    disclaimer = (
        "AI-Generated Legal Assistance: Output is for structured preparation only and requires qualified legal professional review."
        if req.departmentId == "legal-compliance"
        else "Human Oversight & Fairness Check: Employment, hiring, and workforce recommendations require human approval."
        if req.departmentId == "hr"
        else "ML Engine Output: Computed via Python Pandas, NumPy, and Scikit-learn on your attached dataset."
        if has_data
        else "Parameter Modeling Output: Attach a CSV/XLSX/JSON/PDF/DOCX dataset for record-level ML inference."
    )

    metrics: list[ExecutionMetric] = []
    findings: list[StructuredFinding] = []
    recommendations: list[str] = []
    risks: list[str] = []
    chart_title: str | None = None
    chart_breakdown = None
    ml_payload: dict[str, Any] = {}

    if has_data:
        cols = identify_columns(df)
        primary_metric = pick_primary_metric(cols["numeric"])
        primary_cat = pick_primary_category(cols["categorical"])
        chart_breakdown = compute_category_breakdown(df, primary_cat, primary_metric)
        if chart_breakdown:
            chart_title = f"{primary_metric or 'Records'} by {primary_cat or 'Segment'}"

        forecast = (
            run_time_series_forecast(df, primary_metric, periods=3)
            if primary_metric
            else None
        )
        anomalies = run_anomaly_detection(df, cols["numeric"])
        clusters = run_segmentation_clustering(df, cols["numeric"], k=3)
        nlp = run_nlp_text_analysis(df, cols["text"])

        ml_payload = {
            "rowsAnalyzed": len(df),
            "columnsDetected": cols,
            "forecast": forecast,
            "anomalies": anomalies,
            "clusters": clusters,
            "nlp": nlp,
        }

        if primary_metric:
            series = _to_numeric_series(df[primary_metric]).dropna()
            total_val = float(series.sum())
            mean_val = float(series.mean()) if len(series) > 0 else 0.0
            metrics.append(
                ExecutionMetric(
                    label=f"Sum({primary_metric})",
                    value=f"{total_val:,.2f}",
                    delta=f"{len(df)} rows",
                    tone="positive",
                )
            )
            metrics.append(
                ExecutionMetric(
                    label=f"Mean({primary_metric})",
                    value=f"{mean_val:,.2f}",
                    delta=f"R² {forecast['r2']}" if forecast else None,
                    tone="neutral",
                )
            )
        else:
            metrics.append(
                ExecutionMetric(
                    label="Records Analyzed",
                    value=str(len(df)),
                    tone="positive",
                )
            )

        # Department-specific ML metrics & findings
        if req.departmentId == "finance":
            if forecast:
                metrics.append(
                    ExecutionMetric(
                        label="Next-Period ML Forecast",
                        value=f"{forecast['forecasts'][0]:,.2f}",
                        delta=f"{forecast['trend_pct']:+.1f}% trend",
                        tone="positive" if forecast["trend_pct"] >= 0 else "warning",
                    )
                )
                findings.append(
                    StructuredFinding(
                        category="Time-Series Forecast (LinearRegression)",
                        finding=f"Projected next 3 periods for {primary_metric}: {forecast['forecasts']} (slope {forecast['slope']}, R²={forecast['r2']}).",
                        impact="High",
                    )
                )
            metrics.append(
                ExecutionMetric(
                    label="Anomalies (IsolationForest)",
                    value=str(anomalies["anomaly_count"]),
                    delta=f"{anomalies['anomaly_rate_pct']}% rate",
                    tone="warning" if anomalies["anomaly_count"] > 0 else "positive",
                )
            )
            findings.append(
                StructuredFinding(
                    category="Anomaly & Fraud Scan",
                    finding=f"{anomalies['method']} flagged {anomalies['anomaly_count']} outlier records (rows {anomalies['flagged_indices'][:5]}).",
                    impact="High" if anomalies["anomaly_count"] > 0 else "Low",
                )
            )
            recommendations.extend(
                [
                    f"Audit the {anomalies['anomaly_count']} IsolationForest-flagged records before period close.",
                    "Use the 3-period LinearRegression baseline to stress-test cash buffers and budget allocations.",
                ]
            )

        elif req.departmentId in {"marketing", "sales"}:
            if clusters["clusters"]:
                top_seg = clusters["clusters"][0]
                metrics.append(
                    ExecutionMetric(
                        label="Top KMeans Cluster",
                        value=f"{top_seg['count']} records",
                        delta=f"avg {top_seg['mean_primary']:,.1f}",
                        tone="positive",
                    )
                )
                findings.append(
                    StructuredFinding(
                        category="KMeans Segmentation",
                        finding=f"Clustered dataset into {len(clusters['clusters'])} behavioral tiers; {top_seg['cluster']} averages {top_seg['mean_primary']:,.2f} on {clusters['primary_col']}.",
                        impact="High",
                    )
                )
            if forecast:
                findings.append(
                    StructuredFinding(
                        category="Pipeline / Conversion Trajectory",
                        finding=f"{forecast['method']} shows a {forecast['trend_pct']:+.2f}% trajectory across {len(df)} records.",
                        impact="Medium",
                    )
                )
            recommendations.extend(
                [
                    "Reallocate budget and outreach prioritization toward the top-performing KMeans segment.",
                    "Automate follow-ups for high-scoring records in Workflow Studio.",
                ]
            )

        elif req.departmentId in {"customer-service", "hr", "legal-compliance"}:
            if nlp["top_terms"]:
                metrics.append(
                    ExecutionMetric(
                        label="NLP Sentiment Index",
                        value=f"{nlp['sentiment_score']:+.2f}",
                        delta=f"{nlp['positive_pct']}% pos / {nlp['negative_pct']}% neg",
                        tone="positive" if nlp["sentiment_score"] >= 0 else "warning",
                    )
                )
                findings.append(
                    StructuredFinding(
                        category="TF-IDF Topic & Sentiment Extraction",
                        finding=f"Top extracted TF-IDF terms: {', '.join(nlp['top_terms'])}. Positive: {nlp['positive_pct']}%, Negative: {nlp['negative_pct']}%.",
                        impact="High",
                    )
                )
            else:
                metrics.append(
                    ExecutionMetric(
                        label="Anomaly / Risk Outliers",
                        value=str(anomalies["anomaly_count"]),
                        tone="warning" if anomalies["anomaly_count"] > 0 else "positive",
                    )
                )
                findings.append(
                    StructuredFinding(
                        category="Workforce / Policy Risk Scan",
                        finding=f"{anomalies['method']} identified {anomalies['anomaly_count']} variance outliers across {len(df)} records.",
                        impact="Medium",
                    )
                )
            recommendations.extend(
                [
                    "Route flagged high-risk or negative-sentiment cases for human specialist review.",
                    "Standardize recurring themes into playbooks and policy updates.",
                ]
            )

        else:
            # Procurement, Operations, IT Support, General Business
            metrics.append(
                ExecutionMetric(
                    label="Operational Outliers",
                    value=str(anomalies["anomaly_count"]),
                    delta=anomalies["method"],
                    tone="warning" if anomalies["anomaly_count"] > 0 else "positive",
                )
            )
            if forecast:
                findings.append(
                    StructuredFinding(
                        category="Demand / Throughput Trend",
                        finding=f"{forecast['method']} forecast for {primary_metric}: {forecast['forecasts']} ({forecast['trend_pct']:+.1f}% per step).",
                        impact="High",
                    )
                )
            findings.append(
                StructuredFinding(
                    category="Outlier & Bottleneck Detection",
                    finding=f"Detected {anomalies['anomaly_count']} anomalous records ({anomalies['anomaly_rate_pct']}%) across numeric KPIs.",
                    impact="Medium",
                )
            )
            recommendations.extend(
                [
                    "Address outlier records (lead-time spikes, cost overruns, or SLA breaches) first.",
                    "Connect downstream departments in the Multi-Agent Orchestrator to automate mitigation.",
                ]
            )

        if shared_context:
            findings.append(
                StructuredFinding(
                    category="Cross-Agent Shared Context",
                    finding=f"Consumed upstream intelligence from {len(shared_context)} peer department(s): {', '.join(shared_context.keys())}.",
                    impact="Medium",
                )
            )

        risks.append(
            f"ML checks executed on {len(df)} records ({req.datasetProfile.datasetName or req.datasetName or 'Uploaded Dataset'})."
        )
        if requires_approval and approval_reason:
            risks.append(approval_reason)

        summary = (
            f"[PYTHON ML ENGINE] {req.agentId} processed {len(df)} records from "
            f"\"{req.datasetProfile.datasetName or req.datasetName or 'Dataset'}\" using Pandas & Scikit-learn."
        )
        confidence = 0.94
    else:
        # Parameter-only specialized domain calculation
        rev = _safe_float(req.inputs.get("monthlyRevenue") or req.inputs.get("totalBudget") or req.inputs.get("currentAov"), 85000.0)
        burn = _safe_float(req.inputs.get("monthlyBurn"), rev * 0.72)
        target_growth = _safe_float(req.inputs.get("growthTarget"), 20.0)
        projected = round(rev * (1 + target_growth / 100.0), 2)
        margin = round(((rev - burn) / max(1.0, rev)) * 100.0, 1)

        metrics = [
            ExecutionMetric(label="Baseline Scope", value=f"${rev:,.0f}", tone="neutral"),
            ExecutionMetric(label="Target Projection", value=f"${projected:,.0f}", delta=f"+{target_growth:.0f}%", tone="positive"),
            ExecutionMetric(label="Operating Margin Est.", value=f"{margin}%", tone="positive" if margin >= 15 else "warning"),
        ]
        findings = [
            StructuredFinding(
                category="Domain Parameter Model",
                finding=f"Modeled {req.departmentId} scenario for agent {req.agentId} with baseline ${rev:,.0f} and target growth {target_growth:.1f}%.",
                impact="High",
            )
        ]
        recommendations = [
            f"Attach a CSV, XLSX, JSON, PDF, or DOCX dataset to unlock Scikit-learn forecasting and IsolationForest anomaly detection for {req.agentId}.",
            "Proceed to Multi-Agent Orchestration to combine findings across all 10 departments.",
        ]
        risks = [
            "No dataset attached: metrics reflect structured parameter modeling only.",
            *( [approval_reason] if requires_approval and approval_reason else [] ),
        ]
        summary = f"[PYTHON ENGINE - PARAMETERS] {req.agentId} modeled {req.departmentId} targets without an attached dataset."
        confidence = 0.82

    duration_ms = max(25, int((time.perf_counter() - t0) * 1000))
    return ExecuteAgentResponse(
        executionId=f"exec-py-{uuid.uuid4().hex[:10]}",
        agentId=req.agentId,
        departmentId=req.departmentId,
        status="pending_approval" if requires_approval else "completed",
        summary=summary,
        confidenceScore=confidence,
        durationMs=duration_ms,
        providerLabel="GROWNEXA Python FastAPI + Scikit-learn Engine",
        metrics=metrics,
        chartTitle=chart_title,
        chartBreakdown=chart_breakdown,
        structuredFindings=findings,
        recommendations=recommendations,
        risksAndChecks=risks,
        requiresApproval=requires_approval,
        approvalReason=approval_reason,
        disclaimer=disclaimer,
        rawPayload={
            "ml": ml_payload,
            "llmStatus": get_llm_provider_status(),
            "inputs": req.inputs,
        },
    )
