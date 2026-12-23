export const START_RATING = 1200;

// Elo, with bigger steps for a player's first games so skill is found quickly.
const kFor = (p) => (p.games < 10 ? 64 : p.games < 30 ? 40 : 24);

export function rate(a, b, scoreA) { // scoreA: 1 win, 0.5 draw, 0 loss
  const expected = 1 / (1 + 10 ** ((b.rating - a.rating) / 400));
  const da = Math.round(kFor(a) * (scoreA - expected));
  const db = Math.round(kFor(b) * (expected - scoreA));
  a.rating += da; b.rating += db;
  a.games++; b.games++;
  return [da, db];
}

// Keeps players in memory. server/file-store.js adds saving; a database version
// only needs the same three methods.
export class RatingStore {
  constructor() { this.players = new Map(); }
  login(token, name) {
    let p = this.players.get(token);
    if (!p) {
      const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
      p = { token: id, name: 'Player', rating: START_RATING, games: 0 };
      this.players.set(p.token, p);
    }
    if (typeof name === 'string' && name.trim()) p.name = name.trim().slice(0, 16);
    return p;
  }
  forget(token) { this.players.delete(token); }
  save() {}
}
