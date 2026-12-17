import * as simpleIcons from 'simple-icons';

const LINE_ICONS = {
  linkedin: [
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1.9"/>',
    '<line x1="8" y1="10.5" x2="8" y2="17" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    '<circle cx="8" cy="7.3" r="1.1" fill="currentColor"/>',
    '<path d="M12 17v-6.5M12 13a3 3 0 0 1 5.5 1.5V17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
  ].join(''),
  email: [
    '<rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/>',
    '<path d="M4 6.5l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
  ].join(''),
  mail: [
    '<rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/>',
    '<path d="M4 6.5l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
  ].join(''),
  default: [
    '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5.5l-3 13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
  ].join('')
};

export function getIconSvgContent(slug, color) {
  const normalized = String(slug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  if (normalized) {
    const key = 'si' + normalized[0].toUpperCase() + normalized.slice(1);
    const icon = simpleIcons[key];
    if (icon?.path) {
      return `<path d="${icon.path}" fill="${color}"/>`;
    }
  }

  const line = LINE_ICONS[normalized] || LINE_ICONS.default;
  return `<g color="${color}">${line}</g>`;
}
