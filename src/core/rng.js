// Seeded RNG (mulberry32). Identical results on every OS and JS engine.
export class Rng {
  constructor(seed) { this.s = seed | 0; }
  next() {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }
  int(n) { return this.next() % n; }
}
