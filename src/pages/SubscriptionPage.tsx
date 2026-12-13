import React, { useState } from 'react';
import { CheckCircle2, CreditCard } from 'lucide-react';
import { useGrownexa } from '../context/grownexaStore';
import type { OrganizationProfile } from '../types/domain';
import { DemoModeBanner, SuccessBanner } from '../components/ui/StateFeedback';

const PLANS: Array<{
  id: OrganizationProfile['plan'];
  price: string;
  tagline: string;
  limits: string[];
}> = [
  {
    id: 'Starter',
    price: '$49 / mo',
    tagline: 'For solo founders & small ecommerce stores',
    limits: ['Up to 3 AI departments', '10 Datasets (CSV/JSON)', 'Basic WebStudio export'],
  },
  {
    id: 'Growth',
    price: '$149 / mo',
    tagline: 'For scaling SMBs & multi-channel brands',
    limits: ['All 10 AI departments', 'Unlimited CSV/XLSX/JSON profiling', 'Multi-Agent Orchestration + Brand Studio'],
  },
  {
    id: 'Enterprise',
    price: 'Custom',
    tagline: 'For organizations with custom AI endpoints & SLA',
    limits: ['Custom Remote LLM / LangGraph Gateway', 'Full RBAC & Audit Logs', 'Dedicated Lingua localization'],
  },
];

export const SubscriptionPage: React.FC = () => {
  const { organization, datasets, workflows, websites, updateOrganization } =
    useGrownexa();
  const [feedback, setFeedback] = useState<string | null>(null);

  const switchPlan = async (plan: OrganizationProfile['plan']) => {
    await updateOrganization({ plan });
    setFeedback(`Organization plan updated to ${plan} (persisted in workspace state).`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-2xl font-bold text-white tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Subscription Management
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Compare Starter, Growth, and Enterprise tiers and track live workspace usage.
        </p>
      </div>

      <DemoModeBanner
        title="Demo Billing Mode"
        description="Plan selection persists to your organization profile. No live payment gateway (Stripe) is charged."
      />

      {feedback && (
        <SuccessBanner message={feedback} onDismiss={() => setFeedback(null)} />
      )}

      {/* Live Usage Meters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Indexed Datasets', value: datasets.length },
          { label: 'Configured Workflows', value: workflows.length },
          { label: 'WebStudio Projects', value: websites.length },
        ].map((u) => (
          <div key={u.label} className="glass-card rounded-2xl p-4">
            <p className="text-xs text-slate-400">{u.label}</p>
            <p className="mt-1 text-2xl font-bold text-white font-mono">{u.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {PLANS.map((plan) => {
          const active = organization.plan === plan.id;
          return (
            <div
              key={plan.id}
              className={`rounded-2xl border p-6 flex flex-col justify-between ${
                active
                  ? 'glass-panel border-cyan-400/60 shadow-lg shadow-blue-900/30'
                  : 'glass-card'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-white">{plan.id}</span>
                  <CreditCard className="h-4 w-4 text-cyan-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-cyan-300 font-mono">
                  {plan.price}
                </p>
                <p className="mt-1 text-xs text-slate-400">{plan.tagline}</p>

                <ul className="mt-5 space-y-2 text-xs text-slate-300">
                  {plan.limits.map((lim) => (
                    <li key={lim} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{lim}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={active}
                onClick={() => switchPlan(plan.id)}
                className={`mt-6 w-full rounded-xl py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300'
                    : 'bg-gradient-to-r from-blue-600 to-violet-600 text-white hover:brightness-110'
                }`}
              >
                {active ? 'Current Plan' : `Switch to ${plan.id}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
