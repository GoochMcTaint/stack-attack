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
const player = (room, name) => { const p = { lists: [], errors: [], starts: [], ends: [] }; p.c = new RoomClient(room, { name, on: { welcome: () => { p.ready = true; }, lobbies: (l) => p.lists.push(l), lobby: (c) => { p.code = c; }, error: (e) => p.errors.push(e), start: (s, i) => p.starts.push(i), end: (e) => p.ends.push(e) } }); return p; };
const drive = (p, level, steps = 6) => { const b = new Bot(level, 5), s = p.c.session; p.loop = setInterval(() => { for (let i = 0; i < steps; i++) s.step(b.update(s.match.boards[s.side])); }, 2); };

test('page lobby: nobody joins by themselves; a friend joins by code and both games agree', { timeout: 120000 }, async () => {
  const seat = fakeRoom(8), a = player(seat('aa'), 'Ann'), b = player(seat('bb'), 'Bo'), watcher = player(seat('cc'), 'Cy');
  await until(() => a.ready && b.ready && watcher.ready);
  a.c.openLobby('jinx', ['redcap']);
  await until(() => b.lists.at(-1)?.length);
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(a.starts.length, 0, 'an open lobby waits');
  assert.deepEqual(b.lists.at(-1), [{ code: a.code, name: 'Ann', char: 'jinx', pic: 'pic-jinx' }]);
  b.c.join('zzzz', 'pip'); assert.equal(b.errors.length, 1);
  b.c.join(a.code.toLowerCase(), 'pip', ['shades', 'bogus']);
  await until(() => a.starts.length && b.starts.length);
  assert.deepEqual([a.starts[0].opponent, b.starts[0].opponent], ['Bo', 'Ann']);
  assert.deepEqual(b.starts[0].chars, ['jinx', 'pip']);
  assert.deepEqual([a.starts[0].wear, b.starts[0].wear], [[['redcap'], ['shades']], [['redcap'], ['shades']]]);
  drive(a, 'hard'); drive(b, 0);
  await until(() => a.ends.length && b.ends.length, 100000);
  clearInterval(a.loop); clearInterval(b.loop);
  assert.equal(a.ends[0].reason, 'topout'); assert.equal(a.ends[0].winner, b.ends[0].winner);
  assert.equal(a.c.session.match.hash(), b.c.session.match.hash());
  // The same two can play again, and the old request does not leak into the new lobby.
  a.c.openLobby('jinx', ['redcap']); await new Promise((r) => setTimeout(r, 400)); assert.equal(a.starts.length, 1);
  b.c.join(a.code, 'zuzu'); await until(() => a.starts.length === 2 && b.starts.length === 2);
  b.c.close(); await until(() => a.ends.length === 2); assert.deepEqual(a.ends[1], { winner: 0, reason: 'left', rated: false });
  a.c.close(); watcher.c.close();
});

test('page lobby: two people asking at once, one gets in and the other is told', { timeout: 30000 }, async () => {
  const seat = fakeRoom(10), a = player(seat('a'), 'A'), b = player(seat('b'), 'B'), c = player(seat('c'), 'C');
  await until(() => a.ready && b.ready && c.ready);
  a.c.openLobby('pip'); await until(() => b.lists.at(-1)?.length && c.lists.at(-1)?.length);
  b.c.join(a.code, 'pip'); c.c.join(a.code, 'pip');
  await until(() => a.starts.length === 1 && b.starts.length + c.starts.length === 1 && b.errors.length + c.errors.length === 1);
  for (const p of [a, b, c]) p.c.close();
});
