import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomClient } from '../src/net/room.js';
import { Bot } from '../src/ai/bot.js';

// A stand-in for the page's room: presence only, late, and sometimes skipping updates.
function fakeRoom(lag = 30) {
  const seats = [], topic = (s) => seats.forEach((o) => o.fns.forEach((f) => f({ peers: o.view(), joined: [], left: [], updated: [] })));
  return (id) => {
    const seat = { id, mine: {}, seen: {}, fns: new Set(), gone: false, busy: false };
    seat.view = () => seats.filter((s) => !s.gone).map((s) => ({ peer: s.id, sameTab: s === seat, isMe: s === seat, kind: 'viewer', by: null, guest: false, presence: s === seat ? s.mine : s.seen, updatedAt: 0 }));
    seats.push(seat);
    return { seat,
      peers: seat.view, connected: () => true, onConnection: (f) => { queueMicrotask(() => f(true)); return () => {}; },
      onPeers: (f) => { seat.fns.add(f); return () => seat.fns.delete(f); },
      presence: async (patch) => {
        seat.mine = structuredClone({ ...seat.mine, ...patch }); for (const k in seat.mine) if (seat.mine[k] === null) delete seat.mine[k];
        assert.ok(JSON.stringify(seat.mine).length < 4096, 'presence stays under 4 KiB');
        if (seat.busy) return; seat.busy = true; // coalesced, like the real one: only the newest is sent
        setTimeout(() => { seat.busy = false; seat.seen = seat.mine; topic(); }, lag);
      } };
  };
}
const until = async (f, ms = 20000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timed out: ' + f); await new Promise((r) => setTimeout(r, 5)); } };
const player = (room, name) => { const p = { lists: [], errors: [], starts: [], ends: [] }; p.c = new RoomClient(room, { name, on: { welcome: () => { p.ready = true; }, lobbies: (l) => p.lists.push(l), room: (r) => { p.room = r; p.code = r?.code; }, error: (e) => p.errors.push(e), start: (s, i) => p.starts.push(i), end: (e) => p.ends.push(e) } }); return p; };
const drive = (p, level, steps = 6) => { const b = new Bot(level, 5), s = p.c.session; p.loop = setInterval(() => { for (let i = 0; i < steps; i++) s.step(b.update(s.match.boards[s.side])); }, 2); };

const look = (char, wear = []) => ({ char, wear, pic: `pic-${char}`, rank: 0 });

test('page lobby: join by code, get ready, play, and stay together with the score', { timeout: 120000 }, async () => {
  const seat = fakeRoom(8), a = player(seat('aa'), 'Ann'), b = player(seat('bb'), 'Bo'), watcher = player(seat('cc'), 'Cy');
  await until(() => a.ready && b.ready && watcher.ready);
  a.c.openLobby(look('jinx', ['redcap'])); await until(() => b.lists.at(-1)?.length);
  assert.deepEqual(b.lists.at(-1), [{ code: a.code, name: 'Ann', char: 'jinx', wear: ['redcap'], pic: 'pic-jinx', rank: 0 }]);
  await b.c.join('zzzz', look('pip')); assert.equal(b.errors.length, 1);
  await b.c.join(a.code.toLowerCase(), look('pip', ['shades', 'bogus'])); await until(() => a.room.players[1] && b.room);
  assert.deepEqual([a.room.side, b.room.side, b.room.players.map((p) => p.name)], [0, 1, ['Ann', 'Bo']]); await until(() => !watcher.lists.at(-1).length);
  a.c.ready(true); await until(() => b.room.players[0].ready); await new Promise((r) => setTimeout(r, 300)); assert.equal(a.starts.length, 0, 'one ready player waits');
  b.c.ready(true); await until(() => a.starts.length && b.starts.length);
  assert.deepEqual([a.starts[0].opponent, b.starts[0].opponent], ['Bo', 'Ann']); assert.deepEqual(b.starts[0].chars, ['jinx', 'pip']);
  assert.deepEqual([a.starts[0].wear, b.starts[0].wear], [[['redcap'], ['shades']], [['redcap'], ['shades']]]);
  drive(a, 'hard'); drive(b, 0); await until(() => a.ends.length && b.ends.length, 100000); clearInterval(a.loop); clearInterval(b.loop);
  assert.equal(a.ends[0].reason, 'topout'); assert.equal(a.ends[0].winner, b.ends[0].winner); assert.equal(a.c.session.match.hash(), b.c.session.match.hash());
  const score = [0, 1].map((i) => +(a.ends[0].winner === i)); await until(() => `${b.room.score}` === `${score}`); await until(() => b.room.players.every((p) => !p.ready)); assert.equal(a.starts.length, 1, 'no second match until both are ready again');
  b.c.update(look('zuzu')); await until(() => a.room.players[1].char === 'zuzu'); a.c.ready(true); b.c.ready(true); await until(() => a.starts.length === 2 && b.starts.length === 2); assert.deepEqual(a.starts[1].chars, ['jinx', 'zuzu']);
  b.c.close(); await until(() => a.ends.length === 2); assert.deepEqual(a.ends[1], { winner: 0, reason: 'left', rated: false }); await until(() => !a.room.players[1]);
  a.c.close(); watcher.c.close();
});

test('page lobby: private ones are not listed, one of two people asking gets in, and a closed lobby tells its guest', { timeout: 30000 }, async () => {
  const seat = fakeRoom(10), a = player(seat('a'), 'A'), b = player(seat('b'), 'B'), c = player(seat('c'), 'C');
  await until(() => a.ready && b.ready && c.ready);
  a.c.openLobby(look('pip'), false); await new Promise((r) => setTimeout(r, 300)); assert.ok(!b.lists.at(-1)?.length);
  b.c.join(a.code, look('pip')); c.c.join(a.code, look('pip')); await until(() => a.room.players[1] && b.errors.length + c.errors.length === 1);
  const guest = b.errors.length ? c : b; await until(() => guest.room); a.c.leave(); await until(() => guest.room === null); assert.match(guest.errors.at(-1), /closed/);
  for (const p of [a, b, c]) p.c.close();
});

// Steam keeps every lobby apart: nobody sees anyone until they are in the same one, and a directory lists them.
test('separate lobbies with a directory, as on Steam', { timeout: 60000 }, async () => {
  const rooms = new Map(), listed = new Map(), steam = (id) => {
    const fns = new Set(); let inner = null, mine = {}, stop = null; const enter = (code) => { inner = rooms.get(code)(id); stop = inner.onPeers(() => fns.forEach((f) => f())); inner.presence(mine); };
    return { connected: () => true, onConnection: () => () => {}, onPeers: (f) => { fns.add(f); return () => fns.delete(f); }, peers: () => inner?.peers() || [{ peer: id, sameTab: true, kind: 'viewer', presence: mine }], presence: async (p) => { mine = { ...mine, ...p }; for (const k in mine) if (mine[k] === null) delete mine[k]; await inner?.presence(p); },
      directory: { open: (info) => { rooms.set(info.code, fakeRoom(8)); if (info.open) listed.set(info.code, info); enter(info.code); }, enter: async (code) => { if (!rooms.has(code)) return false; enter(code); return true; }, leave: () => { stop?.(); if (inner) inner.seat.gone = true; inner = null; }, list: async () => [...listed.values()] } };
  };
  const a = player(steam('s1'), 'Ann'), b = player(steam('s2'), 'Bo'); await until(() => a.ready && b.ready);
  a.c.openLobby(look('jinx')); b.c.browse(); await until(() => b.lists.at(-1)?.length); assert.equal(b.lists.at(-1)[0].name, 'Ann');
  await b.c.join(b.lists.at(-1)[0].code, look('pip')); await until(() => a.room?.players[1] && b.room); a.c.ready(true); b.c.ready(true); await until(() => a.starts.length && b.starts.length);
  drive(a, 'hard'); drive(b, 0); await until(() => a.ends.length && b.ends.length, 50000); clearInterval(a.loop); clearInterval(b.loop); assert.equal(a.ends[0].winner, b.ends[0].winner);
  a.c.close(); b.c.close();
});
