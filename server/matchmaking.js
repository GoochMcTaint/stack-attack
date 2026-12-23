// Skill-based queue. Each player accepts opponents within a rating range that widens
// the longer they wait, so close matches come first and nobody waits forever.
export const RANGE = { start: 75, perSecond: 15, max: 600 };

export class Matchmaker {
  constructor() { this.queue = []; } // { id, rating, since }

  add(id, rating, now) {
    this.remove(id);
    this.queue.push({ id, rating, since: now });
  }
  remove(id) { this.queue = this.queue.filter((q) => q.id !== id); }
  range(q, now) { return Math.min(RANGE.max, Math.round(RANGE.start + RANGE.perSecond * (now - q.since) / 1000)); }

  // Returns pairs of ids. Longest-waiting players pick first, nearest rating wins.
  tick(now) {
    const pairs = [], used = new Set();
    for (const a of this.queue) { // already in arrival order
      if (used.has(a.id)) continue;
      let best = null, gap = Infinity;
      for (const b of this.queue) {
        if (b === a || used.has(b.id)) continue;
        const d = Math.abs(a.rating - b.rating);
        // Both must accept the gap, so a newcomer is not handed to a desperate veteran.
        if (d <= Math.min(this.range(a, now), this.range(b, now)) && d < gap) { best = b; gap = d; }
      }
      if (best) { used.add(a.id); used.add(best.id); pairs.push([a.id, best.id]); }
    }
    this.queue = this.queue.filter((q) => !used.has(q.id));
    return pairs;
  }
}
