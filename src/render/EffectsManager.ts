const play = (id: string, frames: Keyframe[], ms: number) => document.getElementById(id)!.animate(frames, ms);
export function shotEffect(hit: boolean): void {
  play('flash', [{ opacity: 0.8 }, { opacity: 0 }], 90);
  play('cross', [{ transform: 'scale(1.6)' }, { transform: 'scale(1)' }], 120);
  if (hit) play('mark', [{ opacity: 1 }, { opacity: 0 }], 220);
}
