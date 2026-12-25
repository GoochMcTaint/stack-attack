// All sound is synthesized here at run time: original effects and music, no audio files.
// Style target: 16-bit console. Short plucky tones, a little echo, rising pitch on chains.
import { POWERS, BOMB_FUSE_TICKS } from '../core/config.js';

const LEVEL = { sound: 6.5, music: 1.3, voice: 1.15 }; // overall mix
const EVEN = { dozer: 0.6, pip: 1.7, zuzu: 1.0, tango: 1.5, boomer: 0.95, prisma: 0.6, snaps: 0.8, jinx: 0.7, mossgrin: 0.7 }; // evens out the voices
const TRIM = { rotate: 0.7, swap: 0.75, click: 0.6, meet: 1.5, land: 1.9, thud: 1.7, reveal: 1.3, combo: 1.6, chain: 1.3, send: 1.9, warn: 1.5, count: 1.9, launch: 1.9, freeze: 1.8, boom: 1.4, roar: 1.9, lose: 1.2, slam: 1.6 }; // evens out the effects
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const SCALE = [0, 2, 4, 7, 9]; // major pentatonic: any run of pops sounds in tune
const step = (n) => 12 * Math.floor(n / 5) + SCALE[n % 5];

// One string per bar, one token per eighth note. Numbers are MIDI notes, '.' is a rest.
export const SONGS = {
  play: {
    bpm: 138,
    lead: ['79 . 76 79 . 83 81 79', '76 . 72 76 . 79 76 .', '77 . 81 84 . 81 77 76', '74 . 79 . 83 . 81 .',
      '79 . 76 79 . 83 84 86', '88 . 84 81 . 84 81 79', '77 76 77 81 . 79 77 74', '72 . 76 79 84 . . .',
      '81 . 84 . 88 86 84 .', '83 . 79 . 86 84 83 .', '81 . 77 81 . 84 81 77', '79 . 76 . 72 . 74 76',
      '77 . 81 . 86 84 81 .', '79 . 84 . 88 86 84 .', '86 84 81 77 74 77 81 84', '83 . 79 . 83 . 86 .'],
    chords: ['48 52 55', '45 48 52', '41 45 48', '43 47 50', '48 52 55', '45 48 52', '43 47 50', '48 52 55',
      '41 45 48', '43 47 50', '41 45 48', '48 52 55', '50 53 57', '48 52 55', '50 53 57', '43 47 50'],
    bass: [0, null, null, 0, null, 7, 12, null],
    drums: 'k.hhs.hkk.hhs.hh',
  },
  menu: {
    bpm: 104,
    lead: ['72 . . 76 . . 79 .', '81 . 79 . 76 . . .', '77 . . 81 . . 84 .', '83 . 79 . 74 . . .',
      '72 . . 76 . . 79 .', '84 . 83 . 81 . 79 .', '77 . 76 . 74 . 71 .', '72 . . . 67 . 71 .'],
    chords: ['48 52 55', '45 48 52', '41 45 48', '43 47 50', '48 52 55', '45 48 52', '43 47 50', '48 52 55'],
    bass: [0, null, null, 7, null, null, 0, null],
    drums: 'k...h...k..hh...',
  },
  boss: {
    bpm: 150,
    lead: ['69 . 69 70 . 69 . 64', '69 . 69 72 . 70 . 69', '65 . 65 67 . 65 . 60', '64 . 68 . 71 . 74 73',
      '76 . 76 77 . 76 . 72', '74 . 72 . 70 . 69 .', '65 67 69 70 . 69 67 65', '64 . 64 . 68 71 76 .'],
    chords: ['45 48 52', '45 48 52', '41 45 48', '40 44 47', '45 48 52', '46 50 53', '41 45 48', '40 44 47'],
    bass: [0, null, 0, 0, null, 0, 12, 1],
    drums: 'k.kks..kk.kks.ss',
  },
  river: { // easygoing and funky
    bpm: 126,
    lead: ['69 . 72 . 76 . 74 72', '74 . 78 . 76 74 . 69', '72 . 76 . 79 . 76 72', '74 . 71 . 67 . 71 74',
      '77 . 76 72 . 69 72 76', '74 . 79 . 77 . 74 71', '72 . . 76 81 . 79 76', '81 . . . 76 . 79 .',
      '81 . 84 . 81 . 77 .', '79 . 84 . 88 . 84 79', '83 . 86 . 83 . 79 .', '84 . 81 . 76 . 81 84',
      '81 84 81 77 . 77 81 84', '79 . 76 . 72 . 76 79', '78 . 81 . 86 . 81 78', '80 . 83 . 88 . 83 80'],
    chords: ['45 48 52', '50 54 57', '45 48 52', '43 47 50', '41 45 48', '43 47 50', '45 48 52', '45 48 52',
      '41 45 48', '48 52 55', '43 47 50', '45 48 52', '41 45 48', '48 52 55', '50 54 57', '40 44 47'],
    bass: [0, null, 7, null, 0, null, 10, 12],
    drums: 'k..hs.hk..khs.hh',
  },
  canopy: { // bright, bouncing off the beat
    bpm: 146,
    lead: ['84 . 79 . 76 . 79 84', '81 . 84 . 86 84 . 81', '83 . 79 . 74 . 79 83', '84 . . 79 . 76 79 .',
      '88 . 84 . 81 . 84 88', '89 . 88 84 . 81 84 .', '86 . 83 . 79 . 83 86', '91 . 86 . 83 . 79 .',
      '77 81 . 84 . 81 77 .', '79 83 . 86 . 83 79 .', '76 79 . 83 . 79 76 .', '81 . 84 . 88 . 84 81',
      '89 . 84 . 81 84 . 89', '88 . 84 . 81 . 77 .', '86 . 83 86 . 91 . 86', '83 . 86 . 79 . 83 .'],
    chords: ['48 52 55', '41 45 48', '43 47 50', '48 52 55', '45 48 52', '41 45 48', '43 47 50', '43 47 50',
      '41 45 48', '43 47 50', '40 43 47', '45 48 52', '41 45 48', '41 45 48', '43 47 50', '43 47 50'],
    bass: [0, null, null, 12, null, 7, null, 12],
    drums: 'k.h.s.hkk.h.s.hs',
  },
  moonlit: { // darker, always moving
    bpm: 132,
    lead: ['74 . 74 77 . 74 . 81', '82 . 81 . 77 . 74 .', '79 . 79 84 . 79 . 76', '77 . 76 74 . . 69 .',
      '70 . 74 . 79 . 82 .', '81 . 77 . 74 . 77 81', '73 . 76 . 81 . 79 76', '73 . . 76 . 73 69 .',
      '82 . 86 . 89 . 86 82', '84 . 88 . 91 . 88 84', '86 . 81 . 77 81 . 86', '89 . 86 . 81 . . .',
      '82 81 79 . 74 . 79 82', '82 . 77 . 74 77 . 82', '84 . 79 . 76 79 . 84', '85 . 81 . 76 . 73 .'],
    chords: ['50 53 57', '46 50 53', '48 52 55', '50 53 57', '43 46 50', '50 53 57', '45 49 52', '45 49 52',
      '46 50 53', '48 52 55', '50 53 57', '50 53 57', '43 46 50', '46 50 53', '48 52 55', '45 49 52'],
    bass: [0, null, 0, null, 12, null, 0, 7],
    drums: 'k.hhk.s.k.hhkks.',
  },
};
for (const s of Object.values(SONGS)) {
  s.lead = s.lead.map((b) => b.split(' ').map((n) => (n === '.' ? null : +n)));
  s.chords = s.chords.map((b) => b.split(' ').map(Number));
}

// Battles pick one of these. The tune stays the same all battle and speeds up as your stack climbs (see heat).
export const BATTLE_SONGS = ['play', 'river', 'canopy', 'moonlit'];
const RUSH = 0.42; // how much faster with the stack at the very top
const PANIC = 'khshkhshkhshkkss'; // the drums when it is nearly there

export class Audio {
  constructor(ctx = null) {
    this.ctx = ctx;
    this.volume = { sound: 0.8, music: 0.7, voice: 0.9 }; // 0 to 1, set in Options
    this.key = 0; // the stage's key: semitones added to the music
    this.song = null; // name of the song that should be playing
    this.pos = 0; this.next = 0;
    this.heat = 0; this.aim = 0; // 0 for a low stack, 1 for one at the top: where the tempo is, and where it is heading
    if (ctx) this.wire();
  }

  // Browsers only allow sound after a tap or key press.
  unlock() {
    if (!this.ctx) {
      const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx({ latencyHint: 'interactive' });
      this.wire();
    }
    if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
  }

  wire() {
    const c = this.ctx, out = c.createDynamicsCompressor();
    const trim = c.createGain();
    out.threshold.value = -12; out.ratio.value = 12; out.attack.value = 0.002; out.release.value = 0.12;
    trim.gain.value = 0.66; out.connect(trim).connect(c.destination);
    const bus = (level) => { const g = c.createGain(); g.gain.value = level; g.connect(out); return g; };
    this.sfx = bus(LEVEL.sound); this.music = bus(LEVEL.music); this.voices = bus(LEVEL.voice);
    // Short echo, like the sound chip's built-in one.
    const echo = c.createDelay(1), back = c.createGain(), wet = c.createGain();
    echo.delayTime.value = 0.13; back.gain.value = 0.28; wet.gain.value = 0.22;
    echo.connect(back).connect(echo); echo.connect(wet).connect(out);
    this.sfx.connect(echo); this.voices.connect(echo); this.music.connect(echo);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; }
    // A small wooden room for the layered effects below.
    const n = Math.floor(c.sampleRate * 0.9), room = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const r = room.getChannelData(k); for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; r[i] = (s / 0x3fffffff - 1) * (1 - i / n) ** 3.6; } }
    this.room = c.createConvolver(); this.room.buffer = room; const wetRoom = c.createGain(); wetRoom.gain.value = 0.3; this.room.connect(wetRoom).connect(this.sfx);
    this.apply();
  }

  set(kind, v) { this.volume[kind] = v; this.apply(); }
  apply() {
    if (!this.ctx) return;
    const v = (k) => LEVEL[k] * this.volume[k] ** 1.6; // even steps to the ear
    this.sfx.gain.value = v('sound'); this.music.gain.value = v('music'); this.voices.gain.value = v('voice');
  }

  // ---- building blocks ----
  tone(f, { at = 0, len = 0.12, type = 'square', vol = 0.2, to = f, bus = this.sfx, attack = 0.003 } = {}) {
    const c = this.ctx, t = Math.max(c.currentTime, this.base ?? c.currentTime) + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.02); this.heard(bus, t + len);
  }
  hiss({ at = 0, len = 0.08, vol = 0.2, freq = 3000, q = 0.8, type = 'bandpass', bus = this.sfx } = {}) {
    const c = this.ctx, t = Math.max(c.currentTime, this.base ?? c.currentTime) + at, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    n.connect(f).connect(g).connect(bus); n.start(t, (this.pos * 0.037) % 0.8); n.stop(t + len + 0.02); this.heard(bus, t + len);
  }

  // ---- layers: a struck body, moving air, wood and mallets, each placed left to right in the room ----
  out({ at, pan, wet }) { const c = this.ctx, p = c.createStereoPanner(); p.pan.value = pan; p.connect(this.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w).connect(this.room); } return [Math.max(c.currentTime, this.base ?? c.currentTime) + at, p]; }
  body(f, to, len, vol, { at = 0, wet = 0.2, pan = 0, type = 'sine' } = {}) {
    const c = this.ctx, [t, p] = this.out({ at, pan, wet }), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0002, t + len); o.connect(g).connect(p); o.start(t); o.stop(t + len + 0.03); this.heard(this.sfx, t + len);
  }
  air(f, to, len, vol, { at = 0, wet = 0.2, pan = 0, type = 'bandpass', q = 1, rise = 0.004 } = {}) {
    const c = this.ctx, [t, p] = this.out({ at, pan, wet }), n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0002, t + len); n.connect(b).connect(g).connect(p); n.start(t, (this.pos * 0.037 + f * 0.0001) % 0.8); n.stop(t + len + 0.03); this.heard(this.sfx, t + len);
  }
  wood(f, vol, o = {}) { this.body(f, f * 0.82, 0.09, vol, { wet: 0.15, ...o }); this.body(f * 2.76, f * 2.5, 0.035, vol * 0.4, { wet: 0.1, ...o }); this.air(f * 4, f * 3, 0.02, vol * 0.5, { q: 2, wet: 0, ...o }); }
  mallet(f, vol, len = 0.45, o = {}) { this.body(f, f, len, vol, { wet: 0.5, ...o }); this.body(f * 3.93, f * 3.9, len * 0.22, vol * 0.35, { wet: 0.3, ...o }); this.wood(f * 0.5, vol * 0.35, o); }
  get muted() { return !this.ctx || !this.volume.sound || (this.ctx.state !== 'running' && !this.offline); }
  // The falling-block curtain: a clatter of blocks landing, then a rush of air as they leave. In seconds.
  curtain(full, away) {
    if (this.muted) return;
    for (let i = 0; i < 9; i++) this.wood(150 + (i * 67) % 130, 0.06 + i * 0.006, { at: full * (0.32 + i * 0.075), pan: ((i * 5) % 9) / 5 - 0.8 });
    this.body(110, 40, 0.22, 0.16, { at: full * 0.95 }); this.air(1800, 320, 0.42, 0.09, { at: away, rise: 0.12, wet: 0.4 });
  }

  // ---- effects ----
  play(name, a = {}) {
    if (!this.ctx || !this.volume.sound || (this.ctx.state !== 'running' && !this.offline)) return;
    const v = (a.vol ?? 1) * (TRIM[name] ?? 1);
    switch (name) {
      case 'move': return this.wood(620, 0.045 * v);
      case 'rotate': this.wood(480, 0.05 * v, { pan: -0.15 }); return this.wood(700, 0.05 * v, { at: 0.045, pan: 0.15 });
      case 'swap': this.air(900, 2600, 0.07, 0.055 * v, { q: 1.6, pan: -0.2 }); return this.wood(410, 0.08 * v, { at: 0.045, pan: 0.2 });
      case 'match': this.body(100, 48, 0.2, 0.11 * v, { wet: 0.1 }); return this.mallet(hz(72), 0.045 * v, 0.3);
      case 'pop': { // each pop is a step higher; each chain link starts higher again
        const i = a.i || 0, f = hz(67 + step(Math.min(24, i + ((a.chain || 1) - 1) * 2))), pan = (i % 5 - 2) * 0.22;
        this.mallet(f, 0.075 * v, 0.34, { pan }); return this.air(5000, 7800, 0.06, 0.035 * v, { type: 'highpass', wet: 0.3, pan });
      }
      case 'tally': return this.tone(hz(88 + Math.min(12, a.i || 0)), { len: 0.035, vol: 0.045 * v, type: 'triangle' });
      case 'bank': [0, 7, 12].forEach((n, i) => this.tone(hz(72 + Math.min(10, a.chain * 2) + n), { at: i * 0.03, len: 0.14, vol: 0.07 * v })); return;
      case 'step': return this.tone(a.i % 2 ? 150 : 175, { len: 0.05, to: 90, vol: 0.13 * v, type: 'triangle' });
      case 'meet': [72, 79].forEach((n, i) => this.mallet(hz(n), 0.07 * v, 0.4, { at: i * 0.09 })); return;
      case 'land': return this.wood(210, 0.07 * v);
      case 'thud': { // stone: a deep blow, grit, and pieces settling. Bigger is lower and longer.
        const big = Math.min(16, a.size || 3) / 16; this.body(92 - big * 26, 28, 0.32 + big * 0.35, (0.16 + big * 0.1) * v, { wet: 0.3 }); this.air(720, 90, 0.28 + big * 0.26, (0.16 + big * 0.1) * v, { type: 'lowpass', wet: 0.4 });
        for (let i = 0; i < 3 + big * 5; i++) this.wood(130 + (i * 71) % 190, 0.045 * v, { at: 0.06 + i * 0.055, pan: ((i * 3) % 5) / 4 - 0.5 }); return;
      }
      case 'crack': this.air(2400, 700, 0.14, 0.09 * v, { q: 0.8 }); [340, 260, 420].forEach((f, i) => this.wood(f, 0.06 * v, { at: i * 0.035, pan: i * 0.4 - 0.4 })); return;
      case 'reveal': return this.wood(hz(60 + step(Math.min(24, a.i || 0))), 0.06 * v);
      case 'combo': this.body(95, 45, 0.24, 0.13 * v); [0, 4, 7].forEach((n, i) => this.mallet(hz(76 + n), 0.055 * v, 0.4, { at: i * 0.05, pan: i * 0.3 - 0.3 })); return;
      case 'chain': { // a fanfare that climbs and lengthens with the chain, over a harder and harder hit
        const root = 67 + Math.min(12, (a.chain - 2) * 2), notes = [0, 4, 7, 12, 16, 19].slice(0, Math.min(6, a.chain + 1)), more = Math.min(1, a.chain / 6);
        this.body(120 + more * 40, 44, 0.26 + more * 0.15, (0.13 + more * 0.07) * v); this.air(3500, 9000, 0.3 + more * 0.3, (0.025 + more * 0.03) * v, { type: 'highpass', wet: 0.7, at: 0.08 });
        notes.forEach((n, i) => { this.mallet(hz(root + n), 0.07 * v, 0.45, { at: i * 0.055, pan: (i % 2 ? 0.3 : -0.3) * more }); this.tone(hz(root + n), { at: i * 0.055, len: 0.16, vol: 0.035 * v }); });
        return;
      }
      case 'send': this.air(420, 3000, 0.42, 0.11 * v, { q: 1.2, rise: 0.12, wet: 0.4 }); return this.body(180, 620, 0.3, 0.05 * v, { type: 'triangle' });
      case 'warn': [0, 0.13].forEach((at) => { this.body(311, 300, 0.1, 0.07 * v, { at, type: 'triangle' }); this.wood(155, 0.07 * v, { at }); }); return;
      case 'raise': this.air(260, 700, 0.12, 0.09 * v, { type: 'lowpass' }); return this.wood(170, 0.07 * v, { at: 0.04 });
      case 'count': this.wood(240, 0.1 * v); return this.mallet(hz(72), 0.08 * v, 0.3);
      case 'go': this.body(120, 42, 0.4, 0.16 * v); [72, 76, 79, 84].forEach((n, i) => { this.mallet(hz(n), 0.06 * v, 0.7, { pan: i * 0.4 - 0.6 }); this.tone(hz(n), { len: 0.3, vol: 0.03 * v }); }); return;
      case 'click': this.wood(330, 0.08 * v); this.mallet(659, 0.035 * v, 0.3, { at: 0.02 }); return this.mallet(988, 0.035 * v, 0.4, { at: 0.08 });
      case 'win': [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => { const at = 0.02 + i * 0.11; this.mallet(hz(n), 0.08 * v, i === 6 ? 1.1 : 0.35, { at, pan: (i % 3 - 1) * 0.3 }); this.tone(hz(n), { at, len: i === 6 ? 0.6 : 0.14, vol: 0.04 * v }); this.body(hz(n - 24), hz(n - 24), 0.2, 0.08 * v, { at }); }); return;
      case 'collapse': // the losing stack: one great blow, then blocks tumbling for as long as they fall
        this.body(130, 24, 1.1, 0.3 * v, { wet: 0.5 }); this.air(3200, 80, 1.3, 0.26 * v, { type: 'lowpass', wet: 0.7 }); this.air(4000, 300, 0.9, 0.06 * v, { at: 0.15, wet: 0.8 });
        for (let i = 0; i < 22; i++) this.wood(470 - i * 14 + (i * 53) % 90, 0.075 * v * (1 - i / 30), { at: 0.2 + i * 0.075 + ((i * 7) % 5) * 0.012, pan: ((i * 5) % 9) / 4.5 - 0.9 }); return;
      case 'unlock': this.body(120, 34, 0.6, 0.24 * v, { wet: 0.3 }); this.air(600, 9000, 0.7, 0.1 * v, { q: 1.2, rise: 0.05, wet: 0.7 }); [67, 72, 76, 79, 84, 88, 91].forEach((n, i) => this.mallet(hz(n), 0.085 * v, i > 4 ? 1.1 : 0.4, { at: 0.04 + i * 0.06, pan: (i % 3 - 1) * 0.35 })); [60, 67, 76].forEach((n) => this.tone(hz(n), { at: 0.46, len: 0.8, vol: 0.05 * v, type: 'triangle' })); return;
      case 'slam': this.body(170, 32, 0.45, 0.26 * v, { wet: 0.4 }); return this.air(1500, 160, 0.3, 0.2 * v, { type: 'lowpass', wet: 0.5 });
      case 'lose': [67, 66, 65, 64, 60].forEach((n, i) => { const at = i * 0.17; this.mallet(hz(n), 0.08 * v, i === 4 ? 1.1 : 0.3, { at }); this.tone(hz(n), { at, len: i === 4 ? 0.8 : 0.2, vol: 0.07 * v, type: 'triangle', to: i === 4 ? hz(48) : hz(n) }); }); return;
    }
  }

  // ---- power-ups ----
  power(name, vol = 1) {
    if (!this.ctx || !this.volume.sound || (this.ctx.state !== 'running' && !this.offline)) return;
    const v = (x) => x * vol * (TRIM[name] ?? 1);
    switch (name) {
      case 'collect': this.air(500, 7000, 0.45, v(0.06), { q: 2, rise: 0.3, wet: 0.6 }); this.body(76, 55, 0.45, v(0.12), { at: 0.3 }); [79, 84, 88, 91, 96].forEach((n, i) => this.mallet(hz(n), v(0.06), 0.7, { at: 0.1 + i * 0.055, pan: i * 0.3 - 0.6 })); return;
      case 'full': this.tone(210, { len: 0.12, vol: v(0.08) }); return this.tone(158, { at: 0.12, len: 0.2, vol: v(0.08) });
      case 'launch': this.air(380, 4200, 0.45, v(0.13), { q: 1.4, rise: 0.1, wet: 0.5, pan: 0.2 }); return this.body(200, 1100, 0.36, v(0.05), { type: 'sawtooth' });
      case 'freeze': this.air(2500, 9000, 0.5, v(0.08), { type: 'highpass', wet: 0.8 }); for (let i = 0; i < 9; i++) this.body(2200 + (i * 811) % 2500, 1500, 0.2 + (i % 4) * 0.08, v(0.025), { at: i * 0.035, wet: 0.9, pan: ((i * 4) % 9) / 4.5 - 0.9 }); this.body(190, 60, 0.35, v(0.12), { type: 'triangle' }); return this.air(900, 200, 0.25, v(0.12), { type: 'lowpass', at: 0.02 });
      case 'thaw': this.hiss({ len: 0.12, vol: v(0.12), freq: 4200 }); return this.tone(900, { len: 0.12, to: 1500, vol: v(0.05), type: 'triangle' });
      case 'fuse': this.tone(1700, { len: 0.6, to: 420, vol: v(0.07), type: 'sine' }); for (let i = 0; i < 6; i++) this.tone(980, { at: 0.1 + i * 0.09, len: 0.035, vol: v(0.07) }); return;
      case 'boom': this.body(130, 26, 0.9, v(0.3), { wet: 0.5 }); this.air(2600, 90, 0.8, v(0.28), { type: 'lowpass', wet: 0.6 }); this.air(3500, 1200, 0.1, v(0.12)); for (let i = 0; i < 6; i++) this.wood(260 - i * 20, v(0.06), { at: 0.12 + i * 0.07, pan: i % 2 ? 0.6 : -0.6 }); return;
      case 'scramble': for (let i = 0; i < 10; i++) this.tone(hz(64 + [0, 7, 3, 10, 5, 12, 2, 9, 6, 14][i]), { at: i * 0.065, len: 0.08, to: hz(70 + [7, 0, 10, 3, 12, 5, 9, 2, 14, 6][i]), vol: v(0.08) }); return;
      case 'vine': // creaking growth with rustling leaves
        for (let i = 0; i < 4; i++) { this.tone(120 + i * 38, { at: i * 0.1, len: 0.14, to: 175 + i * 52, vol: v(0.1), type: 'sawtooth' }); this.hiss({ at: 0.05 + i * 0.1, len: 0.09, vol: v(0.16), freq: 3200 + i * 700 }); }
        return this.tone(180, { at: 0.44, len: 0.18, to: 70, vol: v(0.22), type: 'triangle' });
      case 'shove': for (let i = 0; i < 4; i++) this.tone(62 + i * 14, { at: i * 0.07, len: 0.16, to: 48, vol: v(0.4), type: 'triangle' }); this.hiss({ len: 0.4, vol: v(0.4), freq: 240, type: 'lowpass' }); return this.tone(150, { at: 0.05, len: 0.32, to: 420, vol: v(0.08), type: 'sawtooth' });
      case 'colorblind': for (let i = 0; i < 6; i++) this.tone(hz(84 - i * 5), { at: i * 0.07, len: 0.16, to: hz(80 - i * 5), vol: v(0.08), type: 'triangle' }); return this.hiss({ len: 0.5, vol: v(0.1), freq: 900 });
      case 'petrify': for (let i = 0; i < 7; i++) this.tone(150 - i * 14, { at: i * 0.07, len: 0.14, to: 60, vol: v(0.3), type: 'square' }); this.hiss({ len: 0.6, vol: v(0.35), freq: 380, type: 'lowpass' }); return this.tone(46, { at: 0.45, len: 0.5, to: 32, vol: v(0.45), type: 'sine' });
      case 'pinball': this.hiss({ len: 0.18, vol: v(0.16), freq: 1200 }); [60, 67, 72, 79].forEach((n, i) => this.tone(hz(n), { at: i * 0.05, len: 0.09, vol: v(0.09) })); return;
      case 'ping': return this.tone(1500 + Math.random() * 500, { len: 0.09, to: 1300, vol: v(0.07), type: 'triangle' });
      case 'smash': this.tone(hz(88 + Math.floor(Math.random() * 3) * 2), { len: 0.14, vol: v(0.09) }); return this.hiss({ len: 0.05, vol: v(0.16), freq: 2600 });
      case 'ballend': [91, 86, 82, 77, 74].forEach((n, i) => this.tone(hz(n), { at: i * 0.09, len: 0.2, vol: v(0.07 - i * 0.01), type: 'sine' })); return;
      case 'free': [72, 79, 84, 91].forEach((n, i) => this.tone(hz(n), { at: i * 0.04, len: 0.12, vol: v(0.09), type: 'triangle' })); for (let i = 0; i < 3; i++) this.hiss({ at: i * 0.05, len: 0.07, vol: v(0.2), freq: 2200 + i * 1500 }); return;
      case 'talk': return this.tone(150 + Math.random() * 40, { len: 0.045, vol: v(0.05), type: 'triangle' });
      case 'stuck': this.tone(170, { len: 0.07, to: 110, vol: v(0.12), type: 'square' }); return this.hiss({ len: 0.06, vol: v(0.14), freq: 2600 });
      case 'alarm': this.tone(620, { len: 0.09, to: 930, vol: v(0.06) }); return this.tone(95, { len: 0.16, to: 60, vol: v(0.2), type: 'triangle' });
      case 'surge': for (let i = 0; i < 3; i++) this.tone(330, { at: i * 0.21, len: 0.19, to: 820, vol: v(0.08), type: 'sawtooth' }); return;
    }
  }

  // ---- character abilities, as they land ----
  ability(name, vol = 1) {
    if (!this.ctx || !this.volume.sound || (this.ctx.state !== 'running' && !this.offline)) return;
    const v = (x) => x * vol * (TRIM[name] ?? 1);
    switch (name) {
      case 'nap': [79, 76, 72, 69, 64, 60].forEach((n, i) => this.tone(hz(n), { at: i * 0.13, len: 0.4, vol: v(0.1), type: 'sine' })); return this.tone(180, { at: 0.75, len: 0.8, to: 90, vol: v(0.16), type: 'triangle' });
      case 'ready': this.air(400, 6000, 0.5, v(0.09), { q: 1.5, rise: 0.35, wet: 0.5 }); [60, 67, 72, 76, 79, 84].forEach((n, i) => this.mallet(hz(n), v(0.09), 0.5, { at: i * 0.055 })); return this.body(110, 52, 0.5, v(0.2), { at: 0.33, wet: 0.3 });
      case 'wake': return [72, 79, 84].forEach((n, i) => this.tone(hz(n), { at: i * 0.05, len: 0.12, vol: v(0.1), type: 'triangle' }));
      case 'sticky': for (let i = 0; i < 6; i++) { this.tone(420 - i * 45, { at: i * 0.07, len: 0.12, to: 130, vol: v(0.2), type: 'sine' }); this.hiss({ at: i * 0.07, len: 0.06, vol: v(0.2), freq: 700 + i * 120, type: 'lowpass' }); } return;
      case 'unstick': return this.tone(170, { len: 0.12, to: 680, vol: v(0.2), type: 'sine' });
      case 'tricky': [72, 78, 73, 79, 74, 80, 88].forEach((n, i) => this.tone(hz(n), { at: i * 0.06, len: 0.09, vol: v(0.09) })); return;
      case 'tricked': [88, 82, 76, 70, 64].forEach((n, i) => this.tone(hz(n), { at: i * 0.07, len: 0.13, to: hz(n - 5), vol: v(0.11), type: 'sawtooth' })); return;
      case 'flap': for (let i = 0; i < 5; i++) { this.hiss({ at: i * 0.38, len: 0.34, vol: v(0.4), freq: i % 2 ? 900 : 1500, q: 1.4 }); this.hiss({ at: i * 0.38, len: 0.08, vol: v(0.3), freq: 380, type: 'lowpass' }); } return;
      case 'forget': for (let i = 0; i < 3; i++) { this.tone(90, { at: i * 0.2, len: 0.16, to: 40, vol: v(0.4), type: 'triangle' }); this.tone(hz(72 + i * 4), { at: i * 0.2, len: 0.2, vol: v(0.1) }); } return;
      case 'chameleon': [84, 80, 88, 78, 90, 82].forEach((n, i) => this.tone(hz(n), { at: i * 0.055, len: 0.16, to: hz(n + (i % 2 ? 7 : -7)), vol: v(0.08), type: 'sine' })); return;
      case 'shift': return this.tone(hz(76 + Math.floor(Math.random() * 5) * 2), { len: 0.09, to: hz(88), vol: v(0.08), type: 'triangle' });
      case 'roll': for (let i = 0; i < 5; i++) { this.hiss({ at: i * 0.14, len: 0.2, vol: v(0.35), freq: 340 + (i % 2) * 380, type: 'lowpass' }); this.tone(110 + (i % 2) * 60, { at: i * 0.14, len: 0.14, to: 170 - (i % 2) * 70, vol: v(0.2), type: 'triangle' }); } return;
      case 'roar': for (const [f, pan] of [[108, -0.35], [161, 0.35], [74, 0]]) this.body(f * 1.5, f * 0.7, 1.1, v(0.075), { type: 'sawtooth', wet: 0.6, pan }); this.air(700, 260, 1.1, v(0.24), { q: 0.9, rise: 0.12, wet: 0.7 }); this.air(1900, 700, 0.8, v(0.09), { q: 2, at: 0.05, rise: 0.1, wet: 0.6 }); return this.body(60, 30, 1, v(0.16), { at: 0.02 });
    }
  }

  // ---- character voices ----
  // An animal call: pitch and loudness follow [time, value] points through a mouth-like filter.
  // wob: [rate, depth] shakes the pitch. rasp: [rate, depth] chops the loudness (growls, croaks).
  call({ at = 0, pitch, vol = 0.5, type = 'sawtooth', mouth = [[0, 900]], q = 3, wob, rasp, air = 0 }) {
    const c = this.ctx, t = c.currentTime + at, end = pitch.at(-1)[0];
    const curve = (param, pts, k = 1) => pts.forEach(([x, v], i) => (i ? param.exponentialRampToValueAtTime(v * k, t + x) : param.setValueAtTime(v * k, t + x)));
    const env = c.createGain(), f = c.createBiquadFilter();
    env.gain.setValueAtTime(0.001, t); env.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, end * 0.25));
    env.gain.setValueAtTime(vol, t + end * 0.65); env.gain.exponentialRampToValueAtTime(0.001, t + end);
    f.type = 'bandpass'; f.Q.value = q; curve(f.frequency, mouth);
    f.connect(env).connect(this.voices); this.heard(this.voices, t + end);
    const lfo = (rate, depth, param) => { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = rate; g.gain.value = depth; l.connect(g).connect(param); l.start(t); l.stop(t + end); };
    for (const [mult, level, det] of [[1, 0.6, 0], [1.005, 0.4, 9], [0.5, 0.35, 0]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.detune.value = det; curve(o.frequency, pitch, mult); g.gain.value = level;
      if (wob) lfo(wob[0], pitch[0][1] * mult * wob[1], o.frequency);
      if (rasp) lfo(rasp[0], level * rasp[1], g.gain);
      o.connect(g).connect(f); o.start(t); o.stop(t + end + 0.02);
    }
    if (air) { const n = c.createBufferSource(), g = c.createGain(); n.buffer = this.noise; g.gain.value = air; n.connect(g).connect(f); n.start(t, 0.1, end); }
  }

  // Remembers when the last voice will be over.
  heard(bus, until) { if (bus === this.voices) this.voiceEnd = Math.max(this.voiceEnd || 0, until); }
  // A voice for menus: stays quiet while another one is still going, so clicking fast cannot pile them up.
  speak(id, how) { if (this.ctx && this.ctx.currentTime < (this.voiceEnd || 0)) return false; this.voice(id, how); return true; }

  // big: a longer, higher-energy version for large combos and long chains.
  voice(id, { big = false, vol = 1 } = {}) {
    if (!this.ctx || !this.volume.voice || (this.ctx.state !== 'running' && !this.offline)) return;
    const v = (x) => x * vol * EVEN[id], L = big ? 1.45 : 1;
    switch (id) {
      case 'dozer': // a long, rising and sinking yawn
        return this.call({ pitch: [[0, 190], [0.35 * L, big ? 420 : 330], [0.95 * L, 120]], type: 'triangle', vol: v(1.5), mouth: [[0, 400], [0.4 * L, 1100], [0.95 * L, 350]], q: 1.2, wob: [5, 0.03], air: 0.12 });
      case 'pip': // two (or four) springy croaks
        for (let i = 0; i < (big ? 4 : 2); i++) this.call({ at: i * 0.17, pitch: [[0, 210 + i * 25], [0.05, 330 + i * 30], [0.13, 260 + i * 30]], type: 'square', vol: v(0.8), mouth: [[0, 700], [0.13, 1500]], q: 4, rasp: [58, 0.9] });
        return;
      case 'zuzu': // giggles running up the scale
        for (let i = 0; i < (big ? 8 : 5); i++) this.call({ at: i * 0.085, pitch: [[0, 640 + i * 55], [0.03, 900 + i * 70], [0.075, 700 + i * 55]], type: 'triangle', vol: v(1.1), mouth: [[0, 1500], [0.075, 2200]], q: 1.4 });
        return;
      case 'tango': // harsh double squawk
        for (let i = 0; i < (big ? 3 : 2); i++) this.call({ at: i * 0.2, pitch: [[0, 520], [0.05, 860 - i * 60], [0.17, 430]], vol: v(0.9), mouth: [[0, 1500], [0.06, 2600], [0.17, 1400]], q: 3, rasp: [92, 0.8], air: 0.25 });
        return;
      case 'boomer': // trumpet blast
        this.call({ pitch: [[0, 260], [0.12, 520], [0.5 * L, big ? 690 : 580], [0.72 * L, 340]], vol: v(0.9), mouth: [[0, 900], [0.15, 2000], [0.72 * L, 1100]], q: 1.6, wob: [17, 0.05], air: 0.08 });
        return this.call({ pitch: [[0, 390], [0.12, 780], [0.5 * L, big ? 1035 : 870], [0.72 * L, 510]], type: 'square', vol: v(0.28), mouth: [[0, 1800], [0.72 * L, 1500]], q: 1.5, wob: [17, 0.05] });
      case 'prisma': // a slinky slide, then the tongue
        this.call({ pitch: [[0, 380], [0.1, 760], [0.2, 460], [0.32, big ? 1500 : 1050]], type: 'sine', vol: v(1.6), mouth: [[0, 700], [0.32, 1200]], q: 0.7, wob: [28, 0.12] });
        for (let i = 0; i < (big ? 3 : 1); i++) this.call({ at: 0.34 + i * 0.12, pitch: [[0, 2400], [0.07, 260]], type: 'triangle', vol: v(1.3), mouth: [[0, 2200], [0.07, 500]], q: 0.8, air: 0.4 });
        return;
      case 'snaps': // low bellow, then jaws
        this.call({ pitch: [[0, 78], [0.2 * L, 112], [0.45 * L, 66]], vol: v(1.5), mouth: [[0, 260], [0.2 * L, 520], [0.45 * L, 240]], q: 1.3, rasp: [24, 0.85], air: 0.2 });
        for (let i = 0; i < (big ? 3 : 1); i++) { this.hiss({ at: 0.46 * L + i * 0.13, len: 0.05, vol: v(1), freq: 1500, bus: this.voices }); this.tone(210, { at: 0.46 * L + i * 0.13, len: 0.07, to: 80, vol: v(0.6), type: 'square', bus: this.voices }); }
        return;
      case 'jinx': // roar
        return this.call({ pitch: [[0, 120], [0.14, big ? 265 : 215], [0.4 * L, 165], [0.8 * L, 74]], vol: v(1.4), mouth: [[0, 500], [0.16, 1300], [0.8 * L, 380]], q: 1.1, rasp: [36, 0.75], air: 0.45 });
      case 'mossgrin': // grinding stone and a voice from under it
        this.call({ pitch: [[0, 58], [0.4 * L, 72], [1.0 * L, 41]], type: 'square', vol: v(1.5), mouth: [[0, 200], [0.4 * L, 620], [1.0 * L, 170]], q: 1.5, rasp: [13, 0.7], air: 0.5 });
        for (let i = 0; i < (big ? 6 : 3); i++) this.hiss({ at: 0.1 + i * 0.16, len: 0.15, vol: v(0.8), freq: 260 + (i % 3) * 120, type: 'lowpass', bus: this.voices });
    }
  }

  // ---- music ----
  setSong(name, key = this.key) {
    this.key = key;
    if (this.song === name) return;
    this.song = name; this.pos = 0; this.next = 0; this.heat = this.aim = 0;
  }

  // Call often. Schedules notes a little ahead so the beat stays steady.
  update(ahead = 0.18) {
    const c = this.ctx, s = SONGS[this.song];
    if (!s || !c || !this.volume.music || (c.state !== 'running' && !this.offline)) { this.next = 0; return; }
    if (this.next < c.currentTime - 0.3 || !this.next) this.next = c.currentTime + 0.04;
    this.heat += (this.aim - this.heat) * (this.aim > this.heat ? 0.03 : 0.012); // quick to worry, slow to calm down
    const len = 30 / (s.bpm * (1 + RUSH * this.heat)), drums = this.heat > 0.8 ? PANIC : s.drums; // len: an eighth note
    for (; this.next < c.currentTime + ahead; this.next += len, this.pos++) {
      const bar = Math.floor(this.pos / 8) % s.lead.length, e = this.pos % 8, chord = s.chords[bar];
      const at = { bus: this.music };
      this.base = this.next;
      const n = s.lead[bar][e] && s.lead[bar][e] + this.key;
      if (n) { // marimba-like lead: a round tone with a bright, short overtone
        this.tone(hz(n), { ...at, len: 0.3, vol: 0.3, type: 'triangle' });
        this.tone(hz(n + 24), { ...at, len: 0.05, vol: 0.06, type: 'sine' });
        this.tone(hz(n), { ...at, len: 0.12, vol: 0.05 });
      }
      const b = s.bass[e];
      if (b !== null) this.tone(hz(chord[0] - 12 + b + this.key), { ...at, len: len * 1.1, vol: 0.42, type: 'triangle' });
      if (e % 2) for (const k of chord) this.tone(hz(k + 12 + this.key), { ...at, len: 0.07, vol: 0.055 });
      for (let h = 0; h < 2; h++) {
        const d = drums[(e * 2 + h) % 16], t = { ...at, at: h * len / 2 };
        if (d === 'k') this.tone(150, { ...t, len: 0.12, to: 42, vol: 0.6, type: 'sine' });
        if (d === 's') this.hiss({ ...t, len: 0.11, vol: 0.26, freq: 1900 });
        if (d === 'h') this.hiss({ ...t, len: 0.03, vol: 0.09, freq: 8000, type: 'highpass' });
      }
      this.base = undefined;
    }
  }
}

// A combo of five or more, or any chain, makes the character call out.
export const isShout = (e) => e.type === 'clear' && (e.size >= 5 || e.chain > 1);
export const isBig = (e) => e.size >= 7 || e.chain >= 4;

// Turns one tick of engine events into sound. The rival is quieter.
export function soundEvents(audio, match, side, chars, both = false) { // both: two players share this screen
  match.boards.forEach((b, i) => {
    const mine = both || i === side, vol = mine ? 1 : 0.32;
    let landed = false;
    if (b.events.some((e) => e.type === 'free')) audio.power('free', vol);
    if (b.boomAt === b.tick) audio.power('boom', mine ? 1 : 0.5);
    if (b.surge > 0 && b.surge % 24 === 0) audio.power('alarm', vol * (1.2 - b.surge / 600)); // keeps sounding, a little louder each time
    if (b.freeze === 1) audio.power('thaw', vol);
    for (const e of b.events) {
      if (e.type === 'move' || e.type === 'rotate' || e.type === 'swap' || e.type === 'raise') { if (mine) audio.play(e.type); }
      else if (e.type === 'clear') {
        if (e.chain > 1) audio.play('chain', { chain: e.chain, vol });
        else audio.play(e.size > 3 ? 'combo' : 'match', { vol });
        if (isShout(e)) audio.voice(chars[i], { big: isBig(e), vol: mine ? 1 : 0.6 });
      } else if (e.type === 'pop') audio.play('pop', { i: e.i, chain: e.chain, vol });
      else if (e.type === 'break') audio.play('crack', { vol });
      else if (e.type === 'reveal') audio.play('reveal', { i: e.i, vol });
      else if (e.type === 'collect') audio.power(e.kept ? 'collect' : 'full', vol);
      else if (e.type === 'ball') audio.power('pinball', vol);
      else if (e.type === 'ping') audio.power(e.hit ? 'smash' : 'ping', vol);
      else if (e.type === 'ballend') audio.power('ballend', vol);
      else if (e.type === 'faster') { if (mine) audio.play('go'); }
      else if (e.type === 'overflow') { if (mine) { audio.power('boom'); audio.play('lose'); } }
      else if (e.type === 'perk') audio.play('bank', { chain: 4 });
      else if (e.type === 'shoved') audio.power('shove', mine ? 1 : 0.45);
      else if (e.type === 'push' && (both || !mine)) audio.play('warn');
      else if (e.type === 'chip') { if (mine) audio.play('crack', { vol: 0.8 }); }
      else if (e.type === 'stuck') { if (mine) audio.power('stuck'); }
      else if (e.type === 'launch') audio.power('launch', mine ? 1 : 0.8);
      else if (e.type === 'ability') { audio.power('launch', mine ? 1 : 0.8); audio.voice(chars[i], { big: true, vol: mine ? 1 : 0.8 }); if (e.name === 'forget') audio.ability('forget', mine ? 1 : 0.8); }
      else if (e.type === 'ready') audio.ability('ready', mine ? 1 : 0.35);
      else if (e.type === 'struck') audio.ability(e.name, mine ? 1 : 0.7);
      else if (e.type === 'tricked') { audio.ability('tricked', mine ? 1 : 0.7); audio.voice(chars[1 - i], { vol: 0.8 }); }
      else if (e.type === 'wake' || e.type === 'shift' || e.type === 'unstick') { if (mine) audio.ability(e.type); }
      else if (e.type === 'hit') audio.power(POWERS[e.kind], mine ? 1 : 0.7);
      else if (e.type === 'bomb') { audio.power('fuse', vol); b.boomAt = b.tick + BOMB_FUSE_TICKS; }
      else if (e.type === 'attack') audio.play(mine ? 'send' : 'warn', { vol: mine ? 1 : 0.8 });
      else if (e.type === 'land' && e.garbage) audio.play('thud', { size: e.w * e.h, vol: mine ? 1 : 0.5 });
      else if (e.type === 'land' && !landed) { landed = true; audio.play('land', { vol }); }
    }
  });
}
