export const STEP = 1 / 60;
export class FixedStep {
  private acc = 0;
  /** dt in seconds; long stalls are clamped to avoid a catch-up spiral */
  advance(dt: number, update: (step: number) => void): void {
    this.acc += Math.min(Math.max(dt, 0), 0.25);
    while (this.acc >= STEP - 1e-9) { update(STEP); this.acc -= STEP; }
  }
}
