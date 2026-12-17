import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');
const PORT = Number(process.env.PORT || 4173);

function renderColumn(mode, config) {
  const bg = mode === 'dark' ? '#0d1117' : '#ffffff';
  const fg = mode === 'dark' ? '#e6edf3' : '#1f2328';
  const border = mode === 'dark' ? '#30363d' : '#d0d7de';
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const img = (name, w, alt) =>
    `<img src="/cards/${name}-${mode}.svg" style="width:${w};vertical-align:top;" alt="${alt}" />`;

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, offset) => {
      const idx = i + offset + 1;
      return `<a href="${p.url || '#'}" target="_blank" rel="noreferrer">${img(`project-${idx}`, '49%', p.name || `Project ${idx}`)}</a>`;
    });
    projectRows.push(`<div class="row-2">\n          ${pair.join('\n          ')}\n        </div>`);
  }

  return `
    <section class="readme-wrap" style="background:${bg};color:${fg};border:1px solid ${border};">
      <div class="mode-badge">${mode.toUpperCase()} MODE (896px GitHub README width)</div>
      <div class="stack">
        ${img('header', '100%', 'Header')}
        ${img('about', '100%', 'About')}
        ${img('stack', '100%', 'Stack')}
        <div class="row-2">
          ${img('stats', '49%', 'Stats')}
          ${img('languages', '49%', 'Languages')}
        </div>
        ${img('streak', '100%', 'Streak')}
        ${img('projects-heading', '100%', 'Projects heading')}
        ${projectRows.join('\n        ')}
        <div class="row-4">
          ${links
            .map(
              (l, i) =>
                `<a href="${l.url}" target="_blank" rel="noreferrer">${img(`link-${i + 1}`, '23%', l.name)}</a>`
            )
            .join('\n          ')}
        </div>
        ${img('footer', '100%', 'Footer')}
      </div>
    </section>
  `;
}

async function buildHtml() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.username} — Profile SVG Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 20px 60px;
      background: #161b22;
      color: #e6edf3;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    }
    .toolbar {
      max-width: 896px;
      margin: 0 auto 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .toolbar h1 { font-size: 16px; margin: 0; font-weight: 600; }
    .btns { display: flex; gap: 8px; }
    button {
      background: #21262d;
      color: #e6edf3;
      border: 1px solid #30363d;
      padding: 6px 12px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 13px;
    }
    button.active { background: #1668E3; border-color: #1668E3; color: #fff; }
    .readme-wrap {
      max-width: 896px;
      margin: 0 auto 32px;
      padding: 24px 32px;
      border-radius: 8px;
    }
    .mode-badge {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.06em;
      opacity: 0.7;
      margin-bottom: 14px;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
      text-align: center;
    }
    .row-2, .row-4 {
      display: block;
      text-align: center;
    }
    .row-2 a, .row-4 a { display: contents; text-decoration: none; }
    img { height: auto; border-radius: 10px; }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>GitHub Profile README Preview (${config.username})</h1>
    <div class="btns">
      <button id="btn-both" class="active" onclick="setView('both')">Light + Dark</button>
      <button id="btn-light" onclick="setView('light')">Light</button>
      <button id="btn-dark" onclick="setView('dark')">Dark</button>
    </div>
  </div>
  <div id="view-light">${renderColumn('light', config)}</div>
  <div id="view-dark">${renderColumn('dark', config)}</div>
  <script>
    function setView(v) {
      document.getElementById('view-light').classList.toggle('hidden', v === 'dark');
      document.getElementById('view-dark').classList.toggle('hidden', v === 'light');
      for (const id of ['both', 'light', 'dark']) {
        document.getElementById('btn-' + id).classList.toggle('active', id === v);
      }
    }
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  try {
    if (urlPath === '/' || urlPath === '/index.html') {
      const html = await buildHtml();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (urlPath.startsWith('/cards/') && urlPath.endsWith('.svg')) {
      const fileName = path.basename(urlPath);
      const svgPath = path.join(CARDS_DIR, fileName);
      const svg = await fs.readFile(svgPath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
      res.end(svg);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500);
    res.end(err.message);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}/`);
});
