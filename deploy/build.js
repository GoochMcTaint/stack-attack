// Packs the match server and the game page into one installer for a Linux server:
//   npm run build:server   ->  dist/install-server.sh
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url), at = (f) => new URL(f, root);
execFileSync(process.execPath, ['build.js'], { cwd: root, stdio: 'inherit' });
const js = (await build({
  entryPoints: ['server/server.js'], absWorkingDir: import.meta.dirname + '/..', bundle: true, write: false, minify: true,
  platform: 'node', format: 'esm', target: 'node18',
  banner: { js: "import{createRequire as __r}from'node:module';import{webcrypto as __c}from'node:crypto';const require=__r(import.meta.url);globalThis.crypto??=__c;" },
})).outputFiles[0].text;
const pack = (s) => gzipSync(s, { level: 9 }).toString('base64').replace(/.{100}/g, '$&\n');
const out = fs.readFileSync(at('deploy/install.template.sh'), 'utf8').replaceAll('\r', '')
  .replace('@SERVER@', () => pack(js)).replace('@PAGE@', () => pack(fs.readFileSync(at('dist/stack-attack.html'))));
fs.writeFileSync(at('dist/install-server.sh'), out);
console.log(`dist/install-server.sh  ${(out.length / 1024).toFixed(0)} KB`);
