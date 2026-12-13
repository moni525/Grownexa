import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Inbox,
  Loader2,
  RefreshCw,
} from 'lucide-react';

export const DemoModeBanner: React.FC<{
  title?: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title = 'Foundation Demo Mode', description, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-cyan-500/25 bg-cyan-500/8 px-4 py-3 text-xs text-cyan-100">
    <div className="flex items-start sm:items-center gap-2.5">
      <FlaskConical className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5 sm:mt-0" />
      <div>
        <span className="font-semibold text-cyan-300">{title}: </span>
        <span className="text-slate-300">{description}</span>
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({
  label = 'Executing structured workspace pipeline...',
}) => (
  <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-10 text-center">
    <div className="relative mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/15 border border-blue-500/30">
      <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
    </div>
    <p className="text-sm font-medium text-white">{label}</p>
    <p className="mt-1 text-xs text-slate-400">
      Validating schema and routing through the replaceable agent adapter
    </p>
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Execution Error', message, onRetry }) => (
  <div className="rounded-2xl border border-rose-500/35 bg-rose-950/25 p-6 text-left">
    <div className="flex items-start gap-3">
      <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
      <div className="flex-1">
        <h4 className="text-sm font-semibold text-rose-200">{title}</h4>
        <p className="mt-1 text-xs text-rose-200/80 leading-relaxed">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/25 transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Operation
          </button>
        )}
      </div>
    </div>
  </div>
);

export const SuccessBanner: React.FC<{ message: string; onDismiss?: () => void }> = ({
  message,
  onDismiss,
}) => (
  <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
    <div className="flex items-center gap-2">
      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
      <span>{message}</span>
    </div>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        className="text-emerald-300/80 hover:text-emerald-100 text-xs"
      >
        Dismiss
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="glass-card flex flex-col items-center justify-center rounded-2xl border-dashed border-slate-700/80 p-10 text-center">
    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800/80 border border-slate-700">
      <Inbox className="h-5 w-5 text-slate-400" />
    </div>
    <h4 className="text-sm font-semibold text-white">{title}</h4>
    <p className="mt-1 max-w-md text-xs text-slate-400 leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
