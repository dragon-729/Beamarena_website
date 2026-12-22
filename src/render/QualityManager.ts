export type Gfx = 'auto' | 'low' | 'high';
const SCALES = [0.6, 0.8, 1];
/** drops resolution after 1 s of slow frames, raises it only after 5 s of fast ones */
export class QualityManager {
  private level = 2; private slow = 0; private fast = 0; private mode: Gfx = 'auto';
  reset(mode: Gfx, memoryGb = 4, dpr = 1): number {
    this.mode = mode; this.slow = this.fast = 0;
    if (mode === 'high') return Math.min(dpr, 1.5);
    this.level = mode === 'low' ? 0 : memoryGb <= 3 ? 1 : 2;
    return SCALES[this.level]!;
  }
  /** one call per 0.5 s FPS window; returns a new scale or null */
  sample(fps: number): number | null {
    if (this.mode !== 'auto') return null;
    this.slow = fps < 45 ? this.slow + 1 : 0; this.fast = fps > 55 ? this.fast + 1 : 0;
    if (this.slow >= 2 && this.level > 0) { this.slow = 0; return SCALES[--this.level]!; }
    if (this.fast >= 10 && this.level < 2) { this.fast = 0; return SCALES[++this.level]!; }
    return null;
  }
}
