import { Matchmaker } from './matchmaking.js';
import { RatingStore, rate } from './ratings.js';
import { Room } from './room.js';
import { canPlay } from '../src/shared/roster.js';
import { cleanWear } from '../src/shared/items.js';
import { PROTOCOL } from '../src/net/protocol.js';
import { cleanPicture } from '../src/shared/pictures.js';

const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L or O
const random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

// Lobbies, quick match and rooms. Knows nothing about sockets or files, so it runs
// behind WebSockets (server.js), inside the desktop app, or in a test.
export class Hub {
  constructor(store = new RatingStore()) {
    this.store = store;
    this.maker = new Matchmaker();
    this.online = new Map(); // token -> connection
    this.lobbies = new Map(); // code -> connection of the host
  }

  // send(msg) delivers to this player; close() drops them. Returns the connection's two events.
  connect(send, close) {
    const c = { send, close, player: null, room: null, side: 0, char: null, code: null, browsing: false };
    return {
      message: (m) => { if (m && typeof m === 'object') this.receive(c, m); else close(); },
      closed: () => this.drop(c),
    };
  }

  receive(c, m) {
    if (m.t === 'hello' && !c.player) {
      if (m.v !== PROTOCOL) { c.send({ t: 'error', text: 'This game and the server are different versions.' }); return c.close(); }
      c.player = this.store.login(m.token, m.name);
      this.online.get(c.player.token)?.close(); // one connection per player
      this.online.set(c.player.token, c);
      return c.send({ t: 'welcome', token: c.player.token, rating: c.player.rating });
    }
    if (!c.player) return;
    if (m.t === 'in') return c.room?.input(c.side, m.f, m.b, Date.now());
    if (m.t === 'hash') return c.room?.hash(c.side, m.f, m.h);
    if (c.room) return;
    if (m.t === 'browse') { c.browsing = true; return c.send(this.list()); }
    if (m.t === 'leave') return this.idle(c);
    // Everything below puts the player in line for a match, so a character is required.
    if (!canPlay(m.char)) return c.send({ t: 'error', text: 'Pick a character first.' });
    c.char = m.char; c.wear = cleanWear(m.wear); c.pic = cleanPicture(m.pic, `pic-${m.char}`);
    if (m.t === 'open') {
      this.idle(c);
      do c.code = Array.from({ length: 4 }, () => CODE[random(CODE.length)]).join(''); while (this.lobbies.has(c.code));
      this.lobbies.set(c.code, c);
      c.send({ t: 'lobby', code: c.code });
      this.announce();
    } else if (m.t === 'join') {
      const host = this.lobbies.get(String(m.code).trim().toUpperCase());
      if (!host || host === c) return c.send({ t: 'error', text: 'That lobby is no longer open.' });
      this.idle(c); this.idle(host);
      this.start(host, c, false);
    } else if (m.t === 'queue') {
      this.idle(c);
      this.maker.add(c.player.token, c.player.rating, Date.now());
    }
  }

  list() {
    return { t: 'lobbies', list: [...this.lobbies].map(([code, h]) => ({ code, name: h.player.name, rating: h.player.rating, char: h.char, pic: h.pic })) };
  }
  announce() { const l = this.list(); for (const c of this.online.values()) if (c.browsing && !c.room) c.send(l); }

  idle(c) { // leave any lobby or queue
    this.maker.remove(c.player.token);
    if (c.code) { this.lobbies.delete(c.code); c.code = null; this.announce(); }
  }

  drop(c) {
    if (!c.player) return;
    this.idle(c);
    c.room?.leave(c.side);
    if (this.online.get(c.player.token) !== c) return;
    this.online.delete(c.player.token);
    if (!c.player.games) this.store.forget(c.player.token); // nothing to remember yet
  }

  // Lobby matches are friendly; only quick match changes ratings.
  start(a, b, rated) {
    const pair = [a, b], seed = random(2 ** 31);
    const room = new Room(seed, (side, msg) => pair[side].send(msg), (winner, reason) => {
      let change = [0, 0];
      if (rated && winner !== 'void') {
        change = rate(a.player, b.player, winner === 'draw' ? 0.5 : winner === 0 ? 1 : 0);
        this.store.save();
      }
      pair.forEach((c, i) => {
        c.room = null;
        c.send({ t: 'end', winner, reason, rated, rating: c.player.rating, change: change[i] });
        if (c.browsing) c.send(this.list());
      });
    }, Date.now(), [a.char, b.char]);
    pair.forEach((c, i) => {
      c.room = room; c.side = i;
      const foe = pair[1 - i].player;
      c.send({ t: 'start', seed, side: i, rated, chars: [a.char, b.char], wear: [a.wear, b.wear], opponent: foe.name, opponentRating: foe.rating });
    });
  }

  // Call about twice a second.
  tick(now = Date.now()) {
    for (const [x, y] of this.maker.tick(now)) {
      const a = this.online.get(x), b = this.online.get(y);
      if (a && b) this.start(a, b, true);
    }
    for (const q of this.maker.queue) this.online.get(q.id)?.send({ t: 'searching', rating: q.rating, range: this.maker.range(q, now) });
    for (const c of this.online.values()) c.room?.checkStall(now);
  }
}
