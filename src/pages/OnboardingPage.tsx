import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Globe2,
  Sparkles,
} from 'lucide-react';
import { DEPARTMENTS } from '../data/departments';
import { useGrownexa } from '../context/grownexaStore';
import type { DepartmentId, OrganizationProfile } from '../types/domain';
import { BrandLogo } from '../components/ui/BrandLogo';
import { ErrorState, SuccessBanner } from '../components/ui/StateFeedback';

const COUNTRY_OPTIONS = [
  { code: 'US', name: 'United States', currency: 'USD', tz: 'America/New_York', langTag: 'en-US', langName: 'English (United States)' },
  { code: 'IN', name: 'India', currency: 'INR', tz: 'Asia/Kolkata', langTag: 'en-IN', langName: 'English / Hindi (India)' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', tz: 'Europe/London', langTag: 'en-GB', langName: 'English (United Kingdom)' },
  { code: 'DE', name: 'Germany', currency: 'EUR', tz: 'Europe/Berlin', langTag: 'de-DE', langName: 'Deutsch (Germany)' },
  { code: 'AE', name: 'United Arab Emirates', currency: 'AED', tz: 'Asia/Dubai', langTag: 'ar-AE', langName: 'Arabic / English (UAE)' },
  { code: 'SG', name: 'Singapore', currency: 'SGD', tz: 'Asia/Singapore', langTag: 'en-SG', langName: 'English (Singapore)' },
];

export const OnboardingPage: React.FC = () => {
  const { organization, updateOrganization } = useGrownexa();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(organization.name);
  const [industry, setIndustry] = useState(organization.industry);
  const [businessModel, setBusinessModel] = useState<OrganizationProfile['businessModel']>(
    organization.businessModel,
  );
  const [teamSize, setTeamSize] = useState(organization.teamSize);
  const [countryCode, setCountryCode] = useState(organization.countryCode);
  const [enabledDepts, setEnabledDepts] = useState<DepartmentId[]>(
    organization.enabledDepartments,
  );
  const [goalsText, setGoalsText] = useState(organization.primaryGoals.join('\n'));

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedCountry =
    COUNTRY_OPTIONS.find((c) => c.code === countryCode) ?? COUNTRY_OPTIONS[0];

  const toggleDept = (id: DepartmentId) => {
    setEnabledDepts((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id],
    );
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (name.trim().length < 2 || industry.trim().length < 2) {
        setError('Please enter both your organization name and industry.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (enabledDepts.length === 0) {
      setError('Select at least one AI department to activate.');
      return;
    }

    setSaving(true);
    try {
      const goals = goalsText
        .split('\n')
        .map((g) => g.trim())
        .filter(Boolean);

      await updateOrganization({
        name: name.trim(),
        industry: industry.trim(),
        businessModel,
        teamSize,
        countryCode: selectedCountry.code,
        countryName: selectedCountry.name,
        currency: selectedCountry.currency,
        timezone: selectedCountry.tz,
        languageTag: selectedCountry.langTag,
        languageName: selectedCountry.langName,
        enabledDepartments: enabledDepts,
        primaryGoals: goals.length > 0 ? goals : ['Increase operational efficiency'],
        onboardingCompleted: true,
      });

      setSavedNotice(true);
      setTimeout(() => navigate('/app/dashboard'), 550);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save onboarding settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050814] bg-grid-pattern px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <BrandLogo size="md" />
          <button
            type="button"
            onClick={() => navigate('/app/dashboard')}
            className="text-xs text-slate-400 hover:text-cyan-300"
          >
            Skip to Dashboard →
          </button>
        </div>

        {/* Stepper */}
        <div className="mb-6 grid grid-cols-3 gap-3">
          {[
            { num: 1, label: 'Business Profile', icon: Building2 },
            { num: 2, label: 'Locale & Currency', icon: Globe2 },
            { num: 3, label: 'Departments & Goals', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = step === item.num;
            const done = step > item.num;
            return (
              <div
                key={item.num}
                className={`rounded-xl border px-3.5 py-3 flex items-center gap-2.5 ${
                  active
                    ? 'border-cyan-400/60 bg-blue-600/15 text-white'
                    : done
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-slate-800 bg-slate-900/50 text-slate-400'
                }`}
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-950/70 text-xs font-bold">
                  {done ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Icon className="h-3.5 w-3.5" />}
                </div>
                <span className="text-xs font-semibold truncate">{item.label}</span>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleFinish} className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
          {error && <ErrorState title="Check Onboarding Inputs" message={error} />}
          {savedNotice && (
            <SuccessBanner message="Organization onboarding saved! Redirecting to Executive Dashboard..." />
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-white">Organization Identity</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure your business profile so specialized agents tailor KPIs and recommendations.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Organization Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Industry / Vertical *
                  </label>
                  <input
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="e.g., D2C Apparel, B2B Wholesale"
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Business Model
                  </label>
                  <select
                    value={businessModel}
                    onChange={(e) =>
                      setBusinessModel(e.target.value as OrganizationProfile['businessModel'])
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Ecommerce">Ecommerce</option>
                    <option value="SaaS">SaaS</option>
                    <option value="Retail & Services">Retail & Services</option>
                    <option value="B2B Operations">B2B Operations</option>
                    <option value="Agency">Agency</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Team Size
                  </label>
                  <select
                    value={teamSize}
                    onChange={(e) => setTeamSize(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="1-10">1-10 (Solo / Micro Team)</option>
                    <option value="15-50">15-50 (Growing SMB)</option>
                    <option value="51-200">51-200 (Mid-Market)</option>
                    <option value="200+">200+ (Enterprise)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-white">Regional & Localization Baseline</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Sets currency formatting and regional defaults ahead of GROWNEXA Lingua expansion.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  Primary Operating Country
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {COUNTRY_OPTIONS.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setCountryCode(c.code)}
                      className={`rounded-xl border p-3.5 text-left transition ${
                        countryCode === c.code
                          ? 'border-cyan-400 bg-cyan-500/10 text-white'
                          : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{c.name}</span>
                        <span className="font-mono text-xs text-cyan-300">{c.currency}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {c.langName} • {c.tz}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-white">Activate AI Departments & Goals</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Choose which of the 10 AI departments are active in your workspace.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {DEPARTMENTS.map((d) => {
                  const selected = enabledDepts.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleDept(d.id)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                        selected
                          ? 'border-cyan-400/60 bg-blue-600/20 text-white'
                          : 'border-slate-800 bg-slate-900/60 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{d.shortName}</span>
                        {selected && <Check className="h-3.5 w-3.5 text-cyan-400" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  90-Day Strategic Goals (one per line)
                </label>
                <textarea
                  rows={3}
                  value={goalsText}
                  onChange={(e) => setGoalsText(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 1))}
              disabled={step === 1}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
              >
                Continue
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 px-5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60 transition"
              >
                {saving ? 'Saving Organization...' : 'Complete Setup & Open Dashboard'}
                <Check className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
