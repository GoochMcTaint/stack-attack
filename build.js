// Bundles the game into one self-contained HTML file.
//   node build.js          -> dist/stack-attack.html        (release)
//   node build.js --debug  -> dist/stack-attack-debug.html  (adds debug/overlay.js)
import fs from 'node:fs';
import { build } from 'esbuild';

const debug = process.argv.includes('--debug');
const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const js = (await build({
  entryPoints: [debug ? 'debug/entry.debug.js' : 'src/client/entry.js'],
  absWorkingDir: import.meta.dirname, bundle: true, write: false, define: { VERSION: JSON.stringify(JSON.parse(read('package.json')).version) }, format: 'iife', target: 'es2022',
})).outputFiles[0].text.replaceAll('</script', '<\\/script');
const font = fs.readFileSync(new URL('node_modules/@fontsource/jersey-20/files/jersey-20-latin-400-normal.woff2', import.meta.url)).toString('base64');
const css = read('src/client/style.css').replace('/*FONT*/', () => `data:font/woff2;base64,${font}`);
const html = read('src/client/index.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
const out = `dist/stack-attack${debug ? '-debug' : ''}.html`;
fs.mkdirSync(new URL('dist/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL(out, import.meta.url), html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB`);
