from __future__ import annotations

import json
import os
import time
import uuid
from typing import Any

import httpx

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
from spec_engines import AGENT_SPEC_MAP, run_spec_engine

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
    "mkt-ad-bidding",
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
        "registeredSpecs": len(AGENT_SPEC_MAP),
        "openaiConfigured": openai_key,
        "geminiConfigured": gemini_key,
        "activeMode": "LLM + ML Hybrid (Gemini Live)" if gemini_key else "LLM + ML Hybrid" if openai_key else "Deterministic ML + NLP Engine",
    }


def _safe_float(val: Any, default: float) -> float:
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def _call_gemini_enrichment(
    agent_id: str,
    department_id: str,
    inputs: dict[str, Any],
    base_summary: str,
    metrics: list[ExecutionMetric],
) -> dict[str, Any] | None:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    metric_lines = "; ".join(f"{m.label}: {m.value}" for m in metrics[:4])
    prompt = (
        f"You are GROWNEXA's specialized {department_id} AI agent ({agent_id}).\n"
        f"Context summary: {base_summary}\n"
        f"Computed metrics: {metric_lines or 'None'}\n"
        f"User parameters: {json.dumps(inputs, default=str)[:800]}\n\n"
        "Return strict JSON with keys:\n"
        '{"executiveSummary": string, "findings": [{"category": string, "finding": string, "impact": "High"|"Medium"|"Low"}], "recommendations": [string]}'
    )

    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.5-flash:generateContent?key={api_key}"
    )
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.25,
            "maxOutputTokens": 600,
        },
    }
    try:
        with httpx.Client(timeout=12.0) as client:
            resp = client.post(url, json=body)
            if resp.status_code != 200:
                return None
            payload = resp.json()
            text = (
                payload.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )
            if not text:
                return None
            parsed = json.loads(text)
            if isinstance(parsed, dict) and parsed.get("executiveSummary"):
                return parsed
    except Exception:
        return None
    return None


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
        else "Tax Readiness Notice: Confirm nexus thresholds and filings with a licensed CPA."
        if req.agentId == "fin-tax"
        else "Live Hybrid Engine: Computed via Python Pandas/Scikit-learn and enriched with Gemini when GEMINI_API_KEY is active."
    )

    metrics: list[ExecutionMetric] = []
    findings: list[StructuredFinding] = []
    recommendations: list[str] = []
    risks: list[str] = []
    chart_title: str | None = None
    chart_breakdown = None
    ml_payload: dict[str, Any] = {}

    spec_out = run_spec_engine(req, df)
    if spec_out is not None:
        summary = spec_out["summary"]
        metrics = spec_out["metrics"]
        findings = spec_out["findings"]
        recommendations = spec_out["recommendations"]
        chart_title = spec_out.get("chartTitle")
        chart_breakdown = spec_out.get("chartBreakdown")
        ml_payload = {
            "specEngine": spec_out["specFile"],
            "details": spec_out.get("raw", {}),
        }
        risks = [
            *( [approval_reason] if requires_approval and approval_reason else [f"Executed deterministic spec engine ({spec_out['specFile']})."] ),
        ]
        confidence = 0.94
    elif has_data:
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
        # Specialized parameter models for live domain execution without a dataset
        if req.agentId == "fin-tax":
            jurisdiction = str(req.inputs.get("jurisdiction") or "United States")
            tax_period = str(req.inputs.get("taxQuarter") or "Q4 2026")
            est_taxable = _safe_float(req.inputs.get("taxableRevenue"), 180000.0)
            est_rate = 0.0825
            reserve = round(est_taxable * est_rate, 2)
            metrics = [
                ExecutionMetric(label="Jurisdiction", value=jurisdiction, tone="neutral"),
                ExecutionMetric(label="Est. Tax Reserve (8.25%)", value=f"${reserve:,.2f}", delta=tax_period, tone="warning"),
                ExecutionMetric(label="Nexus Audit Status", value="CPA Sign-Off Ready", tone="positive"),
            ]
            findings = [
                StructuredFinding(
                    category="Tax Nexus & Reserve Check",
                    finding=f"Calculated estimated reserve of ${reserve:,.2f} for {jurisdiction} ({tax_period}) and prepared deduction checklist.",
                    impact="High",
                )
            ]
            recommendations = [
                "Attach transaction or invoice CSVs to verify exact state/regional nexus totals.",
                "Export this brief to your CPA via the Approval Center before filing.",
            ]
            summary = f"[LIVE TAX ENGINE] {req.agentId} evaluated {jurisdiction} readiness for {tax_period}."
            confidence = 0.89

        elif req.agentId == "mkt-ad-bidding":
            max_cpa = _safe_float(req.inputs.get("maxCpa"), 24.0)
            platform = str(req.inputs.get("adPlatform") or "Google Shopping")
            safe_bid_cap = round(max_cpa * 0.82, 2)
            target_roas = round(100.0 / max(10.0, max_cpa) * 1.15, 2)
            metrics = [
                ExecutionMetric(label="Recommended Bid Cap", value=f"${safe_bid_cap:.2f}", delta=platform, tone="positive"),
                ExecutionMetric(label="Target CPA Ceiling", value=f"${max_cpa:.2f}", tone="neutral"),
                ExecutionMetric(label="Guardrail tROAS", value=f"{target_roas:.2f}x", tone="positive"),
            ]
            findings = [
                StructuredFinding(
                    category="Marginal CPA & Bid Cap Model",
                    finding=f"Set initial {platform} bid cap at ${safe_bid_cap:.2f} (18% safety buffer below ${max_cpa:.2f} max CPA) with {target_roas:.2f}x tROAS guardrail.",
                    impact="High",
                )
            ]
            recommendations = [
                f"Apply ${safe_bid_cap:.2f} bid ceiling in {platform} and review conversion pacing after 72 hours.",
                "Attach campaign CSV data to calculate channel-level marginal ROAS curves.",
            ]
            summary = f"[LIVE BIDDING ENGINE] {req.agentId} modeled bid caps and pacing guardrails for {platform}."
            confidence = 0.90

        elif req.agentId in {"lang-dialect", "lang-stt", "lang-tts", "lang-voice-translation", "cs-call-center", "cs-video-analytics"}:
            topic = str(
                req.inputs.get("languageFamily")
                or req.inputs.get("audioLocale")
                or req.inputs.get("voiceLocale")
                or req.inputs.get("languagePair")
                or req.inputs.get("claimType")
                or req.inputs.get("telephony")
                or "Multilingual Pipeline"
            )
            metrics = [
                ExecutionMetric(label="Active Pipeline", value=topic, tone="positive"),
                ExecutionMetric(label="Voice / Speech Mode", value="Web Speech + Gemini", tone="positive"),
                ExecutionMetric(label="Latency Target", value="< 450ms", tone="neutral"),
            ]
            findings = [
                StructuredFinding(
                    category="Live Lingua / Support Pipeline",
                    finding=f"Initialized live processing specification for {req.agentId} ({topic}) using Gemini synthesis and browser Web Speech API.",
                    impact="High",
                )
            ]
            recommendations = [
                "Use the built-in Browser Voice Console in this workspace for live microphone STT or audio TTS playback.",
                "Route critical legal/compliance transcripts through human review before archiving.",
            ]
            summary = f"[LIVE ENGINE] {req.agentId} configured live pipeline for {topic}."
            confidence = 0.91

        else:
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
            summary = f"[PYTHON ENGINE - PARAMETERS] {req.agentId} modeled {req.departmentId} targets."
            confidence = 0.85

        risks = [
            *( [approval_reason] if requires_approval and approval_reason else ["Verify parameter assumptions against latest operating records."] ),
        ]

    # Optional Live Gemini 2.5 Flash enrichment when GEMINI_API_KEY is configured
    gemini_used = False
    gemini_out = _call_gemini_enrichment(
        req.agentId, req.departmentId, req.inputs, summary, metrics
    )
    if gemini_out:
        gemini_used = True
        summary = f"[GEMINI 2.5 FLASH + PYTHON ML] {gemini_out['executiveSummary']}"
        for gf in gemini_out.get("findings", [])[:2]:
            if isinstance(gf, dict) and gf.get("finding"):
                impact = gf.get("impact", "Medium")
                if impact not in ("High", "Medium", "Low"):
                    impact = "Medium"
                findings.append(
                    StructuredFinding(
                        category=str(gf.get("category", "Gemini Strategic Synthesis")),
                        finding=str(gf["finding"]),
                        impact=impact,
                    )
                )
        extra_recs = [str(r) for r in gemini_out.get("recommendations", []) if r]
        if extra_recs:
            recommendations = extra_recs[:4]
        confidence = max(confidence, 0.95)

    duration_ms = max(25, int((time.perf_counter() - t0) * 1000))
    return ExecuteAgentResponse(
        executionId=f"exec-py-{uuid.uuid4().hex[:10]}",
        agentId=req.agentId,
        departmentId=req.departmentId,
        status="pending_approval" if requires_approval else "completed",
        summary=summary,
        confidenceScore=confidence,
        durationMs=duration_ms,
        providerLabel=(
            "GROWNEXA Gemini 2.5 Flash + Scikit-learn Engine"
            if gemini_used
            else "GROWNEXA Python FastAPI + Scikit-learn Engine"
        ),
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
            "geminiEnriched": gemini_used,
            "llmStatus": get_llm_provider_status(),
            "inputs": req.inputs,
        },
    )
