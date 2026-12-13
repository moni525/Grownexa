import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Download,
  ExternalLink,
  Globe,
  GripVertical,
  ImagePlus,
  Monitor,
  Plus,
  Redo2,
  Rocket,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useGrownexa } from '../context/grownexaStore';
import type { WebStudioProject, WebStudioSection } from '../types/domain';
import { SuccessBanner } from '../components/ui/StateFeedback';

const SITE_CATEGORIES = [
  'Beauty & Wellness',
  'E-commerce',
  'SaaS Companies',
  'AI Startups',
  'Technology Companies',
  'Fashion & Clothing',
  'Healthcare',
  'Education',
  'Restaurants',
  'Real Estate',
  'Finance',
  'Consulting',
  'Manufacturing',
  'Logistics',
  'Travel',
  'Hotels',
  'Digital Agencies',
  'Fitness',
  'Portfolio',
  'NGOs',
  'Automotive',
  'Legal Services',
];

const DEFAULT_PAGES = [
  'Homepage',
  'About Us',
  'Products',
  'Services',
  'Pricing',
  'Booking',
  'Customer Dashboard',
  'Testimonials',
  'Gallery',
  'FAQ',
  'Blog',
  'Contact',
  'Careers',
  'Privacy Policy',
  'Terms & Conditions',
];

function generateProjectFromPrompt(
  prompt: string,
  category: string,
  orgName: string,
  primaryColor = '#7C3AED',
  accentColor = '#F59E0B',
): WebStudioProject {
  const cleanTitle = orgName || 'Lumina Studio';
  return {
    id: `site-${Date.now().toString(36)}`,
    name: cleanTitle,
    category,
    prompt,
    primaryColor,
    accentColor,
    fontFamily: 'Plus Jakarta Sans',
    pages: DEFAULT_PAGES,
    status: 'Local Preview Ready',
    updatedAt: new Date().toISOString(),
    version: 1,
    sections: [
      {
        id: 'sec-hero',
        type: 'hero',
        title: `${cleanTitle} — ${category} Excellence`,
        subtitle: prompt,
        ctaText: 'Book Consultation / Shop Now',
        items: [
          { heading: 'Curated Offerings', body: 'Tailored experiences & ecommerce catalog' },
          { heading: 'Verified Craft', body: 'Transparent sourcing & customer reviews' },
        ],
      },
      {
        id: 'sec-services',
        type: 'services',
        title: 'Signature Services & Products',
        subtitle: 'Generated structure ready for live content editing',
        ctaText: 'Explore Catalog',
        items: [
          { heading: 'Signature Ritual / Flagship Tier', body: 'Personalized 60-minute session or flagship product bundle.', badge: '$89' },
          { heading: 'Discovery Kit / Starter Package', body: 'Ideal entry point with verified customer satisfaction.', badge: '$45' },
          { heading: 'Executive / VIP Membership', body: 'Priority booking and quarterly curated deliveries.', badge: '$199/mo' },
        ],
      },
      {
        id: 'sec-testimonials',
        type: 'testimonials',
        title: 'Trusted by Customers',
        subtitle: 'Social proof & verified review showcase',
        items: [
          { heading: 'Ananya R.', body: '“Seamless booking and incredible attention to detail.”', badge: '5.0 ★' },
          { heading: 'Marcus T.', body: '“Fast delivery and transparent ingredient standards.”', badge: '4.9 ★' },
        ],
      },
      {
        id: 'sec-booking',
        type: 'booking',
        title: 'Book an Appointment or Request Quote',
        subtitle: 'Integrated enquiry & appointment slot placeholder',
        ctaText: 'Confirm Request',
        items: [],
      },
    ],
  };
}

function buildStandaloneHtml(project: WebStudioProject): string {
  const sectionsHtml = project.sections
    .map(
      (sec) => `
    <section style="padding:48px 24px;border-bottom:1px solid rgba(255,255,255,0.08);">
      <div style="max-width:960px;margin:0 auto;">
        <h2 style="font-size:28px;margin-bottom:8px;color:#fff;">${sec.title}</h2>
        <p style="color:#cbd5e1;margin-bottom:20px;">${sec.subtitle}</p>
        ${
          sec.items.length > 0
            ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;">${sec.items
                .map(
                  (it) =>
                    `<div style="background:rgba(255,255,255,0.05);padding:16px;border-radius:12px;border:1px solid rgba(255,255,255,0.1);"><strong style="color:${project.accentColor};">${it.heading}</strong>${it.badge ? ` <span style="float:right;">${it.badge}</span>` : ''}<p style="color:#94a3b8;font-size:14px;margin-top:8px;">${it.body}</p></div>`,
                )
                .join('')}</div>`
            : ''
        }
        ${
          sec.ctaText
            ? `<div style="margin-top:20px;"><a href="#contact" style="display:inline-block;background:${project.primaryColor};color:#fff;padding:10px 20px;border-radius:10px;text-decoration:none;font-weight:600;">${sec.ctaText}</a></div>`
            : ''
        }
      </div>
    </section>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${project.name} — ${project.category}</title>
</head>
<body style="margin:0;background:#070b18;color:#f8fafc;font-family:${project.fontFamily},sans-serif;">
  <header style="padding:18px 24px;border-bottom:1px solid rgba(255,255,255,0.1);display:flex;justify-content:space-between;align-items:center;">
    <strong style="font-size:18px;color:${project.accentColor};">${project.name}</strong>
    <nav style="font-size:13px;color:#cbd5e1;">${project.pages.slice(0, 5).join(' &bull; ')}</nav>
  </header>
  ${sectionsHtml}
  <footer style="padding:24px;text-align:center;color:#64748b;font-size:12px;">Generated with GROWNEXA WebStudio</footer>
</body>
</html>`;
}

export const WebStudioPage: React.FC = () => {
  const { organization, websites, brands, saveWebsiteProject, publishWebsiteProject } =
    useGrownexa();

  const latestBrand = brands[0];
  const [prompt, setPrompt] = useState(
    'Build a luxury Ayurvedic beauty salon website with spa services, appointment booking, online product sales, customer reviews and a purple and gold theme.',
  );
  const [category, setCategory] = useState('Beauty & Wellness');
  const [project, setProject] = useState<WebStudioProject>(
    () =>
      websites[0] ??
      generateProjectFromPrompt(
        prompt,
        category,
        organization.name,
        latestBrand?.palette.primary ?? '#7C3AED',
        latestBrand?.palette.accent ?? '#F59E0B',
      ),
  );
  const [undoStack, setUndoStack] = useState<WebStudioProject[]>([]);
  const [redoStack, setRedoStack] = useState<WebStudioProject[]>([]);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [activePage, setActivePage] = useState('Homepage');
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const commitChange = (next: WebStudioProject) => {
    setUndoStack((prev) => [project, ...prev].slice(0, 15));
    setRedoStack([]);
    setProject({
      ...next,
      updatedAt: new Date().toISOString(),
      version: next.version + 1,
    });
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const generated = generateProjectFromPrompt(
      prompt.trim() || `${organization.name} flagship website`,
      category,
      organization.name,
      latestBrand?.palette.primary ?? project.primaryColor,
      latestBrand?.palette.accent ?? project.accentColor,
    );
    commitChange(generated);
    setFeedback(`Generated ${generated.pages.length}-page WebStudio blueprint for ${category}.`);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [prev, ...rest] = undoStack;
    setRedoStack((r) => [project, ...r]);
    setUndoStack(rest);
    setProject(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const [next, ...rest] = redoStack;
    setUndoStack((u) => [project, ...u]);
    setRedoStack(rest);
    setProject(next);
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= project.sections.length) return;
    const copy = [...project.sections];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    commitChange({ ...project, sections: copy });
  };

  const reorderSection = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    const copy = [...project.sections];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    commitChange({ ...project, sections: copy });
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const published = await publishWebsiteProject(project);
      setProject(published);
      setFeedback(
        `Published "${published.name}" locally at ${published.publishedUrl ?? '/sites/' + published.publishedSlug}.`,
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to publish site.');
    } finally {
      setPublishing(false);
    }
  };

  const addSection = (type: WebStudioSection['type']) => {
    const sec: WebStudioSection = {
      id: `sec-${Date.now().toString(36)}`,
      type,
      title: `New ${type.charAt(0).toUpperCase() + type.slice(1)} Section`,
      subtitle: 'Customize this section headline and call to action.',
      ctaText: 'Learn More',
      items: [
        { heading: 'Highlight Item 1', body: 'Editable value proposition.' },
        { heading: 'Highlight Item 2', body: 'Editable customer benefit.' },
      ],
    };
    commitChange({ ...project, sections: [...project.sections, sec] });
  };

  const exportHtml = () => {
    const html = buildStandaloneHtml(project);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-webstudio.html`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Exported standalone HTML/CSS site bundle.');
  };

  const previewWidth =
    viewport === 'mobile' ? 'max-w-[380px]' : viewport === 'tablet' ? 'max-w-[720px]' : 'w-full';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            GROWNEXA WebStudio — AI Website Designer
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Prompt-to-site generator, section reorder editor, responsive previews, and standalone HTML export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white disabled:opacity-40"
            title="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white disabled:opacity-40"
            title="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={async () => {
              await saveWebsiteProject(project);
              setFeedback(`Saved "${project.name}" v${project.version} to backend workspace.`);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
          >
            <Save className="h-3.5 w-3.5" />
            Save Project
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={publishing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <Rocket className="h-3.5 w-3.5" />
            {publishing ? 'Publishing...' : 'Publish Live'}
          </button>
          <button
            type="button"
            onClick={exportHtml}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
          >
            <Download className="h-3.5 w-3.5" />
            Export HTML
          </button>
        </div>
      </div>

      {feedback && (
        <SuccessBanner message={feedback} onDismiss={() => setFeedback(null)} />
      )}

      {/* Prompt Generator Bar */}
      <form onSubmit={handleGenerate} className="glass-panel rounded-2xl p-5 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-7">
            <label className="block text-xs text-slate-300 mb-1">Natural-Language Website Prompt</label>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="block text-xs text-slate-300 mb-1">Business Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs text-white"
            >
              {SITE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 py-2 text-xs font-semibold text-white hover:brightness-110"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate Site
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Status: <strong className="text-cyan-300">{project.status}</strong> (v{project.version})
            </span>
            {project.publishedUrl && (
              <a
                href={project.publishedUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-emerald-300 hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                Open Live Site ({project.publishedUrl})
              </a>
            )}
          </div>
          <Link to="/app/agents/web-architect" className="text-cyan-300 hover:underline">
            Open Website Architect Agent →
          </Link>
        </div>
      </form>

      {/* Split Editor & Responsive Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Style & Section Editor */}
        <div className="xl:col-span-4 glass-card rounded-2xl p-5 space-y-5 h-fit">
          <div>
            <h2 className="text-sm font-semibold text-white mb-3">Theme & Colors</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Site Name</label>
                <input
                  type="text"
                  value={project.name}
                  onChange={(e) => commitChange({ ...project, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Typography</label>
                <select
                  value={project.fontFamily}
                  onChange={(e) =>
                    commitChange({
                      ...project,
                      fontFamily: e.target.value as WebStudioProject['fontFamily'],
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
                >
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Inter">Inter</option>
                  <option value="Playfair Display">Playfair Display</option>
                  <option value="Space Grotesk">Space Grotesk</option>
                </select>
              </div>
              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5">
                <span className="text-slate-300">Primary</span>
                <input
                  type="color"
                  value={project.primaryColor}
                  onChange={(e) => commitChange({ ...project, primaryColor: e.target.value })}
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5">
                <span className="text-slate-300">Accent</span>
                <input
                  type="color"
                  value={project.accentColor}
                  onChange={(e) => commitChange({ ...project, accentColor: e.target.value })}
                />
              </label>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Sections ({project.sections.length})
              </h2>
              <button
                type="button"
                onClick={() => addSection('features')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-cyan-300"
              >
                <Plus className="h-3 w-3" /> Add Section
              </button>
            </div>

            {project.sections.map((sec, idx) => (
              <div
                key={sec.id}
                draggable
                onDragStart={() => setDraggedIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedIdx !== null) reorderSection(draggedIdx, idx);
                  setDraggedIdx(null);
                }}
                className={`rounded-xl border p-3 space-y-2 transition ${
                  draggedIdx === idx
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-800 bg-slate-900/65'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-cyan-300 cursor-grab">
                    <GripVertical className="h-3 w-3 text-slate-500" />
                    {sec.type}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveSection(idx, -1)}
                      className="p-1 text-slate-400 hover:text-white"
                      title="Move Up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, 1)}
                      className="p-1 text-slate-400 hover:text-white"
                      title="Move Down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        commitChange({
                          ...project,
                          sections: project.sections.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-1 text-slate-400 hover:text-rose-300"
                      title="Delete Section"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={sec.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    commitChange({
                      ...project,
                      sections: project.sections.map((s, i) =>
                        i === idx ? { ...s, title: val } : s,
                      ),
                    });
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                />
                <input
                  type="text"
                  value={sec.subtitle}
                  onChange={(e) => {
                    const val = e.target.value;
                    commitChange({
                      ...project,
                      sections: project.sections.map((s, i) =>
                        i === idx ? { ...s, subtitle: val } : s,
                      ),
                    });
                  }}
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-300"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Image URL (optional)"
                    value={sec.imageUrl ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      commitChange({
                        ...project,
                        sections: project.sections.map((s, i) =>
                          i === idx ? { ...s, imageUrl: val || undefined } : s,
                        ),
                      });
                    }}
                    className="flex-1 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 text-[10px] text-slate-300"
                  />
                  <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-cyan-300 hover:border-cyan-500/40">
                    <ImagePlus className="h-3 w-3" />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            commitChange({
                              ...project,
                              sections: project.sections.map((s, i) =>
                                i === idx ? { ...s, imageUrl: reader.result as string } : s,
                              ),
                            });
                          }
                        };
                        reader.readAsDataURL(f);
                      }}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Responsive Live Preview */}
        <div className="xl:col-span-8 glass-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              {project.pages.slice(0, 6).map((pg) => (
                <button
                  key={pg}
                  type="button"
                  onClick={() => setActivePage(pg)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
                    activePage === pg
                      ? 'bg-blue-600/25 text-cyan-200 border border-blue-500/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {pg}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
              {[
                { id: 'desktop', icon: Monitor },
                { id: 'tablet', icon: Tablet },
                { id: 'mobile', icon: Smartphone },
              ].map((vp) => {
                const Icon = vp.icon;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id as 'desktop' | 'tablet' | 'mobile')}
                    className={`rounded-lg p-1.5 ${
                      viewport === vp.id ? 'bg-blue-600 text-white' : 'text-slate-400'
                    }`}
                    title={vp.id}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`mx-auto ${previewWidth} rounded-2xl border border-slate-700/80 bg-[#070B19] overflow-hidden shadow-2xl transition-all`}
            style={{ fontFamily: project.fontFamily }}
          >
            {/* Preview Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800/80 bg-slate-950/80">
              <span className="text-sm font-bold" style={{ color: project.accentColor }}>
                {project.name}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Globe className="h-3 w-3" /> {activePage}
              </span>
            </div>

            {/* Preview Sections */}
            <div className="divide-y divide-slate-800/60">
              {project.sections.map((sec) => (
                <div key={sec.id} className="p-6 sm:p-8 space-y-4">
                  <h3 className="text-lg sm:text-xl font-bold text-white">{sec.title}</h3>
                  <p className="text-xs text-slate-300 max-w-2xl">{sec.subtitle}</p>
                  {sec.imageUrl && (
                    <img
                      src={sec.imageUrl}
                      alt={sec.title}
                      className="w-full max-h-56 object-cover rounded-xl border border-slate-800"
                    />
                  )}
                  {sec.items.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      {sec.items.map((it, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span style={{ color: project.accentColor }}>{it.heading}</span>
                            {it.badge && <span className="text-slate-200">{it.badge}</span>}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">{it.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {sec.ctaText && (
                    <button
                      type="button"
                      className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                      style={{ backgroundColor: project.primaryColor }}
                    >
                      {sec.ctaText}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
