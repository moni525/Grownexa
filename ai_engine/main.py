from __future__ import annotations

import os
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from agent_logic import execute_specialized_agent, get_llm_provider_status
from graph_orchestrator import GraphOrchestrator
from ml_processors import extract_pdf_or_docx
from models import (
    ExecuteAgentRequest,
    ExecuteAgentResponse,
    OrchestrateRequest,
    OrchestrateResponse,
)

app = FastAPI(
    title="GROWNEXA Intelligence Engine",
    description="Python FastAPI + Scikit-learn + Pandas + Graph Multi-Agent Orchestrator",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

orchestrator = GraphOrchestrator()


@app.get("/health")
def health():
    return {"ok": True, **get_llm_provider_status()}


@app.get("/providers")
def providers():
    return get_llm_provider_status()


@app.post("/execute", response_model=ExecuteAgentResponse)
def execute_agent(req: ExecuteAgentRequest):
    return execute_specialized_agent(req)


@app.post("/orchestrate", response_model=OrchestrateResponse)
def orchestrate(req: OrchestrateRequest):
    return orchestrator.run(req)


@app.post("/parse-document")
async def parse_document(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required.")
    raw = await file.read()
    if len(raw) == 0:
        raise HTTPException(status_code=400, detail="Uploaded document is empty.")
    try:
        return extract_pdf_or_docx(raw, file.filename)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Document parsing error: {exc}") from exc


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("AI_ENGINE_PORT", "8001"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
