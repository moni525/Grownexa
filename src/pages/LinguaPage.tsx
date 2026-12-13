import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Globe2, Search, ShieldAlert, Sparkles } from 'lucide-react';
import {
  formatLocalizedCurrency,
  formatLocalizedDate,
  GLOBAL_COUNTRIES,
  GLOBAL_LANGUAGES,
} from '../data/linguaCatalog';
import { useGrownexa } from '../context/grownexaStore';
import { ErrorState, SuccessBanner } from '../components/ui/StateFeedback';

export const LinguaPage: React.FC = () => {
  const { user, organization, updateOrganization, updateLanguagePreference } = useGrownexa();
  const isOrgAdmin = !user || user.role === 'Owner' || user.role === 'Admin';
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewTimestamp] = useState<string>(() => new Date().toISOString());

  const regions = ['All', 'Asia', 'Europe', 'Africa', 'North America', 'South America', 'Oceania'];

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOBAL_LANGUAGES.filter((lang) => {
      if (regionFilter !== 'All' && lang.region !== regionFilter) return false;
      if (!q) return true;
      return (
        lang.englishName.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.bcp47.toLowerCase().includes(q) ||
        lang.iso639_3.toLowerCase().includes(q)
      );
    });
  }, [query, regionFilter]);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOBAL_COUNTRIES.filter((c) => {
      if (regionFilter !== 'All' && c.region !== regionFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.iso3166.toLowerCase().includes(q) ||
        c.currency.toLowerCase().includes(q)
      );
    });
  }, [query, regionFilter]);

  const detectBrowserLocale = async () => {
    setError(null);
    const navLang = navigator.language || 'en-US';
    const match =
      GLOBAL_LANGUAGES.find((l) => l.bcp47.toLowerCase() === navLang.toLowerCase()) ??
      GLOBAL_LANGUAGES.find((l) => l.iso639_1 === navLang.split('-')[0]);
    if (match) {
      try {
        await updateLanguagePreference(match.bcp47, match.englishName);
        setFeedback(`Detected browser locale "${navLang}" → switched to ${match.englishName}.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to switch language preference.');
      }
    } else {
      setFeedback(`Browser reported "${navLang}"; defaulting UI to English while tracking locale tag.`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            GROWNEXA Lingua — Global Country & Language System
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            ISO 3166-1 countries, ISO 639-1/2/3 & BCP 47 living languages, LTR/RTL switching, and transparent AI/speech coverage.
          </p>
        </div>

        <button
          type="button"
          onClick={detectBrowserLocale}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Detect Browser Language
        </button>
      </div>

      {error && <ErrorState title="Locale Update Failed" message={error} />}
      {feedback && (
        <SuccessBanner message={feedback} onDismiss={() => setFeedback(null)} />
      )}

      {/* Critical Legal/Financial Translation Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
        <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Transparent Coverage & Human Review: </span>
          Not every language has equal AI, speech, or UI translation coverage. Critical legal, financial, and regulatory translations require qualified human review.
        </div>
      </div>

      {/* Active Locale Bar + Search */}
      <div className="glass-panel rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Globe2 className="h-6 w-6 text-cyan-400" />
          <div>
            <p className="text-xs font-semibold text-white">
              Active: {organization.languageName} ({organization.languageTag})
            </p>
            <p className="text-[11px] text-slate-400">
              Region: {organization.countryName} ({organization.countryCode}) • Currency: {organization.currency} • TZ: {organization.timezone}
            </p>
            <p className="text-[11px] font-mono text-cyan-300 mt-0.5">
              Localized Format Preview: {formatLocalizedCurrency(125400.5, organization.currency, organization.languageTag)} • {formatLocalizedDate(previewTimestamp, organization.languageTag, organization.timezone)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search native name, English, ISO code..."
              className="rounded-xl border border-slate-700 bg-slate-900/80 pl-8 pr-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
          >
            {regions.map((r) => (
              <option key={r} value={r}>
                Region: {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Global Language Catalogue */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Living Language Catalogue ({filteredLanguages.length})
          </h2>
          <Link to="/app/agents/lang-translation" className="text-xs text-cyan-300 hover:underline">
            Open Translation Agent →
          </Link>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/90 text-slate-400">
              <tr>
                <th className="px-3 py-2.5">Language (Native)</th>
                <th className="px-3 py-2.5">ISO / BCP 47</th>
                <th className="px-3 py-2.5">Region / Script</th>
                <th className="px-3 py-2.5">UI Switch</th>
                <th className="px-3 py-2.5">AI Text / Speech Coverage</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredLanguages.map((lang) => {
                const active = organization.languageTag === lang.bcp47;
                return (
                  <tr key={lang.bcp47} className="bg-slate-950/40">
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-white">{lang.englishName}</p>
                      <p className="text-[11px] text-cyan-300">{lang.nativeName}</p>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-300">
                      {lang.bcp47} • {lang.iso639_3}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">
                      {lang.region} ({lang.direction.toUpperCase()})
                    </td>
                    <td className="px-3 py-2.5">
                      {lang.uiTranslated ? (
                        <span className="text-emerald-300">Available</span>
                      ) : (
                        <span className="text-slate-500">Metadata Only</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[11px]">
                      <span className="text-slate-200">{lang.aiTextSupport}</span> •{' '}
                      <span
                        className={
                          lang.speechSupport === 'Live (Web Speech)'
                            ? 'text-emerald-300'
                            : 'text-slate-500'
                        }
                      >
                        {lang.speechSupport}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          setError(null);
                          try {
                            await updateLanguagePreference(lang.bcp47, lang.englishName);
                            setFeedback(`Switched workspace locale to ${lang.englishName} (${lang.direction.toUpperCase()}).`);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Unable to switch language.');
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                          active
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                            : 'bg-blue-600/20 text-cyan-200 border border-blue-500/35 hover:bg-blue-600/30'
                        }`}
                      >
                        {active && <CheckCircle2 className="h-3 w-3" />}
                        {active ? 'Active' : 'Select'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ISO 3166-1 Country Metadata */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-white">
          ISO 3166-1 Country & Currency Registry ({filteredCountries.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredCountries.map((c) => (
            <button
              key={c.iso3166}
              type="button"
              disabled={!isOrgAdmin}
              title={!isOrgAdmin ? 'Organization region changes require Owner or Admin role' : undefined}
              onClick={async () => {
                setError(null);
                try {
                  await updateOrganization({
                    countryCode: c.iso3166,
                    countryName: c.name,
                    currency: c.currency,
                    timezone: c.timezone,
                  });
                  setFeedback(`Set organization country to ${c.name} (${c.currency}, ${c.timezone}).`);
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Unable to update organization region.');
                }
              }}
              className={`rounded-xl border p-3.5 text-left transition disabled:opacity-60 ${
                organization.countryCode === c.iso3166
                  ? 'border-cyan-400 bg-cyan-500/10'
                  : 'border-slate-800 bg-slate-900/55 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">
                  {c.flag} {c.name}
                </span>
                <span className="font-mono text-xs text-cyan-300">{c.iso3166}</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {c.dialCode} • {c.currency} • {c.timezone}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
