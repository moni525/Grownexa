# GROWNEXA — Intelligence That Empowers Business Growth

Enterprise-grade multi-agent AI business growth platform for organizations, startups, and ecommerce operators.

## Architecture

- **Frontend (`src/`)**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts + Framer Motion + React Router + Lucide Icons
- **Backend API (`server/`)**: Modular Express 5 + TypeScript API with `scrypt` password hashing, expiring Bearer session tokens, login rate limiting, tenant-scoped persistence (`server/data/grownexa-db.json`), WebStudio local site hosting (`/sites/:slug`), audit logs, live upstream probing, and a Zod-validated external AI gateway (`AGENT_SERVICE_URL`)
- **Python AI & ML Engine (`ai_engine/`)**: FastAPI microservice with Scikit-learn (`LinearRegression` forecasting, `IsolationForest` anomaly detection, `KMeans` clustering, `TfidfVectorizer` NLP), Pandas, NumPy, 48 `agents/*.md` spec handlers (`spec_engines.py`), optional OpenAI/Gemini narrative synthesis, `pypdf` / `python-docx` document extraction, and a LangGraph-compatible DAG multi-agent orchestrator (`GraphOrchestrator`)
- **Replaceable AI Integration Layer (`src/services/agentIntegration/`)**: Decouples UI from `MockAgentAdapter` (16 deterministic rule-based spec calculators + dataset analytics) and `RemoteHttpAgentAdapter` (auto-connects via `/api/agents/*` when `ai_engine` is live)

## Implemented Modules

- **19+ Core Pages**: Landing, Login/Register, Onboarding, Executive Dashboard, 10-Department Directory, Agent Marketplace (120 agents), Individual Agent Workspaces (including dual-CSV Field Service & Logistics dispatch), Multi-Agent Orchestration Center (with visual DAG collaboration graph), Dataset Management (CSV/XLSX/XLS/JSON/PDF/DOCX parsing, cleaning, versioning, RBAC, export), Workflow Automation Studio (drag-and-drop node builder, retry policy, execution logs, Supplier Matching, Bulk Product Listing), Approval Center, Analytics & Executive Reports, WebStudio Builder (drag-and-drop sections, media uploads, responsive previews, live `/sites/:slug` publishing, HTML export), Brand Studio, Website Analytics, GROWNEXA Lingua (249 ISO 3166-1 countries, 70+ living languages, RTL/LTR, locale formatters), Notifications, User Profile, Subscription Management, Admin Governance Console, and Settings.
- **120 Specialized Agents**: 90 Business Agents across 10 departments + 15 WebStudio Design Agents + 15 Lingua Language Agents.

## Running Locally

```bash
npm install
npm run dev
```

`npm run dev` starts the Express API (`:4100`), Vite frontend (`:5173`/`5175`), and Python FastAPI ML Engine (`ai_engine` on `:8001`, if `%LOCALAPPDATA%\grownexa-ai-venv` is installed). To set up the Python engine manually:

```bash
py -3.12 -m venv %LOCALAPPDATA%\grownexa-ai-venv
%LOCALAPPDATA%\grownexa-ai-venv\Scripts\pip install -r ai_engine/requirements.txt
npm run dev:ai
```

- Frontend: `http://localhost:5175`
- Backend API: `http://localhost:4100`
- Python AI Engine: `http://127.0.0.1:8001`

## Running Tests & Production Build

```bash
npm run lint
npm test
npm run test:ai
npm run build
```

## Production / Docker & Vercel

### Vercel (Frontend + Express API + Python FastAPI AI Engine)
1. **Primary App (`Root Directory: .`)**: Uses [vercel.json](vercel.json) + [api/index.ts](api/index.ts) to serve the Vite React app and Express API (`/api/*`, `/sites/*`).
2. **Python ML Engine (`Root Directory: ai_engine`)**: Uses [ai_engine/vercel.json](ai_engine/vercel.json) + `ai_engine/main.py` (`FastAPI` on Python Fluid Compute).
3. Copy the deployed AI Engine URL into `AGENT_SERVICE_URL` in the Primary App's Vercel Environment Variables.

### Docker Compose
```bash
docker compose up --build
```
