import type { WebStudioProject } from '../../src/types/domain';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderWebStudioHtml(project: WebStudioProject): string {
  const navLinks =
    project.headerLinks && project.headerLinks.length > 0
      ? project.headerLinks
      : project.pages.slice(0, 6);

  const sectionsHtml = project.sections
    .map((sec) => {
      const mediaHtml = sec.imageUrl
        ? `<img src="${escapeHtml(sec.imageUrl)}" alt="${escapeHtml(sec.title)}" style="width:100%;max-height:360px;object-fit:cover;border-radius:14px;margin-bottom:20px;border:1px solid rgba(255,255,255,0.12);" />`
        : '';
      const videoHtml = sec.videoUrl
        ? `<div style="margin-bottom:20px;"><video src="${escapeHtml(sec.videoUrl)}" controls style="width:100%;max-height:360px;border-radius:14px;"></video></div>`
        : '';
      const itemsGrid =
        sec.items.length > 0
          ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;">${sec.items
              .map(
                (it) =>
                  `<div style="background:rgba(255,255,255,0.05);padding:18px;border-radius:14px;border:1px solid rgba(255,255,255,0.1);"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><strong style="color:${escapeHtml(project.accentColor)};">${escapeHtml(it.heading)}</strong>${it.badge ? `<span style="font-size:12px;padding:2px 8px;border-radius:99px;background:rgba(255,255,255,0.08);color:#e2e8f0;">${escapeHtml(it.badge)}</span>` : ''}</div><p style="color:#94a3b8;font-size:14px;margin-top:8px;line-height:1.5;">${escapeHtml(it.body)}</p></div>`,
              )
              .join('')}</div>`
          : '';
      const ctaHtml = sec.ctaText
        ? `<div style="margin-top:22px;"><a href="#contact" style="display:inline-block;background:${escapeHtml(project.primaryColor)};color:#fff;padding:11px 22px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px;">${escapeHtml(sec.ctaText)}</a></div>`
        : '';
      return `
  <section id="${escapeHtml(sec.type)}" style="padding:52px 24px;border-bottom:1px solid rgba(255,255,255,0.08);">
    <div style="max-width:1040px;margin:0 auto;">
      <h2 style="font-size:28px;margin:0 0 10px 0;color:#fff;">${escapeHtml(sec.title)}</h2>
      <p style="color:#cbd5e1;margin:0 0 22px 0;line-height:1.6;">${escapeHtml(sec.subtitle)}</p>
      ${mediaHtml}
      ${videoHtml}
      ${itemsGrid}
      ${ctaHtml}
    </div>
  </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(project.name)} — ${escapeHtml(project.category)}</title>
</head>
<body style="margin:0;background:#070b18;color:#f8fafc;font-family:${escapeHtml(project.fontFamily)},system-ui,sans-serif;">
  <header style="padding:18px 24px;border-bottom:1px solid rgba(255,255,255,0.1);display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;background:rgba(7,11,24,0.92);position:sticky;top:0;">
    <strong style="font-size:18px;color:${escapeHtml(project.accentColor)};">${escapeHtml(project.name)}</strong>
    <nav style="display:flex;flex-wrap:wrap;gap:16px;font-size:13px;color:#cbd5e1;">${navLinks
      .map((l) => `<a href="#${escapeHtml(l.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}" style="color:#cbd5e1;text-decoration:none;">${escapeHtml(l)}</a>`)
      .join('')}</nav>
  </header>
  ${sectionsHtml}
  <footer style="padding:28px 24px;text-align:center;color:#94a3b8;font-size:12px;">
    ${escapeHtml(project.footerText || `${project.name} • Published via GROWNEXA WebStudio`)}
  </footer>
</body>
</html>`;
}
