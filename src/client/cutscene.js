// The story's scenes: characters on a stage with props, and their words underneath. The words, cast and stage directions are in
// the theme's story.js, the props in props.js. The text box is in index.html (#scene).
import { who } from '../shared/roster.js';
import { ART } from '../themes/art.js';
import { ACTIVE } from '../themes/index.js';
import { paintBackdrop } from './backdrop.js';
import { actor, rnd } from './stage.js';
import { drawBlock, Sprites } from './blocks.js';
import { sprite } from './characters.js';
import { HEAD } from './pixels.js';

const { PROPS, LANDING } = ART[ACTIVE], INK = '#1e1728', FALL = 0.42, Z = 2; // Z: art pixels to a character's pixel
const ease = (p) => 1 - (1 - Math.max(0, Math.min(1, p))) ** 3;

export class Cutscene {
  constructor(el, stage, audio) { this.el = el; this.stage = stage; this.audio = audio; this.now = null; this.places = new Map(); this.tiles = [0, 1, 2, 3].map((c) => drawBlock(c, 'normal')); this.stone = new Sprites(16).stone(2, 2); }
  // hero, wear: whoever is being played, so their things show. done() runs after the last line or a skip.
  play(scene, { hero, wear }, done) {
    this.now = scene; this.hero = hero; this.wear = wear; this.done = done; this.n = -1; this.opened = performance.now(); this.hit = this.eyes = this.fell = null; this.dark = false; this.hop = {}; this.shake = 0; this.next();
  }
  get line() { return this.now.lines[this.n]; }
  get typed() { return this.count >= this.line.say.length; }
  // A press finishes the line, then goes on to the next.
  press() {
    if (!this.now) return;
    if (!this.typed) { this.count = 1e6; return this.write(); }
    if (performance.now() - this.full > 160) this.next();
  }
  next() {
    if (++this.n >= this.now.lines.length) return this.stop();
    const { who: id, act, say, hidden } = this.line, t = performance.now(), el = this.el;
    this.count = this.stage.view.calm ? 1e6 : 0; this.at = this.last = t; this.full = t; this.rest = act === 'stone' ? 620 : 0; // the words wait for the crash
    if (act === 'stone') { this.fell = t; this.audio.air?.(2400, 300, 0.4, 0.1); }
    if (act === 'quake') { this.shake = t; this.audio.play('slam'); }
    if (act === 'eyes') { this.eyes = t; this.audio.play('slam'); }
    if (act === 'dark') { this.dark = true; this.audio.play('lose'); }
    if (act === 'hop' && id) { this.hop[id] = t; this.audio.play('swap', {}); }
    el('scene').classList.toggle('told', !id); el('sceneWho').textContent = !id ? '' : hidden ? '???' : who(id).name; el('scene').style.setProperty('--c', id ? who(id).theme.frame[0] : '#cfc6e4');
    el('sceneFace').hidden = !id; el('sceneSay').setAttribute('aria-label', say); this.write();
  }
  write() {
    const { say } = this.line, n = Math.min(say.length, Math.floor(this.count)), rest = document.createElement('i'); rest.textContent = say.slice(n); this.el('sceneSay').replaceChildren(say.slice(0, n), rest);
    this.el('scene').classList.toggle('full', n >= say.length); if (n >= say.length) this.full = Math.max(this.full, performance.now());
  }
  stop() { if (!this.now) return; const f = this.done; this.now = null; this.done = null; f?.(); }

  place(id, k, floor) {
    const key = `${id}|${k.a}x${k.b}`; if (this.places.has(key)) return this.places.get(key); if (this.places.size > 3) this.places.clear();
    const look = who(id).theme, c = document.createElement('canvas'), g = c.getContext('2d'), r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }; c.width = k.a; c.height = k.b;
    paintBackdrop(g, k.a, floor + 26, look, { P: 1 });
    // A path along the front to stand on, with tufts at its edge.
    r(0, floor - 9, k.a, k.b, look.ground); r(0, floor - 9, k.a, k.b, '#120a1e40'); r(0, floor - 9, k.a, 2, '#ffffff30'); for (let x = 0; x < k.a; x += 5) { const h = 2 + Math.floor(rnd(x) * 5); if (rnd(x + 1) > 0.35) { r(x, floor - 9 - h, 2, h + 1, look.leaf[0]); r(x + 2, floor - 8 - h / 2, 1, h / 2, look.leaf[1]); } if (rnd(x + 2) > 0.7) r(x, floor + Math.floor(rnd(x + 4) * 14) - 4, 5, 1, '#00000030'); }
    this.places.set(key, c); return c;
  }
  draw(now) {
    if (!this.now) return;
    const { stage, now: scene, line } = this, { calm } = stage.view, k = stage.grid(), { P, a, b, l } = k, t = (now - this.opened) / 1000, floor = b - 90, mid = Math.round(a / 2), since = (at) => (at === null ? -1 : (now - at) / 1000);
    if (now > this.at + this.rest && !this.typed) { const was = this.count; this.count += Math.min(3, (now - Math.max(this.last, this.at + this.rest)) * 0.055); if (Math.floor(was / 4) !== Math.floor(this.count / 4) && line.who) this.audio.power('talk'); this.write(); } this.last = now;
    // The stone: falls, lands, and everything jumps.
    const fall = since(this.fell); if (fall >= FALL && this.hit === null) { this.hit = this.shake = now; this.audio.play('thud', { size: 14 }); this.audio.play('slam'); this.audio.play('crack', {}); }
    const quake = this.shake ? Math.max(0, 1 - since(this.shake) / 0.7) : 0, sh = calm ? 0 : Math.round(Math.sin(now * 0.09) * quake * 5);
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalAlpha = 1; l.drawImage(this.place(scene.place, k, floor), 0, 0);
    if (scene.props === 'eyes') { l.fillStyle = '#0c0814b0'; l.fillRect(0, 0, a, b); }
    const lit = !this.dark, r = (x, y, w, h, c) => { l.fillStyle = c; const X = Math.round(x), Y = Math.round(y); l.fillRect(X, Y, Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
    const s = { t: calm ? 0 : t, hit: since(this.hit), eyes: since(this.eyes), dark: this.dark, n: this.n, rect: r, disc: (x, y, R, c) => { for (let j = -R; j <= R; j++) { const w = Math.sqrt(R * R - j * j); r(x - w, y + j, w * 2, 1, c); } }, block: (x, y, c, z, old) => { l.drawImage(this.tiles[c], Math.round(x), Math.round(y), z, z); if (old) { l.fillStyle = '#5a5470a0'; l.fillRect(Math.round(x), Math.round(y), z, z); } } };
    const props = PROPS[scene.props] || {}, unit = () => l.setTransform(Z, 0, 0, Z, mid, floor + sh);
    unit(); props.back?.(s);
    if (fall >= 0) { const p = Math.min(1, fall / FALL), y = -32 - (1 - p * p) * 150, sunk = scene.place === 'pip' ? 14 : 0; l.drawImage(this.stone, LANDING - 16, Math.round(y + (p === 1 ? sunk : 0)), 32, 32); }
    l.setTransform(1, 0, 0, 1, 0, 0);
    if (scene.twin) { l.filter = 'brightness(.5) saturate(.4)'; actor(l, 'mossgrin', mid + scene.twin * Z + sh, floor, { z: 3, flip: true }); l.filter = 'none'; } // himself, from before
    for (const [id, x] of Object.entries(scene.cast)) {
      const big = id === 'mossgrin' ? 3 : Z, talks = line.who === id && !line.hidden, foe = x > 0, hop = this.hop[id] ? since(this.hop[id]) : 9, came = calm ? 1 : ease((t - 0.35) / 0.7), from = foe ? 0 : (1 - came) * -(mid + 90);
      const mood = talks && !this.typed && Math.floor(now / 110) % 2 ? 'talk' : (talks && line.mood) || (this.mood?.[id]) || (quake > 0.2 || (this.hit && now - this.hit < 700) ? 'worried' : 'normal'); if (talks) (this.mood ||= {})[id] = line.mood === 'blink' ? 'blink' : 'normal';
      const rise = foe && scene.props === 'summit' && !calm ? (1 - ease((t - 0.2) / 1.2)) * 190 : 0; // he comes up out of the hill
      actor(l, id, mid + x * Z + from + sh, floor + rise, { mood: id === 'mossgrin' && mood === 'talk' ? 'normal' : mood, z: big, flip: foe, wear: id === this.hero ? this.wear : [], step: came < 1 && !foe ? 1 + Math.floor(t * 9) % 4 : 0, hop: calm ? 0 : hop < 0.7 ? Math.abs(Math.sin(hop / 0.35 * Math.PI)) * 7 : talks && id === 'mossgrin' && !this.typed ? Math.floor(now / 90) % 2 : 0, breath: !calm && came === 1 && Math.sin(t * 2.4 + x) > 0.2 ? 1 : 0 });
    }
    unit(); props.front?.(s); l.setTransform(1, 0, 0, 1, 0, 0);
    if (quake && !calm) for (let n = 0; n < 40; n++) { const f = since(this.shake) * (0.7 + rnd(n)), x = rnd(n + 3) * a, y = f * 260 - rnd(n + 9) * 60; if (y > 0) { l.fillStyle = n % 3 ? '#a9977a' : '#6b5a4a'; l.fillRect(Math.round(x), Math.round(y), 1 + n % 3, 1 + n % 3); } }
    if (!lit) { l.fillStyle = '#080510a8'; l.fillRect(0, 0, a, b); }
    const bar = Math.round(ease(calm ? 1 : t / 0.5) * 16); l.fillStyle = '#0c0814'; l.fillRect(0, 0, a, bar / 2); l.fillRect(0, b - 66 - bar, a, 90 + bar);
    stage.show(P);
    if (line.who) { const g = this.el('sceneFace').getContext('2d'); g.clearRect(0, 0, 40, 40); if (line.hidden) { g.fillStyle = '#0c0814'; g.fillRect(0, 0, 40, 40); g.fillStyle = '#ffd23d'; g.fillRect(8, 17, 9, 5); g.fillRect(23, 17, 9, 5); } else g.drawImage(sprite(line.who, line.who !== 'mossgrin' && !this.typed && Math.floor(now / 110) % 2 ? 'talk' : line.mood || 'normal', line.who === this.hero ? this.wear : []), 0, -HEAD); }
  }
}
