# GROWNEXA Python Agent Microservice

Optional FastAPI + Pandas + LangChain microservice implementing the `server/adapters/agentGateway.ts` contract (`POST /execute`, `POST /orchestrate`, `GET /health`) across the reference specs documented in `agents/*.md`.

## Setup

```bash
cd python_agent_service
python -m venv venv
# Windows: venv\Scripts\activate | Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

## Connect to GROWNEXA Backend

Set these environment variables when starting the Node/Express server (`npm run dev`):

- `AGENT_SERVICE_URL=http://localhost:8000`
- `AGENT_SERVICE_API_KEY=<shared-secret>` (optional; enforced on both Node and FastAPI if set)
- `OPENAI_API_KEY=<your-openai-key>` (optional; falls back to Pandas deterministic summary if omitted)
