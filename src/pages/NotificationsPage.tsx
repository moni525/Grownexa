import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { useGrownexa } from '../context/grownexaStore';
import { EmptyState } from '../components/ui/StateFeedback';

export const NotificationsPage: React.FC = () => {
  const { notifications, markNotificationRead, markAllNotificationsRead } =
    useGrownexa();
  const [filter, setFilter] = useState<'all' | 'unread' | 'approval' | 'dataset' | 'system'>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    if (filter === 'unread') return notifications.filter((n) => !n.read);
    return notifications.filter((n) => n.type === filter);
  }, [notifications, filter]);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Notifications Center
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Governance alerts, dataset indexing summaries, and system notices.
          </p>
        </div>

        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-cyan-300 hover:border-cyan-500/40"
        >
          <CheckCheck className="h-4 w-4" />
          Mark All Read
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', 'unread', 'approval', 'dataset', 'system'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium capitalize border transition ${
              filter === tab
                ? 'border-cyan-400/60 bg-blue-600/20 text-white'
                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Notifications"
          description="No alerts match the selected filter."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                !n.read ? 'border-cyan-500/35 bg-blue-950/20' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <Bell
                  className={`h-4 w-4 mt-0.5 shrink-0 ${
                    n.read ? 'text-slate-500' : 'text-cyan-400'
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-white">{n.title}</p>
                  <p className="mt-1 text-xs text-slate-300">{n.message}</p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {n.type.toUpperCase()} • {n.timestamp}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
                  >
                    Mark Read
                  </button>
                )}
                {n.link && (
                  <Link
                    to={n.link}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600/20 border border-blue-500/35 px-2.5 py-1 text-[11px] font-medium text-cyan-200"
                  >
                    Open <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
