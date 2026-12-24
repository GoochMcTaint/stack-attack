import { LockstepSession } from './lockstep.js';
import { TIMINGS, RULES, BTN_MASK } from '../core/config.js';
import { PROTOCOL } from './protocol.js';
import { cleanPicture } from '../shared/pictures.js';
import { canPlay } from '../shared/roster.js';
import { cleanWear } from '../shared/items.js';

// Player-to-player lobbies for the claude.ai page, where there is no match server to reach.
// Everyone with the page open shares a "room"; each player publishes one small object there
// (their presence) and the newest copy always arrives. Same methods and callbacks as OnlineClient.
//   l: open lobby { code, name, char, wear, pic }        j: asking to join { to, code, name, char, wear, ok }
//   o: host's answer { to, code }             m: match { to, code, seed, delay, chars, wear, names, timing }
//   g: game { id, a: frames received, s: first frame, i: inputs in hex, h: [tick, hash], left }
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const text = (s, n) => String(s ?? '').trim().slice(0, n) || 'Player';
export const JOIN_WAIT = 12000, GONE_WAIT = 6000, STALL_WAIT = 15000;

export class RoomClient {
  constructor(room, { name, on, now = () => Date.now() }) {
    Object.assign(this, { room, name: text(name, 16), on, now, rated: false, session: null, code: null, join_: null, guest: null, game: null });
    this.me = null; this.lost = 0; this.shown = '';
    const dead = () => this.fail();
    this.stops = [room.onPeers(() => this.look(), dead), room.onConnection((up) => { this.lost = up ? 0 : this.now(); }, dead)];
    this.timer = setInterval(() => this.look(), 100);
  }
  say(patch) { this.room.presence(patch).catch(() => {}); }

  browse() { this.shown = ''; this.look(); }
  openLobby(char, wear = [], pic = null) {
    this.leave();
    this.code = Array.from({ length: 4 }, () => LETTERS[random(LETTERS.length)]).join(''); this.char = char; this.wear = cleanWear(wear);
    this.say({ l: { v: PROTOCOL, code: this.code, name: this.name, char, wear: this.wear, pic } });
    this.on.lobby?.(this.code);
  }
  join(code, char, wear = []) {
    code = String(code).trim().toUpperCase();
    const host = this.others().find((p) => p.presence.l?.code === code);
    if (!host) return this.on.error?.('No open lobby has that code. Your friend needs this page open with their lobby waiting.');
    if (host.presence.l.v !== PROTOCOL) return this.on.error?.('One of you has an older version open. Reload the page on both devices.');
    this.leave();
    this.join_ = { to: host.peer, code, char, wear: cleanWear(wear), since: this.now() };
    this.say({ j: { to: host.peer, code, name: this.name, char, wear: this.join_.wear, ok: false } });
    this.on.joining?.();
  }
  leave() { this.code = this.join_ = this.guest = null; this.say({ l: null, j: null, o: null }); }
  close() {
    if (this.game && !this.game.over) { this.game.left = true; this.publish(); }
    this.leave(); this.on = {}; this.stop();
  }
  stop() { clearInterval(this.timer); for (const f of this.stops) f(); this.stops = []; }
  fail() { const { closed } = this.on; this.stop(); this.on = {}; closed?.(); }

  others() { return this.room.peers().filter((p) => p.kind === 'viewer' && !p.sameTab); }

  // Runs whenever the room changes, and ten times a second for the timeouts.
  look() {
    // A dropped link ends a match, but not a waiting lobby: hosts switch apps to share the code,
    // and the room puts them back when they return.
    if (this.lost && this.game && !this.game.over && this.now() - this.lost > GONE_WAIT) return this.fail();
    if (!this.me) {
      this.me = this.room.peers().find((p) => p.sameTab)?.peer;
      if (!this.me || !this.room.connected()) { this.me = null; return; }
      this.on.welcome?.({ token: null });
    }
    const others = this.others();
    if (this.game && !this.game.over) return this.play(others.find((p) => p.peer === this.game.peer));
    if (this.code) this.host(others);
    if (this.join_) this.asGuest(others.find((p) => p.peer === this.join_.to));
    if (this.game && !this.game.over) return;
    const list = others.filter((p) => p.presence.l?.v === PROTOCOL && /^[A-Z]{4}$/.test(p.presence.l.code) && canPlay(p.presence.l.char))
      .map(({ presence: { l } }) => ({ code: l.code, name: text(l.name, 16), char: l.char, pic: cleanPicture(l.pic, `pic-${l.char}`) }));
    const key = JSON.stringify(list);
    if (key !== this.shown) { this.shown = key; this.on.lobbies?.(list); }
  }

  // Host: answer the first person who asks, time the round trip, then start.
  host(others) {
    const ask = (p) => p?.presence.j?.to === this.me && p.presence.j.code === this.code && canPlay(p.presence.j.char);
    if (this.guest && (!ask(others.find((p) => p.peer === this.guest.peer)) || this.now() - this.guest.at > JOIN_WAIT)) { this.guest = null; this.say({ o: null }); }
    if (!this.guest) {
      const p = others.find(ask);
      if (!p) return;
      this.guest = { peer: p.peer, at: this.now() };
      return this.say({ o: { to: p.peer, code: this.code } });
    }
    const p = others.find((q) => q.peer === this.guest.peer), j = p.presence.j;
    if (!j.ok) return;
    const oneWay = (this.now() - this.guest.at) / 2;
    const m = {
      to: p.peer, code: this.code, seed: random(2 ** 31), timing: RULES.timing,
      delay: Math.max(6, Math.min(24, Math.ceil(oneWay * 0.06) + 3)), // enough ticks to hide the trip
      chars: [this.char, j.char], wear: [this.wear, cleanWear(j.wear)], names: [this.name, text(j.name, 16)],
    };
    this.say({ m, l: null, o: null });
    this.begin(0, p.peer, m);
  }
  asGuest(host) {
    const w = this.join_, h = host?.presence;
    if (h?.m?.to === this.me && h.m.code === w.code) return this.begin(1, w.to, h.m);
    if (h?.o?.to === this.me && h.o.code === w.code && !w.ok) { w.ok = true; return this.say({ j: { to: w.to, code: w.code, name: this.name, char: w.char, wear: w.wear, ok: true } }); }
    const filled = !h || h.l?.code !== w.code;
    if (filled || this.now() - w.since > JOIN_WAIT) { this.leave(); this.on.error?.(filled ? 'That lobby is no longer open.' : 'That player did not answer.'); }
  }

  begin(side, peer, m) {
    const delay = Math.max(1, Math.min(30, m.delay | 0));
    this.code = this.join_ = this.guest = null;
    this.game = { id: `${m.code}${m.seed}`, peer, side, out: [], first: delay + 1, seen: this.now(), moved: this.now(), got: delay, h: null };
    const chars = m.chars.map((c) => (canPlay(c) ? c : 'pip'));
    this.session = new LockstepSession({ seed: m.seed, side, delay, chars, send: (x) => {
      if (x.t === 'in') { this.game.out.push(x.b); this.publish(); } else { this.game.h = [x.f, x.h]; (this.game.mine ||= new Map()).set(x.f, x.h); }
    } });
    for (const b of this.session.match.boards) b.T = TIMINGS[m.timing] || TIMINGS.classic;
    if (side) this.say({ j: null });
    this.publish();
    this.on.start?.(this.session, { side, rated: false, chars, wear: [0, 1].map((i) => cleanWear(m.wear?.[i])), opponent: text(m.names[1 - side], 16) });
  }
  publish() {
    const g = this.game;
    this.say({ g: { id: g.id, a: g.got, s: g.first, i: g.out.map((b) => b.toString(16).padStart(3, '0')).join(''), h: g.h, ...(g.left && { left: true }) } });
  }

  play(p) {
    const g = this.game, m = this.session.match, now = this.now(), r = p?.presence.g;
    if (p) g.seen = now;
    if (r?.id === g.id) {
      // Everything they sent that we lack; repeats and gaps are skipped, and they resend until we confirm.
      const s = r.s | 0, hex = typeof r.i === 'string' ? r.i : '';
      for (let f = Math.max(s, g.got + 1); f - s < hex.length / 3; f++) {
        const b = parseInt(hex.substr((f - s) * 3, 3), 16);
        if (f !== g.got + 1 || !(b >= 0 && b <= BTN_MASK)) break;
        this.session.remoteInput(f, b); g.got = f; g.moved = now;
      }
      const drop = Math.min(g.out.length, (r.a | 0) - g.first + 1); // they have these
      if (drop > 0) { g.out.splice(0, drop); g.first += drop; }
      if (Array.isArray(r.h) && g.mine?.has(r.h[0]) && g.mine.get(r.h[0]) !== r.h[1]) return this.end('void', 'desync');
    }
    if (m.winner !== null) return this.end(m.winner, 'topout');
    if (r?.id === g.id && r.left || now - g.seen > GONE_WAIT || now - g.moved > STALL_WAIT) return this.end(g.side, 'left');
    if (g.told !== g.got) { g.told = g.got; this.publish(); }
  }
  end(winner, reason) {
    this.game.over = true; // what we last published stays up, in case they still need it
    this.publish(); this.on.end?.({ winner, reason, rated: false });
  }
}

// Resolves to the page's room, or null anywhere else.
export async function findRoom() {
  try { return (await globalThis.claude?.use?.('room')) || null; } catch { return null; }
}
