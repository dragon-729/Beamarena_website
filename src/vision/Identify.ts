import type * as FaceApi from '@vladmandic/face-api';

export interface Profile { face: number[]; cloth: number[] }
type Known = { id: number; profile: Profile | null };
const MODELS = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model';

let api: Promise<typeof FaceApi> | undefined;
export const loadFace = () => api ??= import('@vladmandic/face-api').then(async f => {
  await Promise.all([f.nets.tinyFaceDetector, f.nets.faceLandmark68TinyNet, f.nets.faceRecognitionNet].map(n => n.loadFromUri(MODELS)));
  return f;
}).catch(e => { api = undefined; throw e; });

export async function faces(input: HTMLCanvasElement) {
  const f = await loadFace();
  return f.detectAllFaces(input, new f.TinyFaceDetectorOptions({ inputSize: 416 })).withFaceLandmarks(true).withFaceDescriptors();
}

/** 12 hue bins, then black, grey, white; sums to 1 */
export function histogram(px: Uint8ClampedArray): number[] {
  const bins = new Array<number>(15).fill(0);
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i]!, g = px[i + 1]!, b = px[i + 2]!;
    const max = Math.max(r, g, b), c = max - Math.min(r, g, b);
    let bin: number;
    if (max < 50) bin = 12;
    else if (c / max < 0.25) bin = max > 180 ? 14 : 13;
    else {
      const h = max === r ? (g - b) / c : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
      bin = Math.floor(((h + 6) % 6) * 2) % 12;
    }
    bins[bin]! += 4 / px.length;
  }
  return bins;
}

export function matchCloth(seen: number[], list: Known[]): number {
  const score = list.map(p => ({ id: p.id, s: seen.reduce((sum, v, i) => sum + Math.min(v, p.profile!.cloth[i]!), 0) })).sort((a, b) => b.s - a.s);
  return score[0] && score[0].s > 0.65 && score[0].s - (score[1]?.s ?? 0) > 0.1 ? score[0].id : -1;
}

export function matchFace(seen: ArrayLike<number>, list: Known[]): number {
  let id = -1, best = 0.55;
  for (const p of list) {
    const d = Math.hypot(...p.profile!.face.map((v, i) => v - seen[i]!));
    if (d < best) { best = d; id = p.id; }
  }
  return id;
}

export async function profileFromPhoto(file: File): Promise<Profile> {
  const img = await createImageBitmap(file), k = Math.min(1, 900 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0, c.width, c.height);
  const found = await faces(c);
  if (found.length !== 1) throw new Error('Use a clear photo with exactly one face.');
  const b = found[0]!.detection.box;
  const x = Math.max(0, b.x), y = b.y + b.height * 1.5;
  const h = Math.min(b.height * 1.5, c.height - y);
  if (h < b.height * 0.5) throw new Error('Your clothes must be visible. Use a half or full body photo.');
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return { face: Array.from(found[0]!.descriptor, round), cloth: histogram(g.getImageData(x, y, Math.min(b.width, c.width - x), h).data).map(round) };
}
