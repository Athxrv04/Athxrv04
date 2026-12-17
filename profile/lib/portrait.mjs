import sharp from 'sharp';

export async function buildPortraitGrid(avatarPath, crop = {}) {
  const image = sharp(avatarPath);
  const meta = await image.metadata();
  const width = meta.width || 512;
  const height = meta.height || 512;

  const leftFrac = crop.left ?? 0.14;
  const topFrac = crop.top ?? 0.03;
  const sizeFrac = crop.size ?? 0.48;

  const extractSize = Math.max(40, Math.round(Math.min(width, height) * sizeFrac));
  const left = Math.max(0, Math.min(width - extractSize, Math.round(width * leftFrac)));
  const top = Math.max(0, Math.min(height - extractSize, Math.round(height * topFrac)));

  const { data, info } = await sharp(avatarPath)
    .extract({ left, top, width: extractSize, height: extractSize })
    .resize(40, 40, { fit: 'cover' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const fgLuminances = [];
  const pixels = [];

  for (let i = 0; i < info.width * info.height; i += 1) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const a = data[i * 4 + 3];

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    const isBackground = a < 30 || (lum > 243 && sat < 18);
    pixels.push({ isBackground, lum });
    if (!isBackground) {
      fgLuminances.push(lum);
    }
  }

  fgLuminances.sort((a, b) => a - b);
  const low = fgLuminances[Math.floor(fgLuminances.length * 0.04)] ?? 20;
  const high = fgLuminances[Math.floor(fgLuminances.length * 0.96)] ?? 230;
  const span = Math.max(1, high - low);

  const grid = [];
  for (let y = 0; y < 40; y += 1) {
    const row = [];
    for (let x = 0; x < 40; x += 1) {
      const p = pixels[y * 40 + x];
      if (p.isBackground) {
        row.push(0);
      } else {
        // 0..1 where 0 is brightest foreground and 1 is darkest foreground
        const norm = Math.max(0, Math.min(1, 1 - (p.lum - low) / span));
        const shade = Math.min(7, Math.max(1, Math.floor(norm * 6.999) + 1));
        row.push(shade);
      }
    }
    grid.push(row);
  }

  return grid;
}
