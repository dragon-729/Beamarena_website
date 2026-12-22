const play = (id: string, frames: Keyframe[], ms: number) => document.getElementById(id)!.animate(frames, ms);
export function shotEffect(hit: boolean): void {
  play('flash', [{ opacity: 0.8 }, { opacity: 0 }], 90);
  play('cross', [{ transform: 'scale(1.6)' }, { transform: 'scale(1)' }], 120);
  play('gun', [{ transform: 'translateY(22px) rotate(-8deg)' }, { transform: 'none' }], 140);
  play('bolt', [{ opacity: 1, transform: 'translateY(0) scale(1.4)' }, { opacity: 0, transform: 'translateY(calc(70px - 50vh)) scale(.3)' }], 220);
  if (hit) play('mark', [{ opacity: 1 }, { opacity: 0 }], 220);
}
