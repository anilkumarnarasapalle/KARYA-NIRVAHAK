import { NextRequest, NextResponse } from 'next/server';

const PALETTES: Record<string, { bg1: string; bg2: string; accent: string }> = {
  tents: { bg1: '#1e3a8a', bg2: '#3b82f6', accent: '#fbbf24' },
  chairs: { bg1: '#4338ca', bg2: '#6366f1', accent: '#38bdf8' },
  tables: { bg1: '#0f766e', bg2: '#14b8a6', accent: '#fde047' },
  utensils: { bg1: '#334155', bg2: '#64748b', accent: '#f59e0b' },
  cooking: { bg1: '#9a3412', bg2: '#ea580c', accent: '#fef08a' },
  lighting: { bg1: '#581c87', bg2: '#9333ea', accent: '#fde047' },
  sound: { bg1: '#111827', bg2: '#374151', accent: '#22d3ee' },
  decor: { bg1: '#9d174d', bg2: '#ec4899', accent: '#fef08a' },
  flowers: { bg1: '#be123c', bg2: '#fb7185', accent: '#fde047' },
  stage: { bg1: '#312e81', bg2: '#7c3aed', accent: '#34d399' },
  carpets: { bg1: '#7f1d1d', bg2: '#dc2626', accent: '#fcd34d' },
  coolers: { bg1: '#0369a1', bg2: '#0ea5e9', accent: '#e0f2fe' },
  generators: { bg1: '#3f3f46', bg2: '#71717a', accent: '#facc15' },
  dining: { bg1: '#155e75', bg2: '#06b6d4', accent: '#fef08a' },
  furniture: { bg1: '#4c1d95', bg2: '#8b5cf6', accent: '#fbcfe8' },
  shop: { bg1: '#1d4ed8', bg2: '#7c3aed', accent: '#fbbf24' },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = (searchParams.get('title') || 'Karya Nirvahak Rental').slice(0, 42);
  const subtitle = (searchParams.get('sub') || 'Commercial Event Supply').slice(0, 46);
  const theme = searchParams.get('theme') || 'shop';
  const variant = searchParams.get('v') || '1';
  const icon = searchParams.get('icon') || '🎪';
  const kind = searchParams.get('kind') || 'product';

  const p = PALETTES[theme] || PALETTES.shop;
  const w = kind === 'banner' ? 1200 : kind === 'logo' ? 240 : 640;
  const h = kind === 'banner' ? 360 : kind === 'logo' ? 240 : 480;

  let illustration = '';
  if (kind === 'logo') {
    const initials = title
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');
    illustration = `
      <rect width="${w}" height="${h}" rx="48" fill="url(#g)" />
      <circle cx="120" cy="120" r="82" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.35)" stroke-width="3"/>
      <text x="120" y="138" text-anchor="middle" font-family="system-ui, sans-serif" font-size="72" font-weight="800" fill="#ffffff">${escapeXml(initials)}</text>
    `;
  } else if (kind === 'banner') {
    illustration = `
      <rect width="${w}" height="${h}" fill="url(#g)" />
      <circle cx="1050" cy="80" r="220" fill="rgba(255,255,255,0.08)" />
      <circle cx="150" cy="310" r="170" fill="rgba(255,255,255,0.06)" />
      <text x="80" y="170" font-family="system-ui, sans-serif" font-size="54" font-weight="800" fill="#ffffff">${escapeXml(title)}</text>
      <text x="80" y="230" font-family="system-ui, sans-serif" font-size="26" font-weight="500" fill="rgba(255,255,255,0.88)">${escapeXml(subtitle)}</text>
      <text x="1040" y="210" text-anchor="middle" font-size="110">${escapeXml(icon)}</text>
    `;
  } else {
    const badgeLabel = variant === '2' ? 'DIMENSIONS & SPEC VIEW' : variant === '3' ? 'ON-SITE EVENT SETUP' : 'KARYA NIRVAHAK VERIFIED';
    illustration = `
      <rect width="${w}" height="${h}" fill="url(#g)" />
      <circle cx="520" cy="95" r="140" fill="rgba(255,255,255,0.08)" />
      <circle cx="110" cy="390" r="160" fill="rgba(255,255,255,0.06)" />
      <rect x="40" y="34" width="230" height="34" rx="17" fill="rgba(255,255,255,0.18)" />
      <text x="155" y="56" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" letter-spacing="1" fill="#ffffff">${badgeLabel}</text>
      <rect x="190" y="105" width="260" height="200" rx="28" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.28)" stroke-width="2" />
      <text x="320" y="232" text-anchor="middle" font-size="108">${escapeXml(icon)}</text>
      <rect x="40" y="338" width="560" height="106" rx="18" fill="rgba(15,23,42,0.52)" />
      <text x="64" y="382" font-family="system-ui, sans-serif" font-size="26" font-weight="700" fill="#ffffff">${escapeXml(title)}</text>
      <text x="64" y="418" font-family="system-ui, sans-serif" font-size="17" font-weight="500" fill="${p.accent}">${escapeXml(subtitle)}</text>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.bg1}" />
      <stop offset="100%" stop-color="${p.bg2}" />
    </linearGradient>
  </defs>
  ${illustration}
</svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
