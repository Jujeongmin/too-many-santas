// How dances follow each other. Many clips are short loops (1 to 2 s): changing only every few seconds made the same
// short move repeat over and over. Each clip now holds about its own length, and a pick skips the last few clips.

/** seconds a clip of `dur` seconds holds before the next: whole loops, at least 2.5 s, at most 8 s */
export function holdFor(dur: number): number {
  const d = Math.max(0.2, dur);
  return Math.min(8, Math.round(d * Math.max(1, Math.ceil(2.5 / d - 1e-9)) * 100) / 100);
}

/** a clip index out of n, not one of the last few in `recent` (newest last): about a third of them, up to 6 */
export function pickFresh(n: number, recent: readonly number[], rand: () => number = Math.random): number {
  if (n <= 1) return 0;
  const avoid = new Set(recent.slice(-Math.max(1, Math.min(6, Math.floor(n / 3))))), pool: number[] = [];
  for (let i = 0; i < n; i++) if (!avoid.has(i)) pool.push(i);
  return pool[Math.floor(rand() * pool.length)] ?? 0;
}
