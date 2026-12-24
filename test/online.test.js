import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket as WS } from 'ws';
import { Matchmaker } from '../server/matchmaking.js';
import { rate } from '../server/ratings.js';
import { Room, STALL_MS } from '../server/room.js';
import { startServer } from '../server/server.js';
import { Hub } from '../server/hub.js';
import { PROTOCOL } from '../src/net/protocol.js';
import { OnlineClient } from '../src/net/client.js';
import { Bot } from '../src/ai/bot.js';

globalThis.WebSocket ??= WS; // Node 20

test('matchmaker: nearest skill first, range widens with waiting', () => {
  const q = new Matchmaker();
  q.add('a', 1200, 0); q.add('b', 1260, 0); q.add('c', 1210, 0); q.add('d', 1600, 0);
  assert.deepEqual(q.tick(0), [['a', 'c']]);
  assert.deepEqual(q.tick(5000), []);
  assert.deepEqual(q.tick(30000), [['b', 'd']]);
});

test('ratings: upsets move more, draws between equals move nothing', () => {
  const P = (rating) => ({ rating, games: 50 });
  assert.ok(rate(P(1000), P(1400), 1)[0] > rate(P(1400), P(1000), 1)[0]);
  assert.deepEqual(rate(P(1200), P(1200), 0.5).map(Math.abs), [0, 0]);
});

test('room: ignores bad input, voids desyncs, forfeits stalls', () => {
  const ends = [];
  const room = () => new Room(1, () => {}, (w, r) => ends.push([w, r]), 0);
  let r = room();
  r.input(0, 99, 1, 0); r.input(0, 5, 9999, 0); assert.equal(r.inputs[0].length, 4);
  for (let f = 5; f <= 70; f++) { r.input(0, f, 0, 0); r.input(1, f, 0, 0); }
  r.hash(0, 60, 123);
  r = room(); r.input(0, 5, 0, STALL_MS); r.checkStall(STALL_MS);
  r = room(); r.leave(0);
  assert.deepEqual(ends, [['void', 'desync'], [0, 'stalled'], [1, 'left']]);
});

// Plays a bot through a real connection. act(client) runs once logged in.
const play = (port, name, level, act, extra = {}) => new Promise((done) => {
  const bot = new Bot(level, name.length);
  const c = new OnlineClient(`ws://localhost:${port}`, { name, on: {
    ...Object.fromEntries(Object.entries(extra).map(([k, f]) => [k, (v) => f(c, v)])),
    welcome: () => act(c),
    start: (session, info) => {
      const loop = setInterval(() => { for (let i = 0; i < 40; i++) session.step(bot.update(session.match.boards[session.side])); }, 1);
      c.on.end = (m) => { clearInterval(loop); done({ ...m, info, side: session.side }); };
    },
  } });
});

test('quick match: two clients stay in sync and get rated by the server', { timeout: 90000 }, async () => {
  const s = await startServer({ port: 0, tickMs: 20, limit: { players: 9, perAddress: 9, messagesPerSecond: 1e6 } });
  const [a, b] = await Promise.all([play(s.port, 'Ann', 'hard', (c) => c.queue('jinx')), play(s.port, 'Robert', 'easy', (c) => c.queue('pip'))]);
  s.close();
  assert.equal(a.reason, 'topout');
  assert.equal(a.winner, b.winner);
  const [won, lost] = a.winner === a.side ? [a, b] : [b, a]; // power-ups make upsets possible
  assert.equal(won.change, 32); assert.equal(lost.change, -32);
  assert.equal(a.info.opponent, 'Robert');
  assert.equal(a.info.chars[a.side], 'jinx'); assert.equal(a.info.chars[b.side], 'pip');
});

test('lobby: one player opens, the other sees it and joins; friendly, not rated', { timeout: 90000 }, async () => {
  const s = await startServer({ port: 0, tickMs: 20, limit: { players: 9, perAddress: 9, messagesPerSecond: 1e6 } });
  const host = play(s.port, 'Hostess', 'hard', (c) => c.openLobby('boomer', ['plaintee']));
  let joined = false;
  const guest = play(s.port, 'Guest', 'easy', (c) => c.browse(), { lobbies: (c, list) => {
    if (joined || !list.length) return;
    joined = true;
    assert.equal(list[0].name, 'Hostess'); assert.equal(list[0].char, 'boomer'); assert.match(list[0].code, /^[A-Z]{4}$/);
    c.join(list[0].code.toLowerCase(), 'zuzu');
  } });
  const [a, b] = await Promise.all([host, guest]);
  assert.equal(s.hub.lobbies.size, 0);
  s.close();
  assert.deepEqual(b.info.chars, ['boomer', 'zuzu']); assert.deepEqual(b.info.wear, [['plaintee'], []]);
  assert.equal(a.winner, b.winner); assert.equal(a.rated, false); assert.equal(a.change, 0);
});

test('hub: rejects unknown characters, dead lobbies, old versions; clears a lobby when its host leaves', () => {
  const hub = new Hub(), log = [];
  const join = (id) => hub.connect((m) => log.push([id, m.t, m.text || m.code]), () => log.push([id, 'closed']));
  const old = join('old'); old.message({ t: 'hello', v: 1 });
  assert.equal(log.at(-1)[1], 'closed');
  const a = join('a'), b = join('b');
  a.message({ t: 'hello', v: PROTOCOL }); b.message({ t: 'hello', v: PROTOCOL });
  a.message({ t: 'open', char: 'nobody' }); assert.match(log.at(-1)[2], /character/);
  a.message({ t: 'open', char: 'pip' }); assert.equal(hub.lobbies.size, 1);
  a.closed(); assert.equal(hub.lobbies.size, 0);
  b.message({ t: 'join', code: 'ZZZZ', char: 'pip' }); assert.match(log.at(-1)[2], /no longer open/);
});

test('server: drops floods and too many connections from one address', { timeout: 20000 }, async () => {
  const s = await startServer({ port: 0 }), open = [];
  const connect = () => new Promise((r) => { const w = new WS(`ws://localhost:${s.port}`); w.on('error', () => {}); w.on('open', () => r(w)); w.on('close', () => { w.gone = true; r(w); }); open.push(w); });
  const flood = await connect();
  for (let i = 0; i < 1000; i++) flood.send('{"t":"x"}');
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(flood.gone, true);
  for (let i = 0; i < 20; i++) await connect();
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(open.filter((w) => !w.gone).length, 16);
  s.close();
});
