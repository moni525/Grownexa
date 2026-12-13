import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Network,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BUSINESS_AGENT_COUNT, SPECIALIZED_AGENTS } from '../data/agents';
import { DEPARTMENTS } from '../data/departments';
import { useGrownexa } from '../context/grownexaStore';
import { BrandLogo } from '../components/ui/BrandLogo';
import { StatusBadge } from '../components/ui/StatusBadge';

export const LandingPage: React.FC = () => {
  const {
    enterDemoWorkspace,
    isAuthenticated,
    backendOnline,
    gatewayHealth,
  } = useGrownexa();
  const navigate = useNavigate();
  const [selectedDeptId, setSelectedDeptId] = useState(DEPARTMENTS[0].id);

  const selectedDept =
    DEPARTMENTS.find((d) => d.id === selectedDeptId) ?? DEPARTMENTS[0];
  const deptAgents = SPECIALIZED_AGENTS.filter(
    (a) => a.departmentId === selectedDept.id,
  );

  const handleDemoLaunch = async () => {
    await enterDemoWorkspace();
    navigate('/app/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#050814] text-slate-100 bg-grid-pattern">
      {/* Ambient Radial Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-blue-600/15 blur-[120px]" />
        <div className="absolute top-1/3 right-1/5 h-96 w-96 rounded-full bg-violet-600/15 blur-[130px]" />
      </div>

      {/* Top Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#050814]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-3.5">
          <BrandLogo size="md" />
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-300">
            <a href="#departments" className="hover:text-cyan-300 transition">
              10 Departments
            </a>
            <a href="#architecture" className="hover:text-cyan-300 transition">
              Architecture
            </a>
            <a href="#foundation-scope" className="hover:text-cyan-300 transition">
              Foundation Scope
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/app/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 transition"
              >
                Open Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 transition"
                >
                  Sign In
                </Link>
                <button
                  type="button"
                  onClick={handleDemoLaunch}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 transition"
                >
                  Launch Demo
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6 pt-16 pb-20 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-medium text-cyan-300 mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            <span>GROWNEXA Foundation Release • 10 AI Departments • {BUSINESS_AGENT_COUNT} Business + {SPECIALIZED_AGENTS.length} Total Workspaces</span>
          </div>

          <h1
            className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Intelligence That Empowers{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-violet-400 bg-clip-text text-transparent">
              Business Growth
            </span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-300/90 leading-relaxed max-w-2xl mx-auto">
            An enterprise-grade multi-agent operating system for small businesses and
            ecommerce founders. Coordinate specialized AI agents across 10 departments with
            real dataset profiling, human-in-the-loop approvals, and a replaceable AI service gateway.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={handleDemoLaunch}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-xl shadow-blue-600/30 hover:brightness-110 transition"
            >
              Explore Interactive Demo Workspace
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-6 py-3 text-sm font-semibold text-slate-200 hover:border-cyan-500/50 transition"
            >
              Create Organization Account
            </Link>
          </div>
        </div>

        {/* Interactive Hero Command Preview */}
        <div className="mt-14 glass-panel rounded-3xl p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
              <span className="text-xs font-semibold text-white">
                GROWNEXA Intelligence Architecture (Foundation Preview)
              </span>
            </div>
            <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-medium text-cyan-300">
              Clearly Labelled Demo Metrics • Replaceable Agent Layer
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: Building2,
                title: '10 AI Departments',
                value: `${SPECIALIZED_AGENTS.length} Agents`,
                desc: 'Finance, HR, Procurement, Sales, Marketing, IT, CS, Ops, Legal & General Business.',
              },
              {
                icon: Network,
                title: 'Central Orchestrator',
                value: 'Cross-Dept DAG',
                desc: 'Synthesizes profitability & growth plans with explicit approval gates.',
              },
              {
                icon: Database,
                title: 'Dataset Intelligence',
                value: 'CSV / JSON / Schema',
                desc: 'Client-side column profiling, missing/duplicate scan & agent mapping.',
              },
              {
                icon: ShieldCheck,
                title: 'Human Oversight',
                value: 'Approval Center',
                desc: 'Mandatory human review for financial, employment, legal & PO actions.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-800/90 bg-slate-950/60 p-4"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="h-5 w-5 text-cyan-400" />
                    <span className="font-mono text-xs font-semibold text-violet-300">
                      {item.value}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10 Departments Explorer */}
      <section id="departments" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
              Complete Department Directory
            </p>
            <h2
              className="mt-1 text-2xl sm:text-3xl font-bold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Every Specialized Agent, Organized by Business Function
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            Select a department to inspect its specialized agent workspaces
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-6">
          {DEPARTMENTS.map((dept) => {
            const active = dept.id === selectedDept.id;
            const count = SPECIALIZED_AGENTS.filter(
              (a) => a.departmentId === dept.id,
            ).length;
            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => setSelectedDeptId(dept.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-cyan-400/60 bg-gradient-to-br from-blue-600/25 to-violet-600/20 text-white shadow-lg shadow-blue-900/30'
                    : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <p className="text-xs font-semibold truncate">{dept.shortName}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{count} Agents</p>
              </button>
            );
          })}
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-800">
            <div>
              <h3 className="text-lg font-bold text-white">{selectedDept.name}</h3>
              <p className="mt-1 text-xs text-slate-300">{selectedDept.description}</p>
            </div>
            <button
              type="button"
              onClick={handleDemoLaunch}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 transition"
            >
              Open in Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {deptAgents.map((agent) => (
              <div
                key={agent.id}
                className="rounded-xl border border-slate-800/90 bg-slate-900/55 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-white">{agent.name}</p>
                  <StatusBadge status={agent.status} />
                </div>
                <p className="mt-1 text-[11px] text-cyan-300/90">{agent.role}</p>
                <p className="mt-1.5 text-[11px] text-slate-400 leading-relaxed">
                  {agent.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture & Foundation Transparency */}
      <section id="architecture" className="mx-auto max-w-7xl px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card rounded-2xl p-6">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider">
              <Cpu className="h-4 w-4" />
              Replaceable AI Service Boundary
            </div>
            <h3 className="mt-2 text-xl font-bold text-white">
              Decoupled from Unfinished Agent Providers
            </h3>
            <p className="mt-2 text-xs text-slate-300 leading-relaxed">
              GROWNEXA separates React UI, domain state, dataset profiling, and Express REST
              routes from the AI agent execution engine via an explicit{' '}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-cyan-300">
                IAgentProvider
              </code>{' '}
              contract and backend{' '}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-cyan-300">
                AGENT_SERVICE_URL
              </code>{' '}
              gateway.
            </p>
            <ul className="mt-4 space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Works immediately offline with 16 deterministic Rule-Based Spec Calculators + MockAgentAdapter.
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Connects automatically to Python FastAPI + Scikit-learn ML &amp; DAG Engine (`ai_engine` :8001).
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                Status right now:{' '}
                <span className="font-mono text-cyan-300">
                  {gatewayHealth?.upstreamReachable
                    ? `Live Python ML Engine (${gatewayHealth.activeMode})`
                    : backendOnline
                      ? 'Express API Online (Local Rule/Mock Active)'
                      : 'Standalone Browser Sandbox'}
                </span>
              </li>
            </ul>
          </div>

          <div id="foundation-scope" className="glass-card rounded-2xl p-6">
            <div className="flex items-center gap-2 text-violet-400 text-xs font-semibold uppercase tracking-wider">
              <Layers className="h-4 w-4" />
              Transparent Foundation Scope
            </div>
            <h3 className="mt-2 text-xl font-bold text-white">
              Implemented Now vs. Planned Master Roadmap
            </h3>
            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-900/70 p-3 border border-slate-800">
                <div>
                  <p className="font-semibold text-white">19 Core Pages, {SPECIALIZED_AGENTS.length} Agent Workspaces, Dataset Profiling & Ecommerce Pipelines</p>
                  <p className="text-slate-400 mt-0.5">CSV/XLSX/JSON parsing, cleaning, Supplier Matching, Bulk Product Listing, WebStudio, Brand Studio, Lingua, Admin & Auth.</p>
                </div>
                <StatusBadge status="Live" />
              </div>
              <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-900/70 p-3 border border-slate-800">
                <div>
                  <p className="font-semibold text-white">Python FastAPI + Scikit-learn ML &amp; Spec Engines</p>
                  <p className="text-slate-400 mt-0.5">LinearRegression forecasting, IsolationForest anomaly scans, KMeans segmentation, TF-IDF, Graph DAG orchestrator, and 48 reference spec calculators.</p>
                </div>
                <StatusBadge status={gatewayHealth?.upstreamReachable ? 'Live' : 'Demo'} />
              </div>
              <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-900/70 p-3 border border-slate-800">
                <div>
                  <p className="font-semibold text-white">External Cloud LLM Keys, Live Billing &amp; Custom DNS</p>
                  <p className="text-slate-400 mt-0.5">Optional OPENAI_API_KEY / GEMINI_API_KEY hybrid prose synthesis, Stripe checkout, and custom domain registrar credentials.</p>
                </div>
                <StatusBadge
                  status={
                    gatewayHealth?.openaiConfigured || gatewayHealth?.geminiConfigured
                      ? 'Live'
                      : 'Integration Required'
                  }
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-8 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitBranch className="h-3.5 w-3.5 text-cyan-400" />
            <span>GROWNEXA Foundation Architecture</span>
          </div>
          <span>React + Vite + Tailwind CSS + Modular Express Gateway</span>
        </div>
      </footer>
    </div>
  );
};
