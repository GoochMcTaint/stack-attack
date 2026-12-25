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
  const [a, b] = await Promise.all([play(s.port, 'Ann', 'hard', (c) => c.queue({ char: 'jinx' })), play(s.port, 'Robert', 'easy', (c) => c.queue({ char: 'pip' }))]);
  s.close();
  assert.equal(a.reason, 'topout');
  assert.equal(a.winner, b.winner);
  const [won, lost] = a.winner === a.side ? [a, b] : [b, a]; // power-ups make upsets possible
  assert.equal(won.change, 32); assert.equal(lost.change, -32);
  assert.equal(a.info.opponent, 'Robert');
  assert.equal(a.info.chars[a.side], 'jinx'); assert.equal(a.info.chars[b.side], 'pip');
});

test('lobby: open, join, both ready, play, and play again with the score kept', { timeout: 90000 }, async () => {
  const s = await startServer({ port: 0, tickMs: 20, limit: { players: 9, perAddress: 9, messagesPerSecond: 1e6 } });
  const seen = { Host: [], Guest: [] }; let games = 0, joined = false;
  const run = (name, level, look, act) => new Promise((done) => {
    const bot = new Bot(level, name.length), ends = [];
    const c = new OnlineClient(`ws://localhost:${s.port}`, { name, on: {
      welcome: () => act(c), error: assert.fail,
      lobbies: (list) => { if (name === 'Host' || joined || !list.length) return; joined = true; assert.deepEqual(list[0], { code: list[0].code, name: 'Host', rating: 1200, char: 'boomer', wear: ['plaintee'], pic: 'pic-bomb', rank: 512 }); c.join(list[0].code.toLowerCase(), { char: 'pip' }); },
      room: (r) => { seen[name].push(r); if (r.players[1] && ends.length < 2 && !r.players[r.side].ready && !c.busy) { if (name === 'Guest' && r.players[1].char === 'pip') return c.update({ char: 'zuzu' }); c.ready(true); } if (ends.length === 2) { c.close(); done({ ends, last: r }); } },
      start: (session, info) => { games++; c.busy = true; c.info = info; c.loop = setInterval(() => { for (let i = 0; i < 40; i++) session.step(bot.update(session.match.boards[session.side])); }, 1); },
      end: (m) => { clearInterval(c.loop); c.busy = false; ends.push({ ...m, info: c.info }); },
    } });
  });
  const [a, b] = await Promise.all([run('Host', 'hard', null, (c) => c.openLobby({ char: 'boomer', wear: ['plaintee'], pic: 'pic-bomb', rank: 512 })), run('Guest', 'easy', null, (c) => c.browse())]);
  await new Promise((r) => setTimeout(r, 100)); assert.equal(s.hub.lobbies.size, 0); s.close();
  assert.equal(games, 4); assert.deepEqual(b.ends[0].info.chars, ['boomer', 'zuzu']); assert.deepEqual(b.ends[0].info.wear, [['plaintee'], []]);
  assert.deepEqual(a.ends.map((e) => e.winner), b.ends.map((e) => e.winner)); assert.ok(a.ends.every((e) => !e.rated && e.change === 0));
  assert.deepEqual(a.last.score, [0, 1].map((i) => a.ends.filter((e) => e.winner === i).length)); assert.equal(seen.Host[0].players[1], null); assert.equal(seen.Guest[0].side, 1);
});

test('hub: a private lobby is not listed, a full one turns people away, and whoever stays keeps it', () => {
  const hub = new Hub(), last = {}, join = (id) => { const c = hub.connect((m) => { (last[id] ||= {})[m.t] = m; }, () => {}); c.message({ t: 'hello', v: PROTOCOL, name: id }); c.message({ t: 'browse' }); return c; };
  const [a, b, c] = ['a', 'b', 'c'].map(join), look = { char: 'pip' };
  a.message({ t: 'open', open: false, look }); const { code } = last.a.room.room; assert.equal(last.b.lobbies.list.length, 0);
  a.message({ t: 'ready', on: true }); assert.equal(last.a.room.room.players[0].ready, false, 'nobody to play yet');
  b.message({ t: 'join', code, look }); assert.equal(last.a.room.room.players[1].name, 'b'); c.message({ t: 'join', code, look }); assert.match(last.c.error.text, /full/);
  b.message({ t: 'ready', on: true }); b.message({ t: 'look', look: { char: 'zuzu' } }); assert.equal(last.a.room.room.players[1].ready, false, 'changing character takes back ready');
  a.message({ t: 'leave' }); assert.deepEqual([last.b.room.room.side, last.b.room.room.players[1], last.b.room.room.code], [0, null, code]);
  c.message({ t: 'join', code, look }); b.message({ t: 'ready', on: true }); c.message({ t: 'ready', on: true }); assert.ok(last.b.start && last.c.start);
  c.message({ t: 'leave' }); assert.equal(last.b.end.winner, 0); assert.equal(last.b.room.room.players[1], null);
});

test('hub: rejects unknown characters, dead lobbies, old versions; clears a lobby when its host leaves', () => {
  const hub = new Hub(), log = [];
  const join = (id) => hub.connect((m) => log.push([id, m.t, m.text || m.code]), () => log.push([id, 'closed']));
  const old = join('old'); old.message({ t: 'hello', v: 1 });
  assert.equal(log.at(-1)[1], 'closed');
  const a = join('a'), b = join('b');
  a.message({ t: 'hello', v: PROTOCOL }); b.message({ t: 'hello', v: PROTOCOL });
  a.message({ t: 'open', look: { char: 'nobody' } }); assert.match(log.at(-1)[2], /character/);
  a.message({ t: 'open', look: { char: 'pip' } }); assert.equal(hub.lobbies.size, 1);
  a.closed(); assert.equal(hub.lobbies.size, 0);
  b.message({ t: 'join', code: 'ZZZZ', look: { char: 'pip' } }); assert.match(log.at(-1)[2], /no longer open/);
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
