import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const FONT_DIR = path.join(ROOT, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');

const fontBuffers = new Map();

async function getFontBuffer(weight) {
  if (fontBuffers.has(weight)) return fontBuffers.get(weight);
  const file = path.join(FONT_DIR, `jetbrains-mono-latin-${weight}-normal.woff2`);
  const buf = await fs.readFile(file);
  fontBuffers.set(weight, buf);
  return buf;
}

export async function buildFontFaceCss(usedText, weights = [400, 700]) {
  const uniqueChars = Array.from(new Set([' ', ...String(usedText ?? '')])).join('');
  const rules = [];

  for (const weight of weights) {
    const buf = await getFontBuffer(weight);
    const subset = await subsetFont(buf, uniqueChars, { targetFormat: 'woff2' });
    const b64 = Buffer.from(subset).toString('base64');
    rules.push(
      `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: ${weight}; src: url('data:font/woff2;base64,${b64}') format('woff2'); }`
    );
  }

  return rules.join('\n    ');
}
