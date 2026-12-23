#!/usr/bin/env node
// Match server. PORT=8080 RATINGS=ratings.json node server/server.js
import http from 'node:http';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Hub } from './hub.js';
import { FileStore } from './file-store.js';

// Limits for a server on the open internet. A match sends about 60 messages a second each way.
const LIMIT = { players: 500, perAddress: 16, messagesPerSecond: 240 };

const PAGE = fileURLToPath(new URL('../dist/stack-attack.html', import.meta.url));

export function startServer({ port = 8080, ratingsFile = null, tickMs = 500, limit = LIMIT } = {}) {
  const hub = new Hub(ratingsFile ? new FileStore(ratingsFile) : undefined);

  const web = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname !== '/') { res.writeHead(404).end(); return; }
    if (!url.searchParams.has('server')) { res.writeHead(302, { Location: '/?server=self' }).end(); return; }
    fs.readFile(PAGE, (err, html) => {
      if (err) res.writeHead(503).end('Run "npm run build" first.');
      else res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
    });
  });
  const wss = new WebSocketServer({ server: web, maxPayload: 1024 });
  wss.on('error', () => {}); // reported by the http server below
  const from = new Map(); // address -> open connections
  wss.on('connection', (ws, req) => {
    const ip = req.socket.remoteAddress, count = (from.get(ip) || 0) + 1;
    if (count > limit.perAddress || wss.clients.size > limit.players) return ws.terminate();
    from.set(ip, count);
    ws.on('close', () => (from.get(ip) > 1 ? from.set(ip, from.get(ip) - 1) : from.delete(ip)));
    ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    let budget = limit.messagesPerSecond, at = Date.now();
    const c = hub.connect((msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); }, () => ws.close());
    ws.on('error', () => {});
    ws.on('message', (raw) => {
      const now = Date.now(); budget = Math.min(limit.messagesPerSecond, budget + (now - at) * limit.messagesPerSecond / 1000); at = now;
      if (--budget < 0) return ws.terminate();
      let m; try { m = JSON.parse(raw); } catch { return ws.close(); } c.message(m); });
    ws.on('close', c.closed);
  });
  const timer = setInterval(() => hub.tick(), tickMs);
  // Drop players whose connection died without saying so.
  const pulse = setInterval(() => { for (const s of wss.clients) { if (!s.alive) s.terminate(); else { s.alive = false; s.ping(); } } }, 30000);
  pulse.unref();

  return new Promise((ok, fail) => {
    web.once('error', (e) => { clearInterval(timer); fail(e); });
    web.listen(port, () => ok({
      port: web.address().port, hub,
      close: () => { clearInterval(timer); clearInterval(pulse); for (const s of wss.clients) s.terminate(); wss.close(); web.close(); },
    }));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const s = await startServer({ port: +(process.env.PORT || 8080), ratingsFile: process.env.RATINGS || 'ratings.json' });
  console.log(`Stack Attack server: http://localhost:${s.port}`);
}
