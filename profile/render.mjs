import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES, escapeXml, shortHash, mulberry32 } from './lib/palette.mjs';
import { buildFontFaceCss } from './lib/fonts.mjs';
import { getIconSvgContent } from './lib/icons.mjs';
import { renderPixelTextMatrix } from './lib/pixel-font.mjs';
import { buildPortraitGrid } from './lib/portrait.mjs';
import { getSampleData } from './lib/sample-data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_PATH = path.join(ROOT, 'profile', 'data', 'github.json');
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const CYCLE_SEC = 12;

function wrapText(text, maxChars) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function baseCardCss(fontCss, extraCss = '') {
  return `
    ${fontCss}
    text {
      font-family: 'JetBrains Mono', monospace;
    }
    @keyframes sqPop {
      0% { opacity: 0; transform: scale(0.35); }
      4% { opacity: 1; transform: scale(1); }
      80% { opacity: 1; transform: scale(1); }
      86% { opacity: 0; transform: scale(0.35); }
      100% { opacity: 0; transform: scale(0.35); }
    }
    @keyframes fadeInHold {
      0% { opacity: 0; transform: translateY(4px); }
      5% { opacity: 1; transform: translateY(0); }
      80% { opacity: 1; transform: translateY(0); }
      86% { opacity: 0; transform: translateY(-2px); }
      100% { opacity: 0; transform: translateY(4px); }
    }
    .sq-pop {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqPop ${CYCLE_SEC}s linear infinite backwards;
    }
    .fade-hold {
      animation: fadeInHold ${CYCLE_SEC}s linear infinite backwards;
    }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  `;
}

function wrapSvg({ width, height, theme, ariaLabel, css, body }) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(ariaLabel)}">`,
    `  <style>${css}</style>`,
    `  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>`,
    body,
    `</svg>\n`
  ].join('\n');
}

function sampleBadge(theme, x, y) {
  return [
    `<g class="fade-hold" style="animation-delay: 0.4s">`,
    `  <rect x="${x}" y="${y}" width="102" height="22" rx="5" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1"/>`,
    `  <rect x="${x + 8}" y="${y + 7}" width="8" height="8" rx="2" fill="${theme.squares[2]}"/>`,
    `  <text x="${x + 22}" y="${y + 15}" font-size="11" font-weight="400" fill="${theme.secondary}">Sample data</text>`,
    `</g>`
  ].join('\n');
}

async function renderHeaderCard(config, portraitGrid, theme) {
  const width = 1280;
  const height = 420;
  const nameText = config.name || config.username;
  const roleText = config.role || '';
  const locationText = config.location || '';
  const handleText = `@${config.username}`;
  const statusText = 'STATUS // ONLINE';

  const usedChars = nameText + roleText + locationText + handleText + statusText + '•';
  const fontCss = await buildFontFaceCss(usedChars, [400, 700]);

  const extraCss = `
    @keyframes nameLight {
      0% { opacity: 0.35; }
      4% { opacity: 1; }
      28% { filter: brightness(1); }
      32% { filter: brightness(1.38); }
      38% { filter: brightness(1); }
      80% { opacity: 1; }
      86% { opacity: 0.35; }
      100% { opacity: 0.35; }
    }
    .name-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameLight ${CYCLE_SEC}s linear infinite backwards;
    }
  `;

  const parts = [];

  // Left: 40x40 portrait grid
  const pX0 = 36;
  const pY0 = 31;
  const pSize = 7;
  const pGap = 2;
  for (let y = 0; y < 40; y += 1) {
    for (let x = 0; x < 40; x += 1) {
      const shadeIdx = portraitGrid[y][x];
      const fill = theme.portraitShades[shadeIdx];
      const delay = ((x + y) * 0.014).toFixed(3);
      const px = pX0 + x * (pSize + pGap);
      const py = pY0 + y * (pSize + pGap);
      parts.push(
        `<rect class="sq-pop" style="animation-delay:${delay}s" x="${px}" y="${py}" width="${pSize}" height="${pSize}" rx="2" fill="${fill}"/>`
      );
    }
  }

  // Divider accent strip
  parts.push(`<rect x="424" y="36" width="2" height="348" rx="1" fill="${theme.border}"/>`);

  // Right: 5x7 pixel font name on a contribution graph grid
  const matrix = renderPixelTextMatrix(nameText);
  const cols = Math.max(43, matrix.width + 8);
  const rows = 11;
  const offsetCol = Math.floor((cols - matrix.width) / 2);
  const offsetRow = 2;
  const gX0 = 462;
  const gY0 = 56;
  const gSize = 14;
  const gGap = 3;
  const rng = mulberry32(1337);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const gx = gX0 + c * (gSize + gGap);
      const gy = gY0 + r * (gSize + gGap);
      const mr = r - offsetRow;
      const mc = c - offsetCol;
      const isName = mr >= 0 && mr < matrix.height && mc >= 0 && mc < matrix.width && matrix.rows[mr][mc];

      const bgLevel = rng() > 0.62 ? (rng() > 0.65 ? 2 : 1) : 0;
      const bgFill = theme.squares[bgLevel];

      if (isName) {
        const delay = (0.28 + mc * 0.028).toFixed(3);
        const nameFill = theme.mode === 'dark' ? theme.squares[4] : theme.squares[3];
        parts.push(
          `<rect x="${gx}" y="${gy}" width="${gSize}" height="${gSize}" rx="3" fill="${bgFill}"/>`,
          `<rect class="name-sq" style="animation-delay:${delay}s" x="${gx}" y="${gy}" width="${gSize}" height="${gSize}" rx="3" fill="${nameFill}"/>`
        );
      } else {
        const delay = ((c * 0.012) + (r * 0.02)).toFixed(3);
        parts.push(
          `<rect class="sq-pop" style="animation-delay:${delay}s" x="${gx}" y="${gy}" width="${gSize}" height="${gSize}" rx="3" fill="${bgFill}"/>`
        );
      }
    }
  }

  // Role & Location underneath
  parts.push(
    `<g class="fade-hold" style="animation-delay:0.85s">`,
    `  <rect x="462" y="276" width="12" height="12" rx="3" fill="${theme.accent}"/>`,
    `  <text x="484" y="287" font-size="20" font-weight="700" fill="${theme.text}">${escapeXml(roleText)}</text>`,
    `  <text x="484" y="320" font-size="15" font-weight="400" fill="${theme.secondary}">${escapeXml(locationText)}  •  ${escapeXml(handleText)}</text>`,
    `</g>`
  );

  // Bottom-right contribution legend
  parts.push(
    `<g class="fade-hold" style="animation-delay:1.05s">`,
    `  <text x="462" y="376" font-size="12" font-weight="400" fill="${theme.secondary}">${escapeXml(statusText)}</text>`
  );
  for (let i = 0; i < 5; i += 1) {
    parts.push(
      `  <rect x="${1146 + i * 18}" y="364" width="12" height="12" rx="3" fill="${theme.squares[i]}"/>`
    );
  }
  parts.push(`</g>`);

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `${nameText} — ${roleText}`,
    css: baseCardCss(fontCss, extraCss),
    body: parts.join('\n  ')
  });
}

async function renderAboutCard(config, theme) {
  const width = 1280;
  const height = 270;
  const commits = (config.about || []).slice(0, 4);
  const title = 'ABOUT // git log --graph --oneline';
  const headTag = '(HEAD -> main)';

  const rows = commits.map((c) => ({
    hash: shortHash(c.message),
    message: c.message,
    date: c.date
  }));

  const usedChars =
    title +
    headTag +
    rows.map((r) => r.hash + r.message + r.date).join('');
  const fontCss = await buildFontFaceCss(usedChars, [400, 700]);

  const lineLen = Math.max(10, (rows.length - 1) * 44);
  const extraCss = `
    @keyframes drawBranch {
      0% { stroke-dashoffset: ${lineLen}; opacity: 0.2; }
      14% { stroke-dashoffset: 0; opacity: 1; }
      80% { stroke-dashoffset: 0; opacity: 1; }
      86% { stroke-dashoffset: 0; opacity: 0; }
      100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch ${CYCLE_SEC}s linear infinite backwards;
    }
  `;

  const parts = [
    `<text x="36" y="42" font-size="13" font-weight="700" fill="${theme.secondary}">${escapeXml(title)}</text>`,
    `<line class="branch-line" x1="50" y1="82" x2="50" y2="${82 + lineLen}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round"/>`
  ];

  rows.forEach((row, i) => {
    const y = 82 + i * 44;
    const delay = (0.15 + i * 0.24).toFixed(3);
    const nodeColor = i === 0 ? theme.accent : theme.squares[3 - Math.min(2, i)];
    const headX = 148;
    const msgX = i === 0 ? 290 : 148;

    parts.push(
      `<rect class="sq-pop" style="animation-delay:${delay}s" x="43" y="${y - 7}" width="14" height="14" rx="3" fill="${nodeColor}"/>`,
      `<g class="fade-hold" style="animation-delay:${delay}s">`,
      `  <text x="74" y="${y + 5}" font-size="14" font-weight="700" fill="${theme.accentStrong}">${escapeXml(row.hash)}</text>`,
      i === 0
        ? `  <text x="${headX}" y="${y + 5}" font-size="14" font-weight="700" fill="${theme.accent}">${escapeXml(headTag)}</text>`
        : '',
      `  <text x="${msgX}" y="${y + 5}" font-size="15" font-weight="400" fill="${theme.text}">${escapeXml(row.message)}</text>`,
      `  <text x="1244" y="${y + 5}" text-anchor="end" font-size="13" font-weight="400" fill="${theme.secondary}">${escapeXml(row.date)}</text>`,
      `</g>`
    );
  });

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: 'About — git log',
    css: baseCardCss(fontCss, extraCss),
    body: parts.filter(Boolean).join('\n  ')
  });
}

async function renderStackCard(config, theme) {
  const width = 1280;
  const tools = (config.stack || []).slice(0, 16);
  const rows = Math.max(1, Math.ceil(tools.length / 8));
  const height = rows === 1 ? 210 : 340;
  const title = 'STACK // tools & technologies';

  const usedChars = title + tools.map((t) => t.name).join('');
  const fontCss = await buildFontFaceCss(usedChars, [400, 700]);

  const extraCss = `
    @keyframes tileFlip {
      0% { opacity: 0; transform: scaleX(0.15); }
      5% { opacity: 1; transform: scaleX(1); }
      80% { opacity: 1; transform: scaleX(1); }
      86% { opacity: 0; transform: scaleX(0.15); }
      100% { opacity: 0; transform: scaleX(0.15); }
    }
    .tile-flip {
      transform-box: fill-box;
      transform-origin: center;
      animation: tileFlip ${CYCLE_SEC}s linear infinite backwards;
    }
  `;

  const parts = [
    `<text x="36" y="42" font-size="13" font-weight="700" fill="${theme.secondary}">${escapeXml(title)}</text>`
  ];

  const tileW = 138;
  const tileH = 114;
  const gap = 14;
  const x0 = 39;
  const y0 = 66;

  tools.forEach((tool, idx) => {
    const row = Math.floor(idx / 8);
    const col = idx % 8;
    const tx = x0 + col * (tileW + gap);
    const ty = y0 + row * (tileH + gap);
    const delay = (idx * 0.07).toFixed(3);
    const iconSvg = getIconSvgContent(tool.icon, theme.text);

    parts.push(
      `<g class="tile-flip" style="animation-delay:${delay}s">`,
      `  <rect x="${tx}" y="${ty}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.5"/>`,
      `  <svg x="${tx + 51}" y="${ty + 22}" width="36" height="36" viewBox="0 0 24 24">${iconSvg}</svg>`,
      `  <text x="${tx + tileW / 2}" y="${ty + 90}" text-anchor="middle" font-size="12" font-weight="700" fill="${theme.text}">${escapeXml(tool.name)}</text>`,
      `</g>`
    );
  });

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: 'Tech Stack',
    css: baseCardCss(fontCss, extraCss),
    body: parts.join('\n  ')
  });
}

async function renderStatsCard(data, theme) {
  const width = 630;
  const height = 340;
  const title = 'STATS // github activity';
  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos }
  ];

  const usedChars =
    title +
    (data.isSample ? 'Sample data' : '') +
    metrics.map((m) => m.label + String(m.value)).join('');
  const fontCss = await buildFontFaceCss(usedChars, [400, 700]);

  const extraCss = `
    @keyframes blockDrop {
      0% { opacity: 0; transform: translateY(-20px); }
      4% { opacity: 1; transform: translateY(0); }
      80% { opacity: 1; transform: translateY(0); }
      86% { opacity: 0; transform: translateY(6px); }
      100% { opacity: 0; transform: translateY(-20px); }
    }
    .block-drop {
      animation: blockDrop ${CYCLE_SEC}s linear infinite backwards;
    }
  `;

  const parts = [
    `<text x="32" y="42" font-size="13" font-weight="700" fill="${theme.secondary}">${escapeXml(title)}</text>`
  ];
  if (data.isSample) {
    parts.push(sampleBadge(theme, 496, 26));
  }

  const colW = 104;
  const startX = 56;
  const baseY = 278;
  const blockW = 46;
  const blockH = 14;
  const blockGap = 4;
  const maxBlocks = 10;

  metrics.forEach((m, mIdx) => {
    const cx = startX + mIdx * colW + blockW / 2;
    const bx = startX + mIdx * colW;
    const blocks =
      m.value <= 0 ? 0 : Math.max(1, Math.min(maxBlocks, Math.ceil(Math.log10(m.value + 1) * 3.1)));

    // Faint placeholder slots for full 10-block tower
    for (let b = 0; b < maxBlocks; b += 1) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      parts.push(
        `<rect x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[0]}" opacity="0.45"/>`
      );
    }

    // Active stacked blocks
    for (let b = 0; b < blocks; b += 1) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 3.9));
      const delay = (mIdx * 0.14 + b * 0.06).toFixed(3);
      parts.push(
        `<rect class="block-drop" style="animation-delay:${delay}s" x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[shadeIdx]}"/>`
      );
    }

    const numY = baseY - blocks * (blockH + blockGap) - 10;
    const numDelay = (mIdx * 0.14 + blocks * 0.06 + 0.08).toFixed(3);
    parts.push(
      `<text class="fade-hold" style="animation-delay:${numDelay}s" x="${cx}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(String(m.value))}</text>`,
      `<text x="${cx}" y="306" text-anchor="middle" font-size="13" font-weight="400" fill="${theme.secondary}">${escapeXml(m.label)}</text>`
    );
  });

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: 'GitHub Stats',
    css: baseCardCss(fontCss, extraCss),
    body: parts.join('\n  ')
  });
}

function allocate100Squares(languages) {
  const top = languages.slice(0, 4);
  const restPct = Math.max(0, 100 - top.reduce((s, l) => s + l.percentage, 0));
  const items = top.map((l) => ({ name: l.name, pct: l.percentage }));
  if (restPct > 0.5 || languages.length > 4) {
    items.push({ name: 'Other', pct: restPct });
  }

  const total = items.reduce((s, i) => s + i.pct, 0) || 1;
  const counts = items.map((i) => Math.floor((i.pct / total) * 100));
  let remainder = 100 - counts.reduce((s, c) => s + c, 0);
  const fracs = items.map((i, idx) => ({ idx, frac: (i.pct / total) * 100 - counts[idx] }));
  fracs.sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder; i += 1) {
    counts[fracs[i % fracs.length].idx] += 1;
  }

  return items.map((item, idx) => ({
    name: item.name,
    pct: ((item.pct / total) * 100).toFixed(1) + '%',
    squares: counts[idx]
  }));
}

async function renderLanguagesCard(data, theme) {
  const width = 630;
  const height = 340;
  const title = 'LANGUAGES // 10x10 share';
  const segments = allocate100Squares(data.languages || []);

  const usedChars =
    title +
    (data.isSample ? 'Sample data' : '') +
    segments.map((s) => s.name + s.pct).join('');
  const fontCss = await buildFontFaceCss(usedChars, [400, 700]);

  const segmentColors = [
    theme.squares[4],
    theme.squares[3],
    theme.squares[2],
    theme.squares[1],
    theme.secondary
  ];

  const flatColors = [];
  segments.forEach((seg, sIdx) => {
    const col = segmentColors[sIdx % segmentColors.length];
    for (let k = 0; k < seg.squares; k += 1) {
      flatColors.push(col);
    }
  });
  while (flatColors.length < 100) flatColors.push(theme.squares[0]);

  const parts = [
    `<text x="32" y="42" font-size="13" font-weight="700" fill="${theme.secondary}">${escapeXml(title)}</text>`
  ];
  if (data.isSample) {
    parts.push(sampleBadge(theme, 496, 26));
  }

  // 10x10 grid on the left
  const gX0 = 36;
  const gY0 = 76;
  const sq = 18;
  const gap = 4;
  for (let idx = 0; idx < 100; idx += 1) {
    const r = Math.floor(idx / 10);
    const c = idx % 10;
    const x = gX0 + c * (sq + gap);
    const y = gY0 + r * (sq + gap);
    const delay = (idx * 0.012).toFixed(3);
    parts.push(
      `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[0]}" opacity="0.5"/>`,
      `<rect class="sq-pop" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${flatColors[idx]}"/>`
    );
  }

  // Legend on the right
  segments.forEach((seg, idx) => {
    const ly = 96 + idx * 42;
    const delay = (0.2 + idx * 0.14).toFixed(3);
    const color = segmentColors[idx % segmentColors.length];
    parts.push(
      `<g class="fade-hold" style="animation-delay:${delay}s">`,
      `  <rect x="292" y="${ly - 12}" width="16" height="16" rx="4" fill="${color}"/>`,
      `  <text x="320" y="${ly + 1}" font-size="15" font-weight="700" fill="${theme.text}">${escapeXml(seg.name)}</text>`,
      `  <text x="594" y="${ly + 1}" text-anchor="end" font-size="14" font-weight="400" fill="${theme.secondary}">${escapeXml(seg.pct)}</text>`,
      `</g>`
    );
  });

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: 'Languages Breakdown',
    css: baseCardCss(fontCss),
    body: parts.join('\n  ')
  });
}

async function renderStreakCard(data, theme) {
  const width = 1280;
  const height = 280;
  const title = 'STREAK // full year contributions';
  const cal = data.calendar;
  const weeks = (cal.weeks || []).slice(-52);
  const longest = cal.streaks?.longest || { count: 0, start: null, end: null };
  const current = cal.streaks?.current || { count: 0, start: null, end: null };

  const statsBoxes = [
    {
      label: 'TOTAL CONTRIBUTIONS',
      value: `${cal.totalContributions} commits`,
      sub: 'Past 52 weeks'
    },
    {
      label: 'CURRENT STREAK',
      value: `${current.count} days`,
      sub: current.count > 0 ? `${formatDateShort(current.start)} – ${formatDateShort(current.end)}` : 'No active streak'
    },
    {
      label: 'LONGEST STREAK',
      value: `${longest.count} days`,
      sub: longest.count > 0 ? `${formatDateShort(longest.start)} – ${formatDateShort(longest.end)}` : '—'
    }
  ];

  const usedChars =
    title +
    (data.isSample ? 'Sample data' : '') +
    statsBoxes.map((b) => b.label + b.value + b.sub).join('');
  const fontCss = await buildFontFaceCss(usedChars, [400, 700]);

  const extraCss = `
    @keyframes streakLit {
      0% { opacity: 0; transform: scale(0.4); }
      4% { opacity: 1; transform: scale(1); filter: brightness(1.35); }
      14% { filter: brightness(1); }
      80% { opacity: 1; transform: scale(1); }
      86% { opacity: 0; transform: scale(0.4); }
      100% { opacity: 0; transform: scale(0.4); }
    }
    .streak-lit {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakLit ${CYCLE_SEC}s linear infinite backwards;
    }
  `;

  const parts = [
    `<text x="36" y="42" font-size="13" font-weight="700" fill="${theme.secondary}">${escapeXml(title)}</text>`
  ];
  if (data.isSample) {
    parts.push(sampleBadge(theme, 720, 26));
  }

  const gX0 = 36;
  const gY0 = 86;
  const sq = 12;
  const gap = 3;
  let streakStep = 0;

  weeks.forEach((week, wIdx) => {
    (week.days || []).forEach((day, dIdx) => {
      const x = gX0 + wIdx * (sq + gap);
      const y = gY0 + dIdx * (sq + gap);
      const inLongest =
        longest.start && longest.end && day.date >= longest.start && day.date <= longest.end;
      const fill = theme.squares[Math.min(4, Math.max(0, day.level || 0))];

      if (inLongest) {
        const delay = (0.65 + streakStep * 0.045).toFixed(3);
        streakStep += 1;
        parts.push(
          `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[0]}"/>`,
          `<rect class="streak-lit" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.accent}" stroke="${theme.text}" stroke-width="1"/>`
        );
      } else {
        const delay = (wIdx * 0.014 + dIdx * 0.01).toFixed(3);
        parts.push(
          `<rect class="sq-pop" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${fill}"/>`
        );
      }
    });
  });

  // Right side summary boxes
  statsBoxes.forEach((box, idx) => {
    const bx = 850;
    const by = 52 + idx * 70;
    const delay = (0.3 + idx * 0.16).toFixed(3);
    parts.push(
      `<g class="fade-hold" style="animation-delay:${delay}s">`,
      `  <rect x="${bx}" y="${by}" width="394" height="58" rx="10" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.5"/>`,
      `  <text x="${bx + 16}" y="${by + 22}" font-size="11" font-weight="700" fill="${theme.secondary}">${escapeXml(box.label)}</text>`,
      `  <text x="${bx + 16}" y="${by + 44}" font-size="16" font-weight="700" fill="${idx === 2 ? theme.accentStrong : theme.text}">${escapeXml(box.value)}</text>`,
      `  <text x="${bx + 378}" y="${by + 43}" text-anchor="end" font-size="12" font-weight="400" fill="${theme.secondary}">${escapeXml(box.sub)}</text>`,
      `</g>`
    );
  });

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: 'Contribution Streak',
    css: baseCardCss(fontCss, extraCss),
    body: parts.join('\n  ')
  });
}

async function renderProjectsHeadingCard(theme) {
  const width = 1280;
  const height = 76;
  const title = 'PROJECTS // selected repositories';
  const sub = 'Click any card to open repository';
  const fontCss = await buildFontFaceCss(title + sub, [400, 700]);

  const parts = [
    `<rect class="sq-pop" style="animation-delay:0s" x="34" y="31" width="14" height="14" rx="3" fill="${theme.accent}"/>`,
    `<text x="60" y="43" font-size="15" font-weight="700" fill="${theme.text}">${escapeXml(title)}</text>`,
    `<text x="1080" y="43" text-anchor="end" font-size="12" font-weight="400" fill="${theme.secondary}">${escapeXml(sub)}</text>`
  ];

  for (let i = 0; i < 6; i += 1) {
    const shade = theme.squares[Math.min(4, i % 5)];
    parts.push(
      `<rect class="sq-pop" style="animation-delay:${(0.1 + i * 0.08).toFixed(3)}s" x="${1110 + i * 22}" y="31" width="14" height="14" rx="3" fill="${shade}"/>`
    );
  }

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: 'Selected Projects',
    css: baseCardCss(fontCss),
    body: parts.join('\n  ')
  });
}

async function renderProjectCard(project, index, theme) {
  const width = 630;
  const height = 210;
  const lines = wrapText(project.description, 52).slice(0, 2);
  const tags = (project.tags || []).slice(0, 3);
  const usedChars =
    project.name + lines.join('') + (project.language || '') + tags.join('');
  const fontCss = await buildFontFaceCss(usedChars, [400, 700]);

  const parts = [
    `<rect class="sq-pop" style="animation-delay:0.05s" x="30" y="30" width="14" height="14" rx="3" fill="${theme.accent}"/>`,
    `<text class="fade-hold" style="animation-delay:0.08s" x="54" y="43" font-size="19" font-weight="700" fill="${theme.text}">${escapeXml(project.name)}</text>`,
    `<g class="fade-hold" style="animation-delay:0.16s">`,
    ...lines.map(
      (line, i) =>
        `  <text x="30" y="${84 + i * 24}" font-size="14" font-weight="400" fill="${theme.secondary}">${escapeXml(line)}</text>`
    ),
    `</g>`,
    `<g class="fade-hold" style="animation-delay:0.24s">`,
    `  <rect x="30" y="160" width="12" height="12" rx="3" fill="${theme.squares[3]}"/>`,
    `  <text x="50" y="171" font-size="13" font-weight="700" fill="${theme.text}">${escapeXml(project.language || '')}</text>`
  ];

  // Tag pills aligned from right
  let rightCursor = 600;
  for (let i = tags.length - 1; i >= 0; i -= 1) {
    const tag = tags[i];
    const pillW = Math.max(64, tag.length * 8.5 + 24);
    const px = rightCursor - pillW;
    parts.push(
      `  <rect x="${px}" y="153" width="${pillW}" height="24" rx="6" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1"/>`,
      `  <text x="${px + pillW / 2}" y="169" text-anchor="middle" font-size="11" font-weight="700" fill="${theme.secondary}">${escapeXml(tag)}</text>`
    );
    rightCursor = px - 8;
  }
  parts.push(`</g>`);

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `Project: ${project.name}`,
    css: baseCardCss(fontCss),
    body: parts.join('\n  ')
  });
}

async function renderLinkCard(link, index, theme) {
  const width = 305;
  const height = 92;
  const usedChars = (link.name || '') + (link.handle || '');
  const fontCss = await buildFontFaceCss(usedChars, [400, 700]);
  const iconSvg = getIconSvgContent(link.icon, theme.text);
  const delay = (index * 0.1).toFixed(3);

  const handleText = link.handle || '';
  const handleSize = handleText.length > 20 ? 10.5 : 12;

  const parts = [
    `<g class="fade-hold" style="animation-delay:${delay}s">`,
    `  <rect x="20" y="22" width="48" height="48" rx="10" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.5"/>`,
    `  <svg x="32" y="34" width="24" height="24" viewBox="0 0 24 24">${iconSvg}</svg>`,
    `  <text x="82" y="42" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(link.name)}</text>`,
    `  <text x="82" y="64" font-size="${handleSize}" font-weight="400" fill="${theme.secondary}">${escapeXml(handleText)}</text>`,
    `</g>`,
    `<rect class="sq-pop" style="animation-delay:${(0.15 + index * 0.1).toFixed(3)}s" x="275" y="16" width="12" height="12" rx="3" fill="${theme.accent}"/>`
  ];

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: `${link.name} link`,
    css: baseCardCss(fontCss),
    body: parts.join('\n  ')
  });
}

async function renderFooterCard(theme) {
  const width = 1280;
  const height = 110;
  const cmd = '$ git push origin main';
  const done = 'Everything up-to-date';
  const fontCss = await buildFontFaceCss(cmd + done, [400, 700]);

  const parts = [
    `<text x="36" y="61" font-size="15" font-weight="700" fill="${theme.text}">${escapeXml(cmd)}</text>`
  ];

  const barCount = 26;
  const barX0 = 310;
  const barY = 48;
  const sq = 14;
  const gap = 5;
  for (let i = 0; i < barCount; i += 1) {
    const x = barX0 + i * (sq + gap);
    const delay = (0.1 + i * 0.045).toFixed(3);
    const shade = theme.squares[Math.min(4, 1 + Math.floor((i / barCount) * 3.9))];
    parts.push(
      `<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[0]}"/>`,
      `<rect class="sq-pop" style="animation-delay:${delay}s" x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3" fill="${shade}"/>`
    );
  }

  parts.push(
    `<g class="fade-hold" style="animation-delay:1.3s">`,
    `  <rect x="988" y="48" width="14" height="14" rx="3" fill="${theme.accent}"/>`,
    `  <text x="1244" y="61" text-anchor="end" font-size="15" font-weight="700" fill="${theme.accentStrong}">${escapeXml(done)}</text>`,
    `</g>`
  );

  return wrapSvg({
    width,
    height,
    theme,
    ariaLabel: 'git push origin main — Everything up-to-date',
    css: baseCardCss(fontCss),
    body: parts.join('\n  ')
  });
}

function pictureTag(name, widthAttr, alt) {
  return [
    `<picture>`,
    `  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />`,
    `  <img src="profile/cards/${name}-light.svg" width="${widthAttr}" alt="${escapeXml(alt)}" />`,
    `</picture>`
  ].join('\n');
}

function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, offset) => {
      const idx = i + offset + 1;
      return `<a href="${escapeXml(p.url)}">\n${pictureTag(`project-${idx}`, '49%', `Project: ${p.name}`)}\n</a>`;
    });
    projectRows.push(`<p align="center">\n${pair.join('\n')}\n</p>`);
  }

  const linkItems = links.map((l, idx) => {
    return `<a href="${escapeXml(l.url)}">\n${pictureTag(`link-${idx + 1}`, '23%', `${l.name}: ${l.handle || l.url}`)}\n</a>`;
  });

  return [
    `<div align="center">`,
    ``,
    pictureTag('header', '100%', `${config.name} — ${config.role}`),
    ``,
    pictureTag('about', '100%', `About ${config.name} as git log`),
    ``,
    pictureTag('stack', '100%', `Tech stack`),
    ``,
    `<p align="center">`,
    pictureTag('stats', '49%', `GitHub stats for ${config.username}`),
    pictureTag('languages', '49%', `Languages breakdown for ${config.username}`),
    `</p>`,
    ``,
    pictureTag('streak', '100%', `Contribution streak for ${config.username}`),
    ``,
    pictureTag('projects-heading', '100%', `Selected projects`),
    ``,
    ...projectRows,
    ``,
    `<p align="center">`,
    ...linkItems,
    `</p>`,
    ``,
    pictureTag('footer', '100%', `git push origin main — Everything up-to-date`),
    ``,
    `</div>`,
    ``
  ].join('\n');
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  let data;
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    data = { ...JSON.parse(raw), isSample: false };
  } catch {
    data = getSampleData(config.username);
  }

  const avatarPath = path.join(ROOT, config.avatar || 'profile/avatar.png');
  const portraitGrid = await buildPortraitGrid(avatarPath, config.avatarCrop);

  await fs.mkdir(CARDS_DIR, { recursive: true });
  const existing = await fs.readdir(CARDS_DIR);
  for (const file of existing) {
    if (file.endsWith('.svg')) {
      await fs.unlink(path.join(CARDS_DIR, file));
    }
  }

  const renderers = [
    ['header', (t) => renderHeaderCard(config, portraitGrid, t)],
    ['about', (t) => renderAboutCard(config, t)],
    ['stack', (t) => renderStackCard(config, t)],
    ['stats', (t) => renderStatsCard(data, t)],
    ['languages', (t) => renderLanguagesCard(data, t)],
    ['streak', (t) => renderStreakCard(data, t)],
    ['projects-heading', (t) => renderProjectsHeadingCard(t)],
    ...(config.projects || []).slice(0, 4).map((p, i) => [`project-${i + 1}`, (t) => renderProjectCard(p, i, t)]),
    ...(config.links || []).slice(0, 4).map((l, i) => [`link-${i + 1}`, (t) => renderLinkCard(l, i, t)]),
    ['footer', (t) => renderFooterCard(t)]
  ];

  for (const [name, fn] of renderers) {
    for (const mode of ['light', 'dark']) {
      const svg = await fn(THEMES[mode]);
      const outPath = path.join(CARDS_DIR, `${name}-${mode}.svg`);
      await fs.writeFile(outPath, svg, 'utf8');
    }
  }

  await fs.writeFile(README_PATH, buildReadme(config), 'utf8');
  console.log(`Rendered ${renderers.length * 2} SVG cards into profile/cards/ and updated README.md (${data.isSample ? 'sample data' : 'live GitHub data'}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
