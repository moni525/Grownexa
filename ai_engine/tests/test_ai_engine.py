from __future__ import annotations

import io
import sys
from pathlib import Path

from docx import Document as DocxDocument
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from main import app  # noqa: E402

client = TestClient(app)


def test_health_and_providers():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert "Scikit-learn" in body["mlRuntime"]


def test_execute_finance_with_dataset_ml():
    payload = {
        "agentId": "fin-fraud",
        "departmentId": "finance",
        "inputs": {"threshold": 2500},
        "datasetName": "Q4 Ledger",
        "datasetProfile": {
            "datasetName": "Q4 Ledger",
            "rowCount": 8,
            "records": [
                {"channel": "DTC", "revenue": 1200, "cost": 400},
                {"channel": "DTC", "revenue": 1350, "cost": 420},
                {"channel": "B2B", "revenue": 1500, "cost": 450},
                {"channel": "B2B", "revenue": 1620, "cost": 480},
                {"channel": "Retail", "revenue": 1700, "cost": 510},
                {"channel": "Retail", "revenue": 1850, "cost": 540},
                {"channel": "DTC", "revenue": 1900, "cost": 560},
                {"channel": "B2B", "revenue": 42000, "cost": 600},
            ],
        },
    }
    res = client.post("/execute", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["requiresApproval"] is True
    assert data["status"] == "pending_approval"
    assert len(data["structuredFindings"]) >= 2
    assert data["rawPayload"]["ml"]["forecast"]["method"] == "scikit-learn LinearRegression"
    assert data["rawPayload"]["ml"]["anomalies"]["anomaly_count"] >= 1


def test_orchestrate_multi_department_graph():
    payload = {
        "objective": "Increase profitability by 20%",
        "departments": ["finance", "sales", "hr", "general-business"],
        "datasetProfile": {
            "datasetName": "Ops Metrics",
            "rowCount": 5,
            "records": [
                {"segment": "Enterprise", "revenue": 5000, "feedback": "great fast service"},
                {"segment": "SMB", "revenue": 3200, "feedback": "good product smooth"},
                {"segment": "Retail", "revenue": 2900, "feedback": "slow delivery issue"},
                {"segment": "Enterprise", "revenue": 5400, "feedback": "excellent support"},
                {"segment": "SMB", "revenue": 3600, "feedback": "happy resolved"},
            ],
        },
    }
    res = client.post("/orchestrate", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "awaiting_approval"  # HR triggers approval gate
    assert len(data["steps"]) == 4
    assert data["steps"][-1]["departmentId"] == "general-business"
    assert len(data["steps"][-1]["dependsOn"]) == 3


def test_parse_docx_document():
    doc = DocxDocument()
    doc.add_heading("Supplier Policy", level=1)
    doc.add_paragraph("All vendors must meet 95% on-time delivery and GDPR compliance.")
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)

    res = client.post(
        "/parse-document",
        files={"file": ("policy.docx", buf.read(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["fileType"] == "DOCX"
    assert data["rowCount"] == 2
    assert "95% on-time delivery" in data["rows"][1]["paragraph_text"]
