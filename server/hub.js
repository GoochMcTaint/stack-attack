import { Matchmaker } from './matchmaking.js';
import { RatingStore, rate } from './ratings.js';
import { Room } from './room.js';
import { PROTOCOL } from '../src/net/protocol.js';
import { cleanLook } from '../src/net/look.js';

const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L or O
const random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

// Lobbies, quick match and rooms. Knows nothing about sockets or files, so it runs
// behind WebSockets (server.js), inside the desktop app, or in a test.
export class Hub {
  constructor(store = new RatingStore()) {
    this.store = store;
    this.maker = new Matchmaker();
    this.online = new Map(); // token -> connection
    this.lobbies = new Map(); // code -> { code, open, seats: [host, guest or null], score }
  }

  // send(msg) delivers to this player; close() drops them. Returns the connection's two events.
  connect(send, close) {
    const c = { send, close, player: null, room: null, side: 0, look: null, lobby: null, ready: false, browsing: false };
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
    if (c.room) { if (m.t === 'leave') { const { room, side } = c; this.idle(c); room.leave(side); } return; }
    if (m.t === 'browse') { c.browsing = true; return c.send(this.list()); }
    if (m.t === 'leave') return this.idle(c);
    const l = c.lobby;
    if (m.t === 'ready') { if (l?.seats[1]) { c.ready = !!m.on; this.tell(l); if (l.seats.every((s) => s.ready)) this.start(...l.seats, false); } return; }
    // Everything below shows the player to others, so a character is required.
    const look = cleanLook(m.look); if (!look) return c.send({ t: 'error', text: 'Pick a character first.' });
    if (m.t === 'look') { c.look = look; c.ready = false; if (l) { this.tell(l); this.announce(); } return; }
    if (m.t === 'open') {
      this.idle(c); c.look = look;
      let code; do code = Array.from({ length: 4 }, () => CODE[random(CODE.length)]).join(''); while (this.lobbies.has(code));
      c.lobby = { code, open: m.open !== false, seats: [c, null], score: [0, 0] }; this.lobbies.set(code, c.lobby);
      this.tell(c.lobby); this.announce();
    } else if (m.t === 'join') {
      const to = this.lobbies.get(String(m.code).trim().toUpperCase());
      if (!to || to === l) return c.send({ t: 'error', text: 'That lobby is no longer open.' });
      if (to.seats[1]) return c.send({ t: 'error', text: 'That lobby is full.' });
      this.idle(c); c.look = look; c.lobby = to; to.seats[1] = c;
      this.tell(to); this.announce();
    } else if (m.t === 'queue') {
      this.idle(c); c.look = look;
      this.maker.add(c.player.token, c.player.rating, Date.now());
    }
  }

  // Both players in a lobby see the same thing: who is there, as whom, ready or not, and the score between them.
  tell(l) {
    const players = l.seats.map((s) => s && { name: s.player.name, ready: s.ready, ...s.look });
    l.seats.forEach((s, side) => s?.send({ t: 'room', room: { code: l.code, open: l.open, side, players, score: l.score } }));
  }
  list() {
    return { t: 'lobbies', list: [...this.lobbies.values()].filter((l) => l.open && !l.seats[1]).map(({ code, seats: [h] }) => ({ code, name: h.player.name, rating: h.player.rating, ...h.look })) };
  }
  announce() { const l = this.list(); for (const c of this.online.values()) if (c.browsing && !c.room) c.send(l); }

  idle(c) { // leave any lobby or queue. Whoever stays behind keeps the lobby
    this.maker.remove(c.player.token); c.ready = false;
    const l = c.lobby; if (!l) return; c.lobby = null;
    const stays = l.seats.find((s) => s && s !== c);
    if (stays) { l.seats = [stays, null]; l.score = [0, 0]; stays.ready = false; if (!stays.room) this.tell(l); } else this.lobbies.delete(l.code);
    this.announce();
  }

  drop(c) {
    if (!c.player) return;
    const { room, side } = c; this.idle(c);
    room?.leave(side);
    if (this.online.get(c.player.token) !== c) return;
    this.online.delete(c.player.token);
    if (!c.player.games) this.store.forget(c.player.token); // nothing to remember yet
  }

  // Lobby matches are friendly; only quick match changes ratings.
  start(a, b, rated) {
    const pair = [a, b], l = rated ? null : a.lobby, seed = random(2 ** 31);
    const room = new Room(seed, (side, msg) => pair[side].send(msg), (winner, reason) => {
      let change = [0, 0];
      if (rated && winner !== 'void') {
        change = rate(a.player, b.player, winner === 'draw' ? 0.5 : winner === 0 ? 1 : 0);
        this.store.save();
      }
      if (l && l.seats[1] && (winner === 0 || winner === 1)) l.score = l.score.map((s, i) => s + (l.seats[i] === pair[winner]));
      pair.forEach((c, i) => {
        c.room = null; c.ready = false;
        c.send({ t: 'end', winner, reason, rated, rating: c.player.rating, change: change[i] });
        if (c.browsing) c.send(this.list());
      });
      if (l && this.lobbies.has(l.code)) this.tell(l);
    }, Date.now(), [a.look.char, b.look.char]);
    pair.forEach((c, i) => {
      c.room = room; c.side = i;
      const foe = pair[1 - i].player;
      c.send({ t: 'start', seed, side: i, rated, chars: [a.look.char, b.look.char], wear: [a.look.wear, b.look.wear], opponent: foe.name, opponentRating: foe.rating });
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
