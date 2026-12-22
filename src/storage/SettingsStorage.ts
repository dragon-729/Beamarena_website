const IDS = ['level', 'snd', 'vol', 'vib', 'lefty', 'sens', 'gfx'];
export function bindSettings(): void {
  for (const id of IDS) {
    const el = document.getElementById(id) as HTMLInputElement;
    const box = el.type === 'checkbox', key = `beamarena.set.${id}`;
    try {
      const v = localStorage.getItem(key);
      if (v !== null) { if (box) el.checked = v === '1'; else el.value = v; }
    } catch { /* storage blocked: defaults */ }
    el.addEventListener('change', () => { try { localStorage.setItem(key, box ? (el.checked ? '1' : '0') : el.value); } catch { /* not saved */ } });
  }
}
