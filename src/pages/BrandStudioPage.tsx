import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Layout, Palette, Save, Sparkles } from 'lucide-react';
import { useGrownexa } from '../context/grownexaStore';
import type { BrandKit } from '../types/domain';
import { downloadJsonFile } from '../utils/reportExporter';
import { SuccessBanner } from '../components/ui/StateFeedback';

const PALETTE_PRESETS = [
  { name: 'Midnight Cyan & Violet', primary: '#2563EB', secondary: '#7C3AED', accent: '#22D3EE', surface: '#080D1E', text: '#F8FAFC' },
  { name: 'Royal Ayurvedic Gold', primary: '#6D28D9', secondary: '#4C1D95', accent: '#F59E0B', surface: '#120924', text: '#FEF3C7' },
  { name: 'Emerald Botanical', primary: '#059669', secondary: '#0F766E', accent: '#34D399', surface: '#061B16', text: '#ECFDF5' },
  { name: 'Crimson Editorial', primary: '#E11D48', secondary: '#881337', accent: '#FB7185', surface: '#180810', text: '#FFF1F2' },
];

export const BrandStudioPage: React.FC = () => {
  const { organization, brands, websites, saveBrandKit, saveWebsiteProject } =
    useGrownexa();
  const navigate = useNavigate();

  const [kit, setKit] = useState<BrandKit>(() =>
    brands[0] ?? {
      id: `brand-${Date.now().toString(36)}`,
      brandName: organization.name,
      tagline: 'Intelligence & Craft That Empowers Growth',
      industry: organization.industry,
      logoStyle: 'hex-prism',
      palette: PALETTE_PRESETS[0],
      headingFont: 'Plus Jakarta Sans',
      bodyFont: 'Inter',
      updatedAt: new Date().toISOString(),
    },
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  const initials = kit.brandName
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'GN';

  const generateSvgLogo = () => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
  <rect width="120" height="120" rx="28" fill="${kit.palette.surface}"/>
  <rect x="4" y="4" width="112" height="112" rx="24" stroke="${kit.palette.accent}" stroke-opacity="0.45" stroke-width="2"/>
  <path d="M60 20L94 40V80L60 100L26 80V40L60 20Z" stroke="${kit.palette.primary}" stroke-width="6" stroke-linejoin="round"/>
  <text x="60" y="68" text-anchor="middle" fill="${kit.palette.accent}" font-family="${kit.headingFont}, sans-serif" font-size="28" font-weight="800">${initials}</text>
</svg>`.trim();

  const downloadBrandSvg = () => {
    const svg = generateSvgLogo();
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kit.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-logo.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Downloaded vector SVG brand mark.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            GROWNEXA Brand Studio
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Generate vector logo marks, color systems, typography pairings, social creatives, and business cards synced with WebStudio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              await saveBrandKit({ ...kit, updatedAt: new Date().toISOString() });
              setFeedback('Saved Brand Kit to workspace (ready for WebStudio & Marketing Agents).');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
          >
            <Save className="h-3.5 w-3.5" />
            Save Brand Kit
          </button>
          <button
            type="button"
            onClick={async () => {
              await saveBrandKit({ ...kit, updatedAt: new Date().toISOString() });
              if (websites[0]) {
                await saveWebsiteProject({
                  ...websites[0],
                  name: kit.brandName,
                  primaryColor: kit.palette.primary,
                  accentColor: kit.palette.accent,
                  updatedAt: new Date().toISOString(),
                });
              }
              navigate('/app/webstudio');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
          >
            <Layout className="h-3.5 w-3.5" />
            Sync to WebStudio
          </button>
          <button
            type="button"
            onClick={() => {
              downloadJsonFile(
                `${kit.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-brand-guidelines.json`,
                kit,
              );
              setFeedback('Exported brand guidelines JSON.');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Guidelines (.json)
          </button>
          <button
            type="button"
            onClick={downloadBrandSvg}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
          >
            <Download className="h-3.5 w-3.5" />
            Export Logo (.svg)
          </button>
        </div>
      </div>

      {feedback && (
        <SuccessBanner message={feedback} onDismiss={() => setFeedback(null)} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
            <Palette className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Identity Controls</h2>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Brand Name</label>
            <input
              type="text"
              value={kit.brandName}
              onChange={(e) => setKit((k) => ({ ...k, brandName: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Brand Tagline</label>
            <input
              type="text"
              value={kit.tagline}
              onChange={(e) => setKit((k) => ({ ...k, tagline: e.target.value }))}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1.5">Curated Color Palettes</label>
            <div className="grid grid-cols-2 gap-2">
              {PALETTE_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setKit((k) => ({ ...k, palette: p }))}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 text-left hover:border-cyan-500/40"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="h-3 w-3 rounded-full" style={{ background: p.primary }} />
                    <span className="h-3 w-3 rounded-full" style={{ background: p.secondary }} />
                    <span className="h-3 w-3 rounded-full" style={{ background: p.accent }} />
                  </div>
                  <p className="text-[11px] font-medium text-slate-200">{p.name}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Heading Font</label>
              <select
                value={kit.headingFont}
                onChange={(e) => setKit((k) => ({ ...k, headingFont: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="Inter">Inter</option>
                <option value="Playfair Display">Playfair Display</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Logo Geometry</label>
              <select
                value={kit.logoStyle}
                onChange={(e) =>
                  setKit((k) => ({
                    ...k,
                    logoStyle: e.target.value as BrandKit['logoStyle'],
                  }))
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="hex-prism">Hex Prism</option>
                <option value="minimal-monogram">Minimal Monogram</option>
                <option value="aurora-crest">Aurora Crest</option>
                <option value="orbit-mark">Orbit Mark</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
            <Link to="/app/webstudio" className="text-cyan-300 hover:underline">
              Use Brand in WebStudio →
            </Link>
            <Link to="/app/agents/mkt-content" className="text-violet-300 hover:underline">
              Marketing Content Agent →
            </Link>
          </div>
        </div>

        {/* Live Collateral Showcase */}
        <div className="lg:col-span-7 space-y-5">
          {/* Brand Logo + Guidelines */}
          <div
            className="rounded-2xl border border-slate-800 p-6 flex flex-col sm:flex-row items-center gap-6"
            style={{ backgroundColor: kit.palette.surface, color: kit.palette.text }}
          >
            <div
              className="h-24 w-24 shrink-0 flex items-center justify-center rounded-2xl border"
              style={{
                borderColor: kit.palette.accent,
                background: `linear-gradient(135deg, ${kit.palette.primary}33, ${kit.palette.secondary}44)`,
              }}
            >
              <span
                className="text-2xl font-extrabold tracking-tight"
                style={{ color: kit.palette.accent, fontFamily: kit.headingFont }}
              >
                {initials}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-widest opacity-70">
                Primary Logo & Typography System ({kit.logoStyle})
              </span>
              <h3 className="text-2xl font-extrabold mt-1" style={{ fontFamily: kit.headingFont }}>
                {kit.brandName}
              </h3>
              <p className="text-xs opacity-80 mt-1">{kit.tagline}</p>
            </div>
          </div>

          {/* Business Card & Social Post Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className="rounded-2xl border border-slate-700/70 p-5 flex flex-col justify-between min-h-[160px]"
              style={{
                background: `linear-gradient(135deg, ${kit.palette.surface}, ${kit.palette.secondary}55)`,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold" style={{ color: kit.palette.accent }}>
                  {kit.brandName}
                </span>
                <span className="text-[10px] text-slate-400">Business Card</span>
              </div>
              <div className="mt-6">
                <p className="text-sm font-semibold text-white">Founder & Executive Team</p>
                <p className="text-[11px] text-slate-300 mt-0.5">{kit.industry}</p>
              </div>
            </div>

            <div
              className="rounded-2xl border border-slate-700/70 p-5 flex flex-col justify-between min-h-[160px]"
              style={{
                background: `linear-gradient(135deg, ${kit.palette.primary}33, ${kit.palette.surface})`,
              }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: kit.palette.accent }}>
                <Sparkles className="h-3.5 w-3.5" />
                Social Creative Banner
              </div>
              <div>
                <p className="text-base font-bold text-white" style={{ fontFamily: kit.headingFont }}>
                  {kit.tagline}
                </p>
                <span
                  className="mt-2 inline-block rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
                  style={{ backgroundColor: kit.palette.primary }}
                >
                  Shop Collection
                </span>
              </div>
            </div>
          </div>

          {/* Product Banner & Presentation Cover Template */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className="rounded-2xl border border-slate-700/70 p-5 flex flex-col justify-between min-h-[150px]"
              style={{
                background: `linear-gradient(120deg, ${kit.palette.primary}44, ${kit.palette.accent}22)`,
              }}
            >
              <span className="text-[10px] uppercase tracking-wider text-slate-300">
                Product Hero Banner
              </span>
              <div>
                <p className="text-sm font-bold text-white" style={{ fontFamily: kit.headingFont }}>
                  Flagship Release • {kit.brandName}
                </p>
                <p className="text-[11px] text-slate-300 mt-1">
                  Colors: {kit.palette.primary} / {kit.palette.accent}
                </p>
              </div>
            </div>

            <div
              className="rounded-2xl border border-slate-700/70 p-5 flex flex-col justify-between min-h-[150px]"
              style={{ backgroundColor: kit.palette.surface }}
            >
              <span className="text-[10px] uppercase tracking-wider" style={{ color: kit.palette.accent }}>
                Presentation Deck Cover (16:9)
              </span>
              <div>
                <p className="text-base font-extrabold text-white" style={{ fontFamily: kit.headingFont }}>
                  {kit.brandName} Growth Deck
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Fonts: {kit.headingFont} + {kit.bodyFont}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
