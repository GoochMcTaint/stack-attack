import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import update from '../desktop/update.cjs';

const body = Buffer.alloc(300000, 'new version'), sha = createHash('sha256').update(body).digest('hex');
const github = (over = {}, file = body) => async (url, { headers }) => {
  if (headers.authorization !== 'Bearer good') return new Response('', { status: 404 });
  if (url.endsWith('/latest')) return Response.json({ tag_name: 'v1.10.0', assets: [{ name: 'Stack-Attack.AppImage', url: 'https://api.github.com/asset', size: body.length, digest: `sha256:${sha}` }], ...over });
  return new Response(file);
};
const good = { fetch: github(), key: 'good' };

test('finds a newer version, and only a newer one', async () => {
  assert.ok(update.newer('1.10.0', '1.9.9')); assert.ok(!update.newer('0.8.0', '0.8.0')); assert.ok(!update.newer('0.7.9', '0.8.0'));
  assert.equal((await update.check('1.9.0', good)).version, '1.10.0'); assert.equal(await update.check('1.10.0', good), null); assert.equal(await update.check('2.0.0', good), null);
  await assert.rejects(update.check('1.0.0', { ...good, key: 'old' }), /key/); await assert.rejects(update.check('1.0.0', { fetch: async () => { throw new Error('x'); }, key: '' }), /internet/);
  await assert.rejects(update.check('1.0.0', { fetch: github({ assets: [] }), key: 'good' }), /few minutes/);
});

test('replaces the game only with a complete, undamaged file', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sa-')), target = path.join(dir, 'game'); fs.writeFileSync(target, 'old');
  const found = await update.check('1.0.0', good);
  await assert.rejects(update.download(found, target, undefined, { fetch: github({}, body.subarray(9)), key: 'good' }), /damaged/);
  await assert.rejects(update.download(found, target, undefined, { ...good, key: 'old' }), /key/);
  assert.equal(fs.readFileSync(target, 'utf8'), 'old'); assert.deepEqual(fs.readdirSync(dir), ['game']);
  let last = 0; await update.download(found, target, (f) => { last = f; }, good);
  assert.ok(fs.readFileSync(target).equals(body)); assert.equal(last, 1); assert.ok(fs.statSync(target).mode & 0o100); assert.deepEqual(fs.readdirSync(dir), ['game']);
  fs.rmSync(dir, { recursive: true });
});
