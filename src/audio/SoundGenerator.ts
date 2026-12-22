const SOUNDS = { fire: [900, 120, 0.12], hit: [1500, 900, 0.06], kill: [300, 40, 0.35], reload: [200, 600, 0.15], shield: [300, 900, 0.4], grenade: [120, 30, 0.6], hurt: [160, 60, 0.2], start: [440, 880, 0.3], end: [880, 220, 0.7] } as const;
export class SoundGenerator {
  private ctx: AudioContext | null = null;
  enabled = true; volume = 1;
  unlock(): void { this.ctx ??= new AudioContext(); void this.ctx.resume(); }
  play(name: keyof typeof SOUNDS): void {
    const c = this.ctx; if (!c || !this.enabled || this.volume <= 0) return;
    const [from, to, len] = SOUNDS[name], o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.15 * this.volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len);
  }
}
