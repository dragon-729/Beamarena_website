export class PerformanceMonitor {
  private frames = 0; private time = 0;
  constructor(private el: HTMLElement) {}
  frame(dt: number, calls: number, tris: number, info: string): number | null {
    this.frames++; this.time += dt;
    if (this.time < 0.5) return null;
    const fps = this.frames / this.time;
    this.el.textContent = `${Math.round(this.frames / this.time)} FPS, ${(this.time / this.frames * 1000).toFixed(1)} ms, ${calls} calls, ${tris} tris, ${info}`;
    this.frames = 0; this.time = 0;
    return fps;
  }
}
