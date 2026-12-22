export function saveBest(level: string, score: number): number {
  let best = score;
  try {
    const key = `beamarena.best.${level}`;
    best = Math.max(score, Number(localStorage.getItem(key)) || 0);
    localStorage.setItem(key, String(best));
  } catch { /* storage blocked: show this match only */ }
  return best;
}
