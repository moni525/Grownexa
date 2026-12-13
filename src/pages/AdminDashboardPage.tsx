import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Building2,
  FileCheck2,
  Globe2,
  ShieldAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import { SPECIALIZED_AGENTS } from '../data/agents';
import { GLOBAL_LANGUAGES } from '../data/linguaCatalog';
import { useGrownexa } from '../context/grownexaStore';
import { apiService, type AdminOverviewPayload } from '../services/apiClient';
import { ErrorState, LoadingState, SuccessBanner } from '../components/ui/StateFeedback';

export const AdminDashboardPage: React.FC = () => {
  const { user, executionHistory, websites, setDisabledAgentIds } = useGrownexa();
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserPass, setNewUserPass] = useState('AnalystPass123!');
  const [newUserRole, setNewUserRole] = useState<'Admin' | 'Analyst' | 'Viewer'>('Analyst');

  useEffect(() => {
    let active = true;
    apiService
      .getAdminOverview()
      .then((res) => {
        if (active) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleAgent = async (agentId: string, currentlyDisabled: boolean) => {
    try {
      const res = await apiService.toggleAdminAgent(agentId, !currentlyDisabled);
      setData((prev) =>
        prev ? { ...prev, disabledAgentIds: res.disabledAgentIds } : prev,
      );
      setDisabledAgentIds(res.disabledAgentIds);
      setFeedback(`Updated governance toggle for ${agentId}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle agent.');
    }
  };

  const toggleLanguage = async (bcp47: string, currentlyDisabled: boolean) => {
    try {
      const res = await apiService.toggleAdminLanguage(bcp47, !currentlyDisabled);
      setData((prev) =>
        prev ? { ...prev, disabledLanguageTags: res.disabledLanguageTags } : prev,
      );
      setFeedback(`Updated language availability for ${bcp47}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle language.');
    }
  };

  const handleProvisionUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await apiService.provisionAdminUser({
        fullName: newUserName,
        email: newUserEmail,
        password: newUserPass,
        role: newUserRole,
      });
      setData((prev) =>
        prev ? { ...prev, users: [...prev.users, created] } : prev,
      );
      setNewUserName('');
      setNewUserEmail('');
      setFeedback(`Provisioned ${created.email} (${created.role}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to provision user.');
    }
  };

  if (user?.role !== 'Owner' && user?.role !== 'Admin') {
    return (
      <ErrorState
        title="Access Restricted"
        message="Owner or Admin role is required to view system governance and audit logs."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-2xl font-bold text-white tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Admin Governance Console
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Monitor organizations, users, AI agent availability, WebStudio deployments, and security audit logs.
        </p>
      </div>

      {feedback && (
        <SuccessBanner message={feedback} onDismiss={() => setFeedback(null)} />
      )}
      {loading && <LoadingState label="Loading admin telemetry and audit logs..." />}
      {!loading && error && <ErrorState title="Admin Load Error" message={error} />}

      {!loading && data && (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Organizations', value: data.organizations.length, icon: Building2 },
              { label: 'Org Users', value: data.users.length, icon: Users },
              { label: 'Total Agents', value: SPECIALIZED_AGENTS.length, icon: Bot },
              { label: 'Session Executions', value: executionHistory.length, icon: Activity },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="glass-card rounded-2xl p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>{stat.label}</span>
                    <Icon className="h-4 w-4 text-cyan-400" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-white font-mono">{stat.value}</p>
                </div>
              );
            })}
          </div>

          {/* System & Gateway Health */}
          <div className="glass-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-cyan-400" />
              <span className="font-semibold text-white">AI Execution Gateway:</span>
              <span
                className={`font-mono ${
                  data.agentGatewayReachable
                    ? 'text-emerald-300'
                    : data.agentGatewayConfigured
                      ? 'text-amber-300'
                      : 'text-cyan-300'
                }`}
              >
                {data.agentGatewayReachable
                  ? `Live Connected (${data.gatewayHealth?.activeMode ?? 'Python ML Engine'})`
                  : data.agentGatewayConfigured
                    ? 'Configured (Upstream Offline — Run npm run dev:ai)'
                    : 'Not Configured (Local Rule-Based Sandbox)'}
              </span>
            </div>
            <span className="text-slate-400">
              WebStudio Projects: {websites.length} • Disabled Agents: {data.disabledAgentIds.length}
              {data.gatewayHealth?.registeredSpecs ? ` • Specs: ${data.gatewayHealth.registeredSpecs}` : ''}
            </span>
          </div>

          {/* Agent Governance Toggle Sample */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Agent Enable / Disable Registry (Top 8 Consequential Agents)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SPECIALIZED_AGENTS.filter((a) => a.humanOversightRequired)
                .slice(0, 8)
                .map((ag) => {
                  const disabled = data.disabledAgentIds.includes(ag.id);
                  return (
                    <div
                      key={ag.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs"
                    >
                      <span className="text-slate-200 truncate pr-2">{ag.name}</span>
                      <button
                        type="button"
                        onClick={() => toggleAgent(ag.id, disabled)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          disabled
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {disabled ? 'Disabled' : 'Enabled'}
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* WebStudio Deployments & Language Governance */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Globe2 className="h-4 w-4 text-cyan-400" />
                <h2 className="text-sm font-semibold text-white">
                  Language Availability Controls
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GLOBAL_LANGUAGES.slice(0, 8).map((lang) => {
                  const disabled = data.disabledLanguageTags.includes(lang.bcp47);
                  return (
                    <div
                      key={lang.bcp47}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                    >
                      <span className="text-slate-200 truncate pr-2">
                        {lang.englishName} ({lang.bcp47})
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleLanguage(lang.bcp47, disabled)}
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${
                          disabled
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {disabled ? 'Disabled' : 'Active'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleProvisionUser}
              className="glass-card rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-cyan-400" />
                <h2 className="text-sm font-semibold text-white">
                  Provision Organization Member ({data.users.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <input
                  type="text"
                  placeholder="Full Name"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  required
                />
                <input
                  type="email"
                  placeholder="Email address"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  required
                />
                <input
                  type="password"
                  placeholder="Temp Password (8+)"
                  value={newUserPass}
                  onChange={(e) => setNewUserPass(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  required
                />
                <select
                  value={newUserRole}
                  onChange={(e) =>
                    setNewUserRole(e.target.value as 'Admin' | 'Analyst' | 'Viewer')
                  }
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  <option value="Analyst">Analyst</option>
                  <option value="Admin">Admin</option>
                  <option value="Viewer">Viewer</option>
                </select>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
              >
                Add Team Member
              </button>
            </form>
          </div>

          {/* Audit Logs */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">
                Security & Governance Audit Logs ({data.auditLogs.length})
              </h2>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Timestamp</th>
                    <th className="px-3 py-2">Actor</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Target</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {data.auditLogs.slice(0, 20).map((log) => (
                    <tr key={log.id} className="bg-slate-950/40">
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-slate-200">
                        {log.actorEmail} ({log.actorRole})
                      </td>
                      <td className="px-3 py-2 font-mono text-cyan-300">{log.action}</td>
                      <td className="px-3 py-2 text-slate-300">{log.target}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            log.status === 'success'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
