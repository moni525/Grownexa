from __future__ import annotations

import os
from pathlib import Path
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware


def _load_env_file() -> None:
    for candidate in (Path.cwd() / ".env", Path(__file__).resolve().parent.parent / ".env"):
        if candidate.is_file():
            for raw_line in candidate.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                key = k.strip()
                val = v.strip().strip('"').strip("'")
                if key and val:
                    os.environ.setdefault(key, val)
            break


_load_env_file()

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


def verify_service_api_key(
    x_api_key: str | None = Header(default=None),
    authorization: str | None = Header(default=None),
) -> None:
    expected = os.getenv("AGENT_SERVICE_API_KEY", "").strip()
    if not expected:
        return
    bearer = authorization[7:].strip() if authorization and authorization.startswith("Bearer ") else ""
    if x_api_key != expected and bearer != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid AGENT_SERVICE_API_KEY.",
        )


@app.get("/")
def root():
    return {"ok": True, "service": "GROWNEXA Intelligence Engine", **get_llm_provider_status()}


@app.get("/health")
def health():
    return {"ok": True, **get_llm_provider_status()}


@app.get("/providers")
def providers():
    return get_llm_provider_status()


@app.post("/execute", response_model=ExecuteAgentResponse, dependencies=[Depends(verify_service_api_key)])
def execute_agent(req: ExecuteAgentRequest):
    return execute_specialized_agent(req)


@app.post("/orchestrate", response_model=OrchestrateResponse, dependencies=[Depends(verify_service_api_key)])
def orchestrate(req: OrchestrateRequest):
    return orchestrator.run(req)


@app.post("/parse-document", dependencies=[Depends(verify_service_api_key)])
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
