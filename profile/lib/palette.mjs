export const THEMES = {
  light: {
    mode: 'light',
    card: '#F4F8FC',
    border: '#D3E1F0',
    text: '#0B1524',
    secondary: '#566B82',
    tileBg: '#EAF1F9',
    squares: ['#E1EBF5', '#B9D6F7', '#6BA8F0', '#1668E3', '#0B3F99'],
    // 7 shades for 40x40 portrait: index 0 = background (empty), 1..7 = lightest to darkest
    portraitShades: [
      '#E1EBF5',
      '#CFE2F7',
      '#A4CBF5',
      '#74AEF0',
      '#3E8AE8',
      '#1668E3',
      '#0E4CB5',
      '#082E73'
    ],
    sweepHighlight: '#FFFFFF',
    accent: '#1668E3',
    accentStrong: '#0B3F99',
    accentSoft: '#B9D6F7'
  },
  dark: {
    mode: 'dark',
    card: '#0A1018',
    border: '#1B2838',
    text: '#F4F8FC',
    secondary: '#8A9FB5',
    tileBg: '#101926',
    squares: ['#131E2E', '#113266', '#1652B0', '#2575F0', '#60A5FA'],
    // Flipped shades for dark mode: index 0 = empty, 1..7 = darkest to brightest so face highlights pop
    portraitShades: [
      '#131E2E',
      '#0F2547',
      '#113266',
      '#164694',
      '#1B5EC9',
      '#2575F0',
      '#60A5FA',
      '#A6CEFF'
    ],
    sweepHighlight: '#EEF6FF',
    accent: '#2575F0',
    accentStrong: '#60A5FA',
    accentSoft: '#113266'
  }
};

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function shortHash(text) {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const str = String(text ?? '');
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex = ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
  return hex.slice(0, 7);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
