import React, { useState } from 'react';
import { Save, Shield, User } from 'lucide-react';
import { SPECIALIZED_AGENTS } from '../data/agents';
import { useGrownexa } from '../context/grownexaStore';
import { ErrorState, SuccessBanner } from '../components/ui/StateFeedback';

export const ProfilePage: React.FC = () => {
  const { user, organization, updateUserProfile } = useGrownexa();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(null);
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    await updateUserProfile({ fullName: fullName.trim(), jobTitle: jobTitle.trim() });
    setSaved('User profile updated and persisted to server.');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1
          className="text-2xl font-bold text-white tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          User Profile & Permissions
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Manage your identity, role-based access summary, and organization workspace membership.
        </p>
      </div>

      {error && <ErrorState title="Validation Error" message={error} />}
      {saved && <SuccessBanner message={saved} onDismiss={() => setSaved(null)} />}

      <div className="glass-panel rounded-2xl p-6 flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-lg font-bold text-white">
          {user?.avatarInitials ?? 'GN'}
        </div>
        <div>
          <p className="text-base font-bold text-white">{user?.fullName}</p>
          <p className="text-xs text-slate-400">
            {user?.email} • Role: <span className="text-cyan-300">{user?.role}</span> • Org: {organization.name}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
          <User className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Account Details</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Job Title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs space-y-1.5">
          <p className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
            <Shield className="h-3.5 w-3.5" /> Effective Permissions ({user?.role})
          </p>
          <p className="text-slate-400">
            Execute {SPECIALIZED_AGENTS.length} agents • Upload & clean datasets • Approve/Reject HITL checkpoints •{' '}
            {user?.role === 'Owner' || user?.role === 'Admin'
              ? 'Access Admin Console & Audit Logs'
              : 'Standard member permissions'}
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white"
          >
            <Save className="h-3.5 w-3.5" />
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
};
