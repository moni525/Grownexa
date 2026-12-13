import React, { useState } from 'react';
import {
  Cpu,
  Globe2,
  RefreshCw,
  Save,
  User,
} from 'lucide-react';
import { GLOBAL_LANGUAGES } from '../data/linguaCatalog';
import { useGrownexa } from '../context/grownexaStore';
import { getAgentProvider } from '../services/agentIntegration/agentRegistry';
import type { OrganizationProfile } from '../types/domain';
import { saveSettingsWithSync } from '../utils/settingsUpdater';
import { ErrorState, SuccessBanner } from '../components/ui/StateFeedback';

export const SettingsPage: React.FC = () => {
  const {
    user,
    organization,
    agentMode,
    gatewayHealth,
    refreshGatewayHealth,
    setAgentMode,
    updateUserProfile,
    updateOrganization,
    updateLanguagePreference,
    resetDemoState,
  } = useGrownexa();
  const isOrgAdmin = !user || user.role === 'Owner' || user.role === 'Admin';

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle ?? '');
  const [orgName, setOrgName] = useState(organization.name);
  const [currency, setCurrency] = useState(organization.currency);
  const [languageTag, setLanguageTag] = useState(organization.languageTag);
  const [plan, setPlan] = useState<OrganizationProfile['plan']>(organization.plan);

  const [saving, setSaving] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<string | null>(null);
  const [checkingGateway, setCheckingGateway] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);

    try {
      const synced = await saveSettingsWithSync(
        {
          fullName,
          jobTitle,
          orgName,
          currency,
          languageTag,
          plan,
        },
        { updateUserProfile, updateOrganization, updateLanguagePreference },
        { userRole: user?.role },
      );
      setSavedMsg(
        isOrgAdmin
          ? `Profile, organization, and language (${synced.languageName} [${synced.languageTag}]) saved.`
          : `Personal profile and interface language (${synced.languageName} [${synced.languageTag}]) saved.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const checkProviderHealth = async () => {
    setCheckingGateway(true);
    setGatewayStatus(null);
    await refreshGatewayHealth();
    const provider = getAgentProvider(agentMode);
    const health = await provider.healthCheck();
    setGatewayStatus(
      `${health.reachable ? 'Connected' : 'Offline / Fallback'}: ${health.detail}`,
    );
    setCheckingGateway(false);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1
          className="text-2xl font-bold text-white tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Settings, Profile & AI Adapter
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Manage your user profile, organization preferences, and the replaceable AI agent
          integration layer.
        </p>
      </div>

      {error && <ErrorState title="Settings Save Failed" message={error} />}
      {savedMsg && <SuccessBanner message={savedMsg} onDismiss={() => setSavedMsg(null)} />}

      <form onSubmit={handleSave} className="space-y-6">
        {/* User Profile */}
        <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <User className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">User Profile</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Job Title</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Organization & Localization */}
        <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <Globe2 className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">
              Organization & Regional Preferences
            </h2>
          </div>
          {!isOrgAdmin && (
            <p className="text-[11px] text-amber-300/90">
              Organization name, currency, and billing plan require Owner or Admin role. Your personal interface language preference can still be updated below.
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Organization Name</label>
              <input
                type="text"
                value={orgName}
                disabled={!isOrgAdmin}
                onChange={(e) => setOrgName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none disabled:opacity-55"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Subscription Tier</label>
              <select
                value={plan}
                disabled={!isOrgAdmin}
                onChange={(e) => setPlan(e.target.value as OrganizationProfile['plan'])}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none disabled:opacity-55"
              >
                <option value="Starter">Starter</option>
                <option value="Growth">Growth</option>
                <option value="Enterprise">Enterprise</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Default Currency</label>
              <select
                value={currency}
                disabled={!isOrgAdmin}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none disabled:opacity-55"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="INR">INR (₹)</option>
                <option value="SGD">SGD (S$)</option>
                <option value="AED">AED</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">
                Interface Language (Synced with Lingua)
              </label>
              <select
                value={languageTag}
                onChange={(e) => setLanguageTag(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              >
                {GLOBAL_LANGUAGES.map((lang) => (
                  <option key={lang.bcp47} value={lang.bcp47}>
                    {lang.englishName} — {lang.nativeName} ({lang.bcp47})
                    {lang.uiTranslated ? ' • UI Translated' : ' • Metadata'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60 transition"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving Settings...' : 'Save Profile & Organization Settings'}
          </button>
        </div>
      </form>

      {/* Replaceable AI Agent Adapter */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">
              Replaceable AI Agent Integration Layer
            </h2>
          </div>
          <button
            type="button"
            onClick={resetDemoState}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1 text-[11px] text-slate-300 hover:text-white"
          >
            <RefreshCw className="h-3 w-3" />
            Reset Demo Data
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setAgentMode('mock')}
            className={`rounded-xl border p-4 text-left transition ${
              agentMode === 'mock'
                ? 'border-cyan-400 bg-cyan-500/10'
                : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            <p className="text-xs font-semibold text-white">MockAgentAdapter (Default)</p>
            <p className="mt-1 text-[11px] text-slate-400">
              Deterministic dataset-grounded + structured mock responses for independent testing.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setAgentMode('remote')}
            className={`rounded-xl border p-4 text-left transition ${
              agentMode === 'remote'
                ? gatewayHealth?.upstreamReachable
                  ? 'border-emerald-400 bg-emerald-500/10'
                  : 'border-amber-400 bg-amber-500/10'
                : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-white">
                RemoteHttpAgentAdapter (/api/agents)
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  gatewayHealth?.upstreamReachable
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {gatewayHealth?.upstreamReachable ? 'Python ML Live' : 'Offline'}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              {gatewayHealth?.message ??
                'Routes to GROWNEXA Python FastAPI + Scikit-learn engine (ai_engine/:8001) when running.'}
            </p>
          </button>
        </div>

        {/* Live Integration Telemetry Matrix */}
        {gatewayHealth && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <p className="text-slate-400">ML &amp; DAG Engine</p>
              <p className="mt-1 font-semibold text-white truncate">
                {gatewayHealth.mlRuntime ?? 'Local Rule Engine Only'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <p className="text-slate-400">LLM Hybrid Synthesis</p>
              <p className="mt-1 font-semibold text-cyan-300">
                {gatewayHealth.openaiConfigured || gatewayHealth.geminiConfigured
                  ? `${gatewayHealth.openaiConfigured ? 'OpenAI ' : ''}${gatewayHealth.geminiConfigured ? 'Gemini' : ''} Active`
                  : 'Deterministic ML Mode (Keys Unset)'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <p className="text-slate-400">Spec Coverage &amp; Auth</p>
              <p className="mt-1 font-semibold text-white">
                {gatewayHealth.registeredSpecs || 48} Specs • Key:{' '}
                {gatewayHealth.apiKeyConfigured ? 'Configured' : 'Open Dev'}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={checkingGateway}
            onClick={checkProviderHealth}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-cyan-300 hover:border-cyan-500/40"
          >
            {checkingGateway ? 'Checking Adapter...' : 'Verify Active Adapter Health'}
          </button>
          {gatewayStatus && (
            <span className="text-xs text-slate-300 font-mono">{gatewayStatus}</span>
          )}
        </div>
      </div>
    </div>
  );
};
