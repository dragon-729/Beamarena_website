export type Hsv = [number, number, number];
export function rgbToHsv(r: number, g: number, b: number): Hsv {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = d === 0 ? 0 : max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return [h, max ? d / max : 0, max / 255];
}
export const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
/** null when the sample is too dull or dark to identify */
export function calibrate(px: Uint8ClampedArray): Hsv | null {
  let x = 0, y = 0, s = 0, v = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) {
    const c = rgbToHsv(px[i]!, px[i + 1]!, px[i + 2]!);
    if (c[1] < 0.45 || c[2] < 0.25) continue;
    x += Math.cos(c[0] * Math.PI / 180); y += Math.sin(c[0] * Math.PI / 180); s += c[1]; v += c[2]; n++;
  }
  if (n < px.length / 8) return null; // under half the pixels
  return [(Math.atan2(y, x) * 180 / Math.PI + 360) % 360, s / n, v / n];
}
export function identify(px: Uint8ClampedArray, bands: { id: number; hsv: Hsv }[]): number {
  const hits = bands.map(b => ({ id: b.id, n: 0, hsv: b.hsv }));
  for (let i = 0; i < px.length; i += 4) {
    const [h, s, v] = rgbToHsv(px[i]!, px[i + 1]!, px[i + 2]!);
    for (const b of hits) if (hueGap(h, b.hsv[0]) <= 14 && s >= b.hsv[1] * 0.6 && v >= b.hsv[2] * 0.5) b.n++;
  }
  hits.sort((a, b) => b.n - a.n);
  const top = hits[0];
  return top && top.n >= px.length / 4 * 0.2 && top.n >= 2 * (hits[1]?.n ?? 0) ? top.id : -1;
}
