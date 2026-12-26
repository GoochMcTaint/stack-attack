import { abilityOf, abilitiesOf } from '../shared/abilities.js';
import { Match } from '../core/match.js';
import { IDLE, FALL } from '../core/board.js';
import { Bot } from '../ai/bot.js';
import { BTN, TICKS_PER_SECOND, COUNTDOWN_TICKS, COLORS, ROWS, START_ROWS } from '../core/config.js';
import { OnlineClient } from '../net/client.js';
import { RoomClient, findRoom } from '../net/room.js';
import { PLAYABLE, BOSS, who, canPlay } from '../shared/roster.js';
import { battle, rivals, STAGES } from '../shared/campaign.js';
import { newRun, cleanRun, roundBattle, roundDone, takePerk, goals, ROUNDS } from '../shared/adventure.js';
import { LINES, perkName, perkText } from '../shared/perks.js';
import { WAYS, blitzBattle, blitzGoals } from '../shared/blitz.js';
import { starGoals, starsFor } from '../shared/stars.js';
import { rankOf, rankHint } from '../shared/rank.js';
import { Lesson, STEPS, PARTS } from '../shared/lessons.js';
import { Audio, soundEvents, BATTLE_SONGS } from './audio.js';
import { ACTIONS, HALVES, Input, keyName, padName, goodPad, DEFAULT_KEYS, DEFAULT_PAD, upgradeKeys, upgradePad } from './input.js';
import { Renderer, ENDING, FONT, uiScale } from './render.js';
import { MenuArt } from './title.js';
import { Picker } from './pick.js';
import { Stage } from './stage.js';
import { Curtain } from './curtain.js';
import { drawCharacter, sprite, walker } from './characters.js';
import { itemIcon } from './wardrobe.js';
import { SLOTS, ITEMS, cleanWear } from '../shared/items.js';
import { PICTURES, cleanPicture } from '../shared/pictures.js';
import { pictureArt } from './pictures.js';
import { Reveal } from './reveal.js';
import { Cutscene } from './cutscene.js';
import { nameplate as logo } from './nameplate.js';
import { ART } from '../themes/art.js';
import { ACTIVE } from '../themes/index.js';
import { cleanProgress, battleDone, blitzDone, storyDone, bossOpen, bossBeaten, toward, describe, claim, collected } from '../shared/unlocks.js';
import { HEAD } from './pixels.js';
import { PALETTE, drawBlock } from './blocks.js';
import { POWER_LOOK } from './sprites.js';
import { pixelPower, pixelPerk, pixelStar, pixelRank, pixelButton, pixelCross } from './icons.js';
import { paintStars, landed, showTime } from './starshow.js';
import { endingOf, paintEnding } from './ending.js';
import { SERVER_URL } from './settings.js';

const $ = (id) => document.getElementById(id);
const all = (q) => [...document.querySelectorAll(q)];
const title = (s) => s[0].toUpperCase() + s.slice(1);
const seed = () => (Math.random() * 2 ** 31) | 0;
const points = (n) => n.toLocaleString('en-US');
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Saved on this device. Everything still works when storage is unavailable.
const load = (k, or) => { try { return JSON.parse(localStorage.getItem('stack-attack:' + k)) ?? or; } catch { return or; } };
const save = (k, v) => { try { localStorage.setItem('stack-attack:' + k, JSON.stringify(v)); keep(); } catch { /* private mode */ } };
let keeping = 0;
const keep = () => { if (globalThis.desktop?.saved) { clearTimeout(keeping); keeping = setTimeout(globalThis.desktop.saved, 150); } }; // the desktop app writes to disk, once for several saves in a row

export function createApp() {
  const input = new Input(), view = new Renderer($('view')), art = new MenuArt(view), picker = new Picker(view, art), audio = new Audio(), stage = new Stage(view), curtain = new Curtain($('curtain'), audio, view.calm);
  // mode: menu, splash, play, pause, online, over
  const app = {
    input, view, audio, mode: 'menu', screen: 'title', match: null, bots: [null, null], side: 0, names: ['', ''],
    togglePause,
  };
  input.enabled = () => ['play', 'local', 'online', 'tutorial'].includes(app.mode);
  let hero = load('hero', 'pip'), rival = load('rival', 'jinx'), level = load('level', 'medium');
   // who is playing: the profile's animal, or the one a story or adventure was started with
  const progress = cleanProgress(load('progress', null)), owned = (id) => progress.got.includes(id); // see src/shared/unlocks.js
  if (!canPlay(hero) || (hero === BOSS.id && !bossOpen(progress))) hero = 'pip';
  const havePic = (p) => !p.unlock || owned(p.id);
  let picture = cleanPicture(load('picture', `pic-${hero}`)); if (!havePic(PICTURES.find((p) => p.id === picture))) picture = PICTURES[0].id; // the player's own; characters are picked before each game
  let mine = hero, wear = cleanWear(load('wear', [])).filter(owned);
  if (!who(rival) || rival === BOSS.id) rival = 'jinx';
  if (!['easy', 'medium', 'hard'].includes(level)) level = 'medium';
  // High scores on this device, for each difficulty: a whole Story (runs), a whole Adventure, and a single CPU battle.
  const best = { runs: {}, adventure: {}, blitz: {}, cpu: {}, ...load('best', {}) };
  function record(table, key, score) { const old = best[table][key] || 0; if (score <= old) return false; best[table][key] = score; save('best', best); return true; }
  let kind = null; // campaign (Story), run (Adventure), cpu, player
  let run = null, setup = 'campaign'; // run: the Adventure being played, see src/shared/adventure.js. setup: which of the two the menus are for
  let campaign = null, current = null; // current: { rival, skill, level, boost, boss }
  let journey = null, walkedTo = ''; // the walk to the next rival, and the last one finished
  let shownAt = 0, device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; // device: what the player last used
  let overAt = 0, splash = null, online = null, serverResult = null, optionsFrom = 'title', profileFrom = 'title', tune = null;
  const popped = []; // the pop-outs open on the mode menu

  // ---- screens -----------------------------------------------------------
  const BACK = {
    modes: () => (popped.length ? popIn() : toTitle()), powers: () => show(powersFrom), pick: () => { if (!picker.locked) choosing.back(); }, profile: () => show(profileFrom), welcome: () => toTitle(), perkPick: () => ($('perkCards').className === 'colors' ? pickPerk() : toTitle()), runEnd: () => toTitle(), join: () => popTo('versus', 'Vs. Local Player'), lobby: () => { hangUp(); popTo('versus', 'Vs. Online Player'); }, room: () => { online?.leave(); place = null; lobby(); },
    result: () => ($('backMenu').hidden ? $('toMenu') : $('backMenu')).click(),
    options: () => show(optionsFrom), wiping: () => show('options'), bye: () => toTitle(), waiting: () => stopWaiting(), pause: () => togglePause(), ladder: () => toTitle(), scene: () => scene.stop(),
  };

  function show(id) {
    popIn(0, false);
    app.screen = id; shownAt = performance.now(); if (id !== 'result') tell(); // leaving before the news was told
    $('panel').hidden = !id;
    for (const s of $('panel').children) s.hidden = s.id !== id;
    if (!id) { prompts(); document.activeElement?.blur(); return; }
    prompts(); $('panel').scrollTop = 0; fit(); // the bar takes some of the height
    if (id === 'title' || id === 'modes') { $(id).append($('toProfile')); const r = rankOf(progress.rank); $('meName').textContent = myName(); $('meRank').textContent = r.name; badge($('meBadge'), r); portrait($('mePic'), picture); topButton(); }
    $('panel').querySelectorAll('.menu').forEach((s) => { if (!s.hidden) document.documentElement.style.setProperty('--head', `url(${headOf(hero)})`); }); prompts();
    if (id === 'title') $('learn').classList.toggle('new', !load('learned', false)); // newcomers are pointed at the tutorial
    const first = $(id).querySelector('[aria-pressed=true]:not([hidden])') || [...$(id).querySelectorAll('button,input')].find(seen);
    if (first?.tagName !== 'INPUT') first?.focus({ preventScroll: true });
    prompts();
  }

  // The hero's head marks the line you are on.
  const heads = {}, headOf = (id) => heads[id] ||= copy(sprite(id, 'happy'), HEAD).toDataURL();
  // ---- which key does what ----
  // Pictures of a key or a controller button, for whatever the player is holding. n: 0 select, 1 back, 3 profile.
  const KEYS = { 0: 'Enter', 1: 'Esc', 3: 'P' }, caps = {};
  const keyLabel = (n) => (device === 'pad' ? padName(n, input.family) : KEYS[n]);
  function keyArt(n) { // the same as a picture, to put on a button
    const name = keyLabel(n), id = (device === 'pad' ? 'pad ' : 'key ') + name; if (caps[id]) return caps[id];
    if (device === 'pad') return (caps[id] = `url(${pixelButton(name).toDataURL()})`);
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = `56px ${FONT}`; g.font = font; const w = Math.ceil(g.measureText(name).width); c.width = w + 36; c.height = 78;
    g.fillStyle = '#1e1728'; g.fillRect(0, 0, c.width, 78); g.fillStyle = '#8d86a8'; g.fillRect(6, 6, c.width - 12, 66); g.fillStyle = '#e9e4f5'; g.fillRect(6, 6, c.width - 12, 57); g.font = font; g.fillStyle = '#1e1728'; g.fillText(name, 18, 54); return (caps[id] = `url(${c.toDataURL()})`);
  }
  // The button on this page that does the same as going back.
  const backButton = () => { const s = $(app.screen); return { powers: $('powerGrid').lastElementChild, ladder: $('leaveLadder'), runEnd: $('runDone'), pause: $('resume'), waiting: $('cancelWait'), result: $('backMenu').hidden ? $('toMenu') : $('backMenu') }[app.screen] || s.querySelector('[data-back]'); };
  // Puts the keys on the buttons, and lists along the bottom what can be done from here.
  function prompts() {
    const root = document.documentElement.style; root.setProperty('--key-go', keyArt(0)); root.setProperty('--key-back', keyArt(1)); document.body.classList.toggle('touch', device === 'touch');
    if (reveal.open) $('revealGo').replaceChildren(...(device === 'touch' ? [] : [device === 'pad' ? pixelButton(padName(0, input.family)) : Object.assign(document.createElement('kbd'), { textContent: 'Space' })]), device === 'touch' ? 'Tap to continue' : 'Continue');
    const page = !reveal.open && !lesson && !splash && device !== 'touch' && app.screen && $(app.screen); $('prompts').hidden = !page; $('game').classList.toggle('keyed', !!page); if (!page) return;
    const at = document.activeElement, near = page.contains(at) ? at : null, back = BACK[app.screen] && backButton();
    for (const b of $('panel').querySelectorAll('[data-key]')) if (b !== back) delete b.dataset.key;
    if (back && !popped.length) back.dataset.key = 'back';
    const item = (art, text) => { const s = document.createElement('span'); s.append(...art, text); return s; }, cap = (text) => Object.assign(document.createElement('kbd'), { textContent: text }), key = (n) => [device === 'pad' ? pixelButton(padName(n, input.family)) : cap(KEYS[n])], sides = [cap('◀'), cap('▶')], out = [];
    const typing = isText(near), does = app.screen === 'pick' ? (choosing.foe ? 'Fight' : 'Choose') : app.screen === 'perkPick' ? 'Take it' : near?.closest('#keys') ? 'Change this control' : typing ? (near.readOnly ? 'Type' : near.form ? null : 'Done') : near?.type === 'range' || app.screen === 'powers' ? null : 'Select';
    if (listening) out.push(item([], tab === 'pad' ? 'Press a button on the controller' : 'Press a key'));
    else {
      if (app.screen === 'pick') { out.push(item(sides, choosing.foe ? 'Rival' : 'Character')); }
      else if (app.screen !== 'join' && app.screen !== 'scene') { out.push(item([pixelCross()], 'Move')); if (near?.type === 'range') out.push(item(sides, 'Adjust')); if (near?.id === 'thisItem') out.push(item(sides, 'Browse')); }
      if (app.screen === 'scene') out.push(item(key(0), 'Next')); else if (app.screen === 'join') out.push(item(key(0), seat.includes(null) ? 'Join' : 'Choose characters')); else if (does && near) out.push(item(key(0), does));
      if (BACK[app.screen]) out.push(item(key(1), popped.length ? 'Back' : back?.textContent.trim() || (app.screen === 'perkPick' && $('perkCards').className !== 'colors' ? 'Save and quit' : 'Back')));
      if (app.screen === 'title') out.push(item(key(3), 'Profile')); // on the next page the button itself says so: the hints need the room
    }
    const tip = document.createElement('em'); tip.textContent = near?.dataset.tip || ''; $('prompts').replaceChildren(...out, tip);
  }
  // Leaving one scene for another happens behind falling blocks. Moving between menus over the same scene does not.
  const swapTo = (change) => curtain.play(change);
  const SCENE = '#toProfile,#toOptions,#learn,#ready,#toPowers,[data-far],#runAgain,#runDone,#leaveLadder,#endDone,#roomPick,#fight,#again,#toMenu,#backMenu,#quit,#perkCards button';
  $('panel').addEventListener('click', (e) => { // pressed: hold the button's own action until the screen is covered
    const b = e.target.closest('button'); if (!b) return;
    if (app.screen === 'result' && tell()) { award.done = true; e.stopPropagation(); e.preventDefault(); return; } // the prizes first, then on with it
    if (curtain.busy && !b.passing) { e.stopPropagation(); e.preventDefault(); return; }
    if (b.passing || curtain.calm || !b.matches(SCENE) || (b.id === 'quit' && kind === 'run' && !quitting) || (b.id === 'ready') || (b.closest('#perkCards') && performance.now() - shownAt < 350)) return;
    e.stopPropagation(); e.preventDefault(); audio.play('click'); swapTo(() => { b.passing = true; b.click(); b.passing = false; });
  }, true);
  // The line under the mouse is picked out, but only when the mouse itself moves: browsers also report a pointer at rest
  // when the menu slides beneath it, and that would snatch the selection back from a controller.
  let mouseAt = null;
  $('panel').addEventListener('pointermove', (e) => {
    const was = mouseAt; mouseAt = [e.clientX, e.clientY]; if (e.pointerType !== 'mouse' || !was || (was[0] === e.clientX && was[1] === e.clientY)) return;
    const b = e.target.closest('.menu button'); if (b && document.activeElement !== b) b.focus({ preventScroll: true });
  });
  $('panel').addEventListener('focusin', () => prompts());
  const seen = (el) => el.getClientRects().length > 0; // on screen. offsetParent would miss fixed ones, such as the profile button
  // Nobody should have to scroll on a wide screen: a page that is too tall is shrunk until it fits.
  function fit() {
    const el = app.screen && $(app.screen);
    if (app.screen === 'result') { el.style.zoom = ''; for (let i = 0, z = 1; i < 9 && el.scrollHeight > el.clientHeight + 1; i++) el.style.zoom = z = Math.max(0.6, z * el.clientHeight / el.scrollHeight - 0.01); return; }
    if (app.screen === 'pick') { const d = $('pickDemo'), p = $('panel'); d.style.height = ''; for (let i = 0; i < 3 && p.scrollHeight > p.clientHeight; i++) d.style.height = `${Math.max(70, d.offsetHeight - (p.scrollHeight - p.clientHeight) - 1)}px`; return; }
    if (!el || el.classList.contains('menu') || app.screen === 'ladder' || app.screen === 'scene') return;
    el.style.zoom = '';
    if (innerWidth < innerHeight) return;
    for (let i = 0, z = 1; i < 4; i++) { // narrower text wraps differently, so look again after each step
      const over = el.getBoundingClientRect().height / uiScale() / ($('panel').clientHeight - 28);
      if (over <= 1 || z <= 0.6) return;
      z = Math.max(0.6, z / over - 0.004); el.style.zoom = z;
    }
  }
  addEventListener('resize', fit);
  // Text boxes are only looked at until they are pressed: a Steam Deck brings up its keyboard for any box that can be typed in
  // as soon as it is highlighted. Clicking, the select button, Enter or simply typing opens one; leaving it closes it.
  const isText = (el) => el?.tagName === 'INPUT' && el.type !== 'range', editing = () => isText(document.activeElement) && !document.activeElement.readOnly;
  function edit(el) { el.blur(); el.readOnly = false; el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); prompts(); }
  function doneEditing() { const el = document.activeElement; el.blur(); el.focus({ preventScroll: true }); prompts(); }
  for (const el of $('panel').querySelectorAll('input')) if (isText(el)) {
    el.readOnly = true;
    el.addEventListener('click', () => { if (el.readOnly) edit(el); });
    el.addEventListener('blur', () => { el.readOnly = true; });
    el.addEventListener('keydown', (e) => {
      if (el.readOnly) { if (e.key === 'Enter') { e.preventDefault(); edit(el); } else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) edit(el); }
      else if (e.key === 'Escape' || (e.key === 'Enter' && !el.form)) { e.preventDefault(); e.stopPropagation(); doneEditing(); }
    });
  }
  // On a controller the top face button opens the profile, and the button shows which one that is.
  function topButton() { $('meTop').replaceChildren(...(device === 'pad' ? [pixelButton(padName(3, input.family))] : device === 'keys' ? [Object.assign(document.createElement('kbd'), { textContent: KEYS[3] })] : [])); quitButton(); }
  // In the tutorial, holding the right face button for three seconds quits. The button fills up meanwhile.
  const HOLD = 3000;
  let heldFrom = 0;
  function quitButton() { const b = $('coachQuit'); if (device === 'pad') b.replaceChildren('Hold ', pixelButton(padName(1, input.family)), ' to quit'); else { b.textContent = 'Quit'; if (device === 'keys') b.prepend(Object.assign(document.createElement('kbd'), { textContent: 'Esc' })); } b.style.setProperty('--held', 0); heldFrom = 0; }
  function holdToQuit(down) {
    if (!down) heldFrom = 0; else heldFrom ||= performance.now();
    const f = down ? Math.min(1, (performance.now() - heldFrom) / HOLD) : 0; $('coachQuit').style.setProperty('--held', f);
    if (f >= 1) { heldFrom = 0; endTutorial(false); }
  }

  function toTitle() { hangUp(); input.sit(null); app.both = null; walkedTo = ''; hero = mine; app.mode = 'menu'; app.match = null; audio.setSong('menu', 0); show('title'); }
  stage.restart();
  function back() {
    if (curtain.busy) return;
    const far = ['pick', 'join', 'powers', 'profile', 'options', 'ladder', 'perkPick', 'runEnd', 'lobby', 'room'].includes(app.screen) && !(app.screen === 'pick' && picker.locked) && !(app.screen === 'perkPick' && $('perkCards').className === 'colors'); // back across scenes
    if (far) swapTo(() => BACK[app.screen]?.()); else BACK[app.screen]?.();
  }

  // ---- choosing a character, before every game ---------------------------
  // foe: the same line-up, for the rival. done(id) runs once someone is chosen.
  let choosing = null;
  function choose(opts) {
    choosing = opts; app.mode = 'menu'; app.match = null; audio.setSong('menu', 0);
    picker.open(opts.list, opts.id, opts.foe || opts.bare ? [] : wear); picker.facing = opts.foe || opts.bare ? -1 : 1;
    $('pickTitle').textContent = opts.title || (opts.foe ? 'Choose your rival' : 'Choose your character'); $('confirm').textContent = opts.foe ? 'Fight' : 'Choose';
    $('pickRow').replaceChildren(...opts.list.map((id, i) => { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.ariaLabel = who(id).name; b.style.cssText = `--c:${who(id).theme.frame[0]};--e:${who(id).theme.frame[1]}`; b.append(copy(sprite(id, 'normal'), HEAD)); b.onclick = () => { if (picker.to(i, i > picker.at ? 1 : -1)) turned(); $('confirm').focus({ preventScroll: true }); }; return b; }));
    show('pick'); paintPick(); $('confirm').focus({ preventScroll: true });
  }
  function paintPick() {
    const c = who(picker.id), a = abilityOf(c.id), s = $('pick').style; s.setProperty('--c', c.theme.frame[0]); s.setProperty('--e', c.theme.frame[1]);
    $('pickAbility').textContent = a ? a.name : 'None'; $('pickAbout').textContent = a ? (choosing.foe ? a.against : a.about) : 'Mossgrin has no special.'; $('pickDemo').hidden = !a;
    [...$('pickRow').children].forEach((b, i) => b.setAttribute('aria-pressed', i === picker.at)); if (app.screen === 'pick') fit(); // some descriptions are longer
  }
  function turned() { audio.play('swap', {}); audio.speak(picker.id); paintPick(); if (!view.calm) $('pickCard').animate?.([{ transform: `translateX(${picker.dir * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'steps(6)' }); }
  const spin = (d) => { if (!picker.locked) { picker.turn(d); turned(); } };
  $('pickPrev').onclick = () => spin(-1); $('pickNext').onclick = () => spin(1);
  $('confirm').onclick = () => {
    if (picker.locked) return;
    const { done } = choosing, id = picker.id; audio.voice(id, { big: true }); audio.play('bank', { chain: 4 });
    setTimeout(() => { if (app.screen === 'pick') swapTo(() => done(id)); }, picker.lock());
  };
  let swipe = null; // a finger dragged across the line-up turns it
  $('pick').addEventListener('pointerdown', (e) => { swipe = e.target.closest('button') ? null : e.clientX; });
  $('pick').addEventListener('pointerup', (e) => { const d = swipe === null ? 0 : e.clientX - swipe; swipe = null; if (Math.abs(d) > 36) spin(d < 0 ? 1 : -1); });
  // Your own character. Whoever you pick is also the one in your profile.
  function chooseHero(back, done, online = false) { choose({ online, list: (bossOpen(progress) ? [...PLAYABLE, BOSS] : PLAYABLE).map((c) => c.id), id: mine, back, done: (id) => { mine = hero = id; save('hero', id); done(); } }); }
  function chooseRival() {
    kind = 'cpu'; hero = mine;
    choose({ foe: true, title: `Choose your rival: ${title(level)}`, list: PLAYABLE.map((c) => c.id), id: rival, back: versusCpu, done: (id) => { rival = id; save('rival', id); startBattle({ rival, skill: { easy: 0, medium: 0.5, hard: 1 }[level], level: { easy: 0, medium: 1, hard: 2 }[level], boost: 0, difficulty: level }, `${title(level)} CPU`); } });
  }
  const versusCpu = () => chooseHero(() => popTo('versus', 'Vs. CPU', title(level)), chooseRival);
  function tellAbility(el, id, facing = false) { const a = abilityOf(id), b = document.createElement('b'); el.hidden = !a; if (a) { b.textContent = a.name; el.replaceChildren(b, ` ${facing ? a.against : a.about}`); } }
  const nameplate = (el, c) => el.replaceChildren(c.name + ' ', Object.assign(document.createElement('span'), { textContent: c.animal }));

  // ---- rank ---------------------------------------------------------------
  const badges = [0, 1, 2, 3, 4, 5].map(pixelRank);
  const badge = (el, r) => el.replaceChildren(copy(badges[r.metal]), String(r.n));
  // f: how far along, from 0 to 1, when the points are still being counted.
  function paintRank(el, from, to = from, f = 1) {
    const now = from + (to - from) * f, r = rankOf(now), [b, em, u, small] = ['b', 'em', 'u', 'small'].map((q) => el.querySelector(q)), text = to === from ? '' : `${to > from ? '+' : ''}${to - from}`;
    if (b.textContent !== r.name) { b.textContent = r.name; badge(el.querySelector('.badge'), r); }
    u.style.width = `${Math.min(100, r.into)}%`; em.textContent = text; em.className = to < from ? 'down' : '';
    if (f >= 1) small.textContent = rankHint(to, bossBeaten(progress));
    return r.index;
  }

  // ---- profile and collectibles ------------------------------------------
  // The figure in the middle is the real sprite, dressed, so every change shows at once.
  // A name the player typed wins, then their Steam name, then plain "Player".
  const myName = () => { const n = load('name', ''); return (n && n !== 'Player' ? n : globalThis.desktop?.steamName || 'Player').trim().slice(0, 16); };
  let page = 'me', cheer = 0, slot = SLOTS[0][0];
  const icons38 = Object.fromEntries(ITEMS.map((k) => [k.id, itemIcon(k.id)]));
  const shelf = () => [null, ...ITEMS.filter((k) => k.slot === slot)]; // null: nothing in this slot
  const wornAt = () => Math.max(0, shelf().findIndex((k) => k && wear.includes(k.id)));
  let at = 0; // where the picker is; a locked item can be looked at but not worn
  const others = () => wear.filter((id) => ITEMS.find((k) => k.id === id).slot !== slot);
  function browse(d) {
    const list = shelf();
    if (list.length < 2) return;
    at = (at + d + list.length) % list.length;
    const item = list[at];
    if (!item || owned(item.id)) { wear = cleanWear([...others(), ...(item ? [item.id] : [])]); save('wear', wear); cheer = item ? performance.now() : 0; }
    paintProfile();
  }
  // What the figure shows: your outfit, or the locked item you are looking at.
  const trying = () => { const item = app.screen === 'profile' && page === 'items' && shelf()[at]; return item && !owned(item.id) ? cleanWear([...others(), item.id]) : wear; };
  const LOCK = ['..kkkkk..', '.kwwwwwk.', '.kw...wk.', '.kw...wk.', 'kkkkkkkkk', 'kyyyyyyyk', 'kyyykyyyk', 'kyyykyyyk', 'kyyyyyyyk', 'kkkkkkkkk'];

  // ---- profile pictures ----
  function portrait(el, id, locked = false) { const g = el.getContext('2d'); g.clearRect(0, 0, 40, 40); g.drawImage(pictureArt(id), 0, 0); if (locked) { g.fillStyle = '#1e1728b0'; g.fillRect(0, 0, 40, 40); lock(g, 29, 28); } }
  const lock = (g, a, b) => LOCK.forEach((r, y) => [...r].forEach((k, x) => { if (k !== '.') { g.fillStyle = { k: '#1e1728', w: '#c9cfdd', y: '#ffc93d' }[k]; g.fillRect(a + x, b + y, 1, 1); } }));
  let looking = null; // the picture picked out in the profile, which may still be locked
  function fillPics(box, list, done) {
    box.replaceChildren(...list.map((p) => {
      const b = document.createElement('button'), c = document.createElement('canvas'), have = havePic(p); c.width = c.height = 40; portrait(c, p.id, !have);
      b.type = 'button'; b.dataset.id = p.id; b.ariaLabel = have ? p.name : `${p.name}, locked`; b.append(c);
      b.onfocus = () => { looking = p; done(); }; b.onclick = () => { looking = p; if (have) { picture = p.id; if (app.screen === 'profile') save('picture', picture); } done(); }; return b;
    }));
  }
  const pressPics = (box) => { for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.id === picture); };

  // Saves progress, and shows anything it has just unlocked. True if there was something.
  const reveal = new Reveal($, audio, view.calm, () => { const el = heldFocus; heldFocus = null; input.clear(); if (el?.isConnected && seen(el)) el.focus({ preventScroll: true }); prompts(); });
  let heldFocus = null;
  function earned() {
    const fresh = claim(progress), pages = [], kindOf = (k) => (k.face ? 'Profile picture' : SLOTS.find(([s]) => s === k.slot)[1]), artOf = (k) => (k.face ? pictureArt(k.id) : icons38[k.id]); save('progress', progress);
    if (bossOpen(progress) && !load('metBoss', false)) { save('metBoss', true); pages.push({ heading: 'New character!', name: BOSS.name, how: 'Choose him before your next battle.', arts: [copy(sprite(BOSS.id, 'happy'), HEAD)] }); }
    const [have, all] = collected(progress);
    if (fresh.length > 4) pages.push({ heading: 'New collectibles!', name: `${fresh.length} at once`, how: 'Find them all in your profile.', count: `${have} of ${all} collected`, arts: fresh.slice(0, 10).map(artOf) });
    else fresh.forEach((k, i) => pages.push({ heading: 'New collectible!', name: k.name, kind: kindOf(k), how: describe(k.unlock), count: `${have - fresh.length + i + 1} of ${all} collected`, arts: [artOf(k)] }));
    reveal.add(pages); return pages.length > 0;
  }
  // Opens once the player is on a page, never over the falling blocks or a battle.
  function unveil() { if (reveal.open || !reveal.queue.length || curtain.busy || splash || !app.screen || app.screen === 'pause') return; heldFocus = document.activeElement; heldFocus?.blur(); reveal.next(); prompts(); }
  function paintProfile() {
    const c = who(mine);
    for (const b of all('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === page);
    nameplate($('myAnimal'), c); $('myAnimal').hidden = $('model').hidden = page === 'me'; $('myPic').hidden = $('picHow').hidden = $('nameRow').hidden = page !== 'me';
    const look = looking || PICTURES.find((p) => p.id === picture), shut = !havePic(look); portrait($('myPic'), look.id, shut); pressPics($('myPics'));
    if (shut) { const [n, all] = toward(look.unlock, progress); $('picHow').textContent = `${look.name}. To unlock: ${describe(look.unlock)}${all > 1 ? ` (${points(Math.min(n, all))} of ${points(all)})` : ''}`; } else $('picHow').textContent = look.unlock ? `${look.name}. Unlocked: ${describe(look.unlock)}` : look.name;
    $('picHow').classList.toggle('locked', shut); $('wearing').hidden = page === 'me';
    $('wearing').textContent = mine === BOSS.id ? 'Solid rock. Nothing fits him.' : wear.length ? `Wearing: ${wear.map((id) => ITEMS.find((k) => k.id === id).name).join(', ')}` : 'Nothing on yet.';
    $('wearing').append(document.createElement('br'), `Collected ${collected(progress).join(' of ')}`); $('profile').classList.toggle('items', page !== 'me');
    $('tabMe').hidden = page !== 'me'; $('tabItems').hidden = page === 'me';
    paintRank($('myRank'), progress.rank);
    const tops = [['Story', 'runs'], ['Adventure', 'adventure']].flatMap(([name, key]) => { const list = ['easy', 'medium', 'hard'].filter((d) => best[key][d]).map((d) => `${title(d)} ${points(best[key][d])}`); return list.length ? [`Best ${name}: ${list.join(', ')}`] : []; });
    for (const [w, { name }] of Object.entries(WAYS)) { const list = ['easy', 'medium', 'hard'].filter((d) => best.blitz[`${w}|${d}`]).map((d) => `${title(d)} ${points(best.blitz[`${w}|${d}`])}`); if (list.length) tops.push(`Best Blitz, ${name}: ${list.join(', ')}`); }
    $('myBest').replaceChildren(...(tops.length ? tops : ['No best scores yet.']).flatMap((s, i) => (i ? [document.createElement('br'), s] : [s])));
    for (const b of $('slots').children) b.setAttribute('aria-pressed', b.dataset.slot === slot);
    const list = shelf(), item = list[at], locked = !!item && !owned(item.id), g = $('itemArt').getContext('2d'), empty = list.length < 2;
    g.clearRect(0, 0, 38, 38); if (item) { g.globalAlpha = locked ? 0.55 : 1; g.drawImage(icons38[item.id], 0, 0); g.globalAlpha = 1; }
    if (locked) lock(g, 28, 27);
    const [have, need] = item ? toward(item.unlock, progress) : [0, 0];
    $('itemHow').textContent = !item ? '' : locked ? `To unlock: ${describe(item.unlock)}${need > 1 ? ` (${points(Math.min(have, need))} of ${points(need)})` : ''}` : `Unlocked: ${describe(item.unlock)}`;
    $('itemHow').classList.toggle('locked', locked);
    $('itemName').textContent = item ? item.name : empty ? 'Coming soon' : 'None'; $('itemCount').textContent = empty ? '' : `${locked ? 'Locked, ' : ''}${at + 1} of ${list.length}`;
    $('prevItem').disabled = $('nextItem').disabled = empty; fit();
  }
  $('slots').replaceChildren(...SLOTS.map(([id, name]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.slot = id; b.textContent = name; b.onclick = () => { slot = id; at = wornAt(); paintProfile(); }; return b; }));
  $('prevItem').onclick = () => browse(-1); $('nextItem').onclick = $('thisItem').onclick = () => browse(1);
  for (const b of all('[data-tab]')) b.onclick = () => { page = b.dataset.tab; at = wornAt(); paintProfile(); };
  function drawModel(now, id = 'model', animal = mine, clothes = trying()) {
    const g = (id.getContext ? id : $(id)).getContext('2d'), c = who(animal).theme, happy = now - cheer < 900, hop = happy && !view.calm ? Math.round(Math.abs(Math.sin((now - cheer) / 900 * Math.PI * 3)) * 5) : 0, bob = view.calm || happy ? 0 : Math.floor(now / 480) % 2;
    g.clearRect(0, 0, 48, 78); g.fillStyle = c.frame[1]; g.fillRect(4, 72, 40, 6); g.fillStyle = c.frame[0]; g.fillRect(4, 71, 40, 4); g.fillStyle = '#00000030'; g.fillRect(12, 71, 24, 2);
    g.drawImage(walker(animal, 0, happy ? 'happy' : now % 3400 < 130 ? 'blink' : 'normal', clothes), 4, 3 - hop - bob);
  }
  $('toProfile').onclick = () => { profileFrom = app.screen === 'modes' ? 'modes' : 'title'; page = 'me'; $('myName').value = myName(); looking = null; fillPics($('myPics'), PICTURES.filter((p) => !p.secret || havePic(p)), paintProfile); paintProfile(); show('profile'); };
  $('myName').onchange = () => { const n = $('myName').value.trim(); save('name', n); $('myName').value = myName(); };

  function copy(src, skip = 0) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height - skip; c.getContext('2d').drawImage(src, 0, -skip); return c; } // skip: rows left off the top

  const bestFor = (d) => (setup === 'blitz' ? best.blitz[`${way}|${d}`] : best[setup === 'run' ? 'adventure' : 'runs'][d]);
  let way = '3'; // the kind of Blitz, see src/shared/blitz.js
  function blitz(difficulty) { kind = 'blitz'; hero = mine; startBattle(blitzBattle(hero, way, difficulty, Math.random()), `Blitz: ${WAYS[way].name}`); }
  // ---- the pop-outs of the mode menu -------------------------------------
  // Each game type opens beside its own line instead of on a page of its own, and so does whatever comes after that.
  // An entry leads to another pop-out (more) or starts something (go), which leaves the menu.
  const levels = (go, tip) => ['easy', 'medium', 'hard'].map((d) => ({ name: title(d), tip: tip ? tip(d) : bestFor(d) ? `Your best: ${points(bestFor(d))}` : 'No score yet.', go: () => go(d) }));
  const journeys = (what, name) => () => {
    setup = what; const kept = savedGame();
    const fresh = () => levels((d) => chooseHero(() => (kept ? popTo(name, 'New game', title(d)) : popTo(name, title(d))), () => {
      if (what === 'run') { run = newRun(hero, d, seed()); save('adventure', run); return path(); }
      campaign = { hero, level: d, stage: 0, tries: 0, score: 0 }; save('campaign', campaign); act(OPENINGS[hero], ladder);
    }));
    if (!kept) return fresh();
    return [{ name: 'Continue', tip: `${who(kept.hero).name} on ${title(kept.level)}, ${what === 'run' ? `round ${kept.round + 1} of ${ROUNDS}` : `battle ${kept.stage + 1} of ${STAGES}`}.`, go: () => { if (what === 'run') { run = savedGame(); path(); } else { campaign = savedGame(); ladder(); } } },
      { name: 'New game', tip: 'This replaces the game you have saved.', more: fresh }];
  };
  const WAY_TIPS = { 3: 'It speeds up every minute. Overflowing costs you time.', 5: 'The longer round. It gets a lot faster by the end.', survival: 'No clock. Overflow three times and it is over.' };
  const POPS = {
    story: journeys('campaign', 'story'), adventure: journeys('run', 'adventure'),
    blitz: () => ['3', '5', 'survival'].map((w) => ({ name: WAYS[w].name, tip: WAY_TIPS[w], more: () => { setup = 'blitz'; way = w; return levels((d) => chooseHero(() => popTo('blitz', WAYS[w].name, title(d)), () => blitz(d))); } })),
    versus: () => [
      { name: 'Vs. CPU', tip: 'Choose your rival and fight.', more: () => levels((d) => { level = d; save('level', d); versusCpu(); }, (d) => (best.cpu[d] ? `Best win: ${points(best.cpu[d])}` : 'No win yet.')) },
      { name: 'Vs. Local Player', tip: 'Two players on this screen.', go: () => seats() },
      { name: 'Vs. Online Player', tip: 'Open a lobby, join a friend, or find a match.', go: () => lobby() },
    ],
  };
  // popped: the open ones, outermost first, with the line each belongs to.
  function popOut(line, items) {
    const box = document.createElement('div'), depth = line.closest('.fly') ? popped.findIndex((p) => p.box === line.closest('.fly')) + 1 : 0;
    popIn(depth, false); line.classList.add('open'); line.setAttribute('aria-expanded', 'true');
    box.className = 'fly'; box.role = 'group'; box.ariaLabel = line.firstChild.textContent;
    box.append(...items.map((it) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'big'; b.append(it.name); b.dataset.tip = it.tip || ''; if (it.more) { b.dataset.more = ''; b.ariaExpanded = 'false'; } else b.dataset.far = ''; b.onclick = () => (it.more ? popOut(b, it.more()) : it.go()); return b; }));
    $('modes').append(box); popped.push({ line, box });
    const outer = line.closest('.fly'); box.style.left = `${outer ? outer.offsetLeft + outer.offsetWidth + 6 : 270}px`;
    const at = (outer ? outer.offsetTop : 0) + line.offsetTop - 8; box.style.top = `${Math.max(-40, Math.min(at, $('modes').offsetHeight - box.offsetHeight + 14))}px`;
    box.firstChild.focus({ preventScroll: true });
  }
  // Closes back to a depth, by default the innermost one, and returns to the line it came from.
  function popIn(depth = popped.length - 1, focus = true) {
    let last = null; while (popped.length > Math.max(0, depth)) { last = popped.pop(); last.box.remove(); last.line.classList.remove('open'); last.line.setAttribute('aria-expanded', 'false'); }
    if (last && focus) last.line.focus({ preventScroll: true }); if (last) prompts();
  }
  // The mode menu with these already open, for coming back to where you were.
  function popTo(id, ...names) {
    app.mode = 'menu'; app.match = null; show('modes'); popOut($(id), POPS[id]());
    names.forEach((n, i) => { const b = [...popped.at(-1).box.children].find((k) => k.textContent === n); if (!b) return; if (i < names.length - 1) b.onclick(); else b.focus({ preventScroll: true }); });
  }
  for (const id of Object.keys(POPS)) { $(id).dataset.more = ''; $(id).ariaExpanded = 'false'; $(id).onclick = () => popOut($(id), POPS[id]()); }

  // ---- Story and Adventure: walking  // ---- the story's scenes -------------------------------------------------
  const { OPENINGS, HALFWAY, FACEOFF, LAST_WORDS } = ART[ACTIVE], scene = new Cutscene($, stage, audio);
  function act(what, then) { app.mode = 'menu'; app.match = null; audio.setSong('menu', 0); show('scene'); scene.play(what, { hero, wear }, () => swapTo(then)); $('sceneNext').focus({ preventScroll: true }); }
  $('sceneNext').onclick = () => scene.press(); $('sceneSkip').onclick = () => scene.stop();
  // What a beaten or victorious rival has to say for themselves.
  const parting = (id, won) => `${who(id).name}: “${LAST_WORDS[id][won ? 0 : 1]}”`;

  // ---- Story and Adventure: walking to the next battle -------------------
  const savedGame = () => (setup === 'run' ? cleanRun(load('adventure', null)) : load('campaign', null));
  // A name as a logo, in the page rather than on the canvas.
  function plate(el, id) { const art = logo(id), c = document.createElement('canvas'); c.width = art.width; c.height = art.height; c.getContext('2d').drawImage(art, 0, 0); c.style.setProperty('--w', art.width); c.style.setProperty('--h', art.height); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${who(id).name}, ${who(id).animal.toLowerCase()}`); el.replaceChildren(c); }
  function meet({ heading, rival, key, score, table, level, goals: targets }) {
    app.mode = 'menu'; app.match = null; audio.setSong('menu', 0);
    $('ladderText').textContent = heading;
    plate($('rivalName'), rival); $('rivalTip').hidden = !(rival === BOSS.id && level === 'hard'); tellAbility($('rivalAbility'), rival, true);
    // Coming back to the same rival, after a loss or a break, there is nothing left to walk.
    journey = { hero, rival, wear, boss: rival === BOSS.id, at: performance.now() - (walkedTo === key ? 6000 : 0), steps: 0, met: walkedTo === key };
    $('runScore').textContent = `Score ${points(score)}`; $('runBest').textContent = best[table][level] > score ? `Best on ${title(level)} ${points(best[table][level])}` : '';
    $('runStars').replaceChildren(...(kind === 'run' && run.stars ? [pixelStar(), String(run.stars)] : [])); $('runGoals').replaceChildren(...targets.map((g, i) => { const s = document.createElement('span'); s.append(stars(i + 2), points(g)); return s; }));
    $('ladder').classList.toggle('boss', rival === BOSS.id); $('runPerks').replaceChildren(...(kind === 'run' ? perkChips() : []));
    walkedTo = key; $('meet').classList.toggle('met', journey.met);
    show('ladder'); $('fight').focus({ preventScroll: true });
  }
  function ladder() {
    kind = 'campaign'; hero = campaign.hero;
    const s = campaign.stage, tale = s === 4 ? HALFWAY : s === STAGES - 1 ? FACEOFF : null;
    if (tale && campaign.told !== s) { campaign.told = s; save('campaign', campaign); return act(tale[hero], ladder); } // once each
    meet({ heading: s === STAGES - 1 ? 'Final battle' : `Battle ${s + 1} of ${STAGES}`, rival: rivals(hero)[s], key: `${hero}${s}`, score: campaign.score || 0, table: 'runs', level: campaign.level, goals: starGoals(campaign.level, s) });
  }
  function path() {
    kind = 'run'; hero = run.hero;
    if (run.offer) return pickPerk();
    meet({ heading: roundName(), rival: run.rivals[run.round], key: `run${run.seed}${run.round}`, score: run.score, table: 'adventure', level: run.level, goals: goals(run) });
  }
  const roundName = () => (run.round === ROUNDS - 1 ? 'Final round' : `Round ${run.round + 1} of ${ROUNDS}`);
  const stars = (n) => { const s = document.createElement('span'); s.className = 'stars'; s.role = 'img'; s.ariaLabel = `${n} stars`; s.append(...Array.from({ length: n }, () => pixelStar())); return s; };
  // Every perk owned, with its tier.
  const perkArt = Object.fromEntries(LINES.map((l) => [l.id, pixelPerk(l.id)]));
  const perkChips = () => LINES.filter((l) => run.perks[l.id]).map((l) => {
    const s = document.createElement('span'), t = run.perks[l.id], n = document.createElement('i'); n.textContent = t; n.ariaHidden = 'true';
    s.title = s.ariaLabel = `${perkName(l.id, t)}: ${perkText(l.id, t)}`; s.role = 'img'; s.append(copy(perkArt[l.id]), n); if (l.id === 'death' && run.cheated) { s.className = 'spent'; s.title = s.ariaLabel = 'Cheat Death: used'; } if (l.id === 'bond') { n.style.background = PALETTE[run.bond].base; s.title += ` (${COLORS[run.bond]})`; } return s;
  });
  function pickPerk() {
    app.mode = 'menu'; app.match = null; audio.setSong('menu', 0);
    $('perkNote').textContent = `Round ${run.round} won, ${ROUNDS - run.round} to go. A perk lasts for the whole run.`;
    $('perkCards').className = '';
    $('perkCards').replaceChildren(...run.offer.map((id) => {
      const t = (run.perks[id] || 0) + 1, name = document.createElement('b'), tag = document.createElement('em'), about = document.createElement('p');
      name.textContent = perkName(id, t); tag.textContent = t > 1 ? 'Upgrade' : 'New'; tag.className = t > 1 ? 'up' : ''; about.textContent = perkText(id, t);
      return card([copy(perkArt[id]), name, tag, about], () => (id === 'bond' && t === 1 ? pickColor() : took(id)));
    }));
    show('perkPick');
  }
  const card = (parts, pick) => { const b = document.createElement('button'); b.type = 'button'; b.append(...parts); b.onclick = () => { if (performance.now() - shownAt >= 350) pick(); }; return b; };
  function took(id, color) { if (!takePerk(run, id, color)) return; save('adventure', run); audio.play('bank', { chain: 3 }); path(); }
  function pickColor() {
    $('perkNote').textContent = 'Which color do you want to bond with?'; $('perkCards').className = 'colors';
    $('perkCards').replaceChildren(...COLORS.map((c, i) => { const b = document.createElement('b'); b.textContent = title(c); return card([drawBlock(i, 'normal'), b], () => took('bond', i)); }));
    show('perkPick');
  }
  function runOver(won) {
    app.mode = 'over'; app.match = null; cheer = 0;
    $('runVerdict').textContent = won ? `All ${ROUNDS} rounds won!` : 'The run is over'; $('runFinal').textContent = `Score ${points(run.score)}${runBest ? ', a new best' : ''}`;
    $('runText').textContent = won ? `${who(hero).name} beat everyone on ${title(run.level)}${run.cheated ? ', cheating death once,' : ' without losing once'} and earned ${run.stars} of ${ROUNDS * 3} stars.` : `${who(hero).name} won ${run.round} of ${ROUNDS} rounds on ${title(run.level)}. ${who(run.rivals[run.round]).name} had the last word.`;
    $('runHero').dataset.won = won ? 'yes' : '';
    $('runOwned').replaceChildren(...perkChips());
    audio.setSong('menu', 0); show('runEnd');
  }
  $('runAgain').onclick = () => { toTitle(); popTo('adventure', title(run.level)); }; $('runDone').onclick = toTitle;

  function walk(now) {
    const was = journey.steps, r = art.journey(journey, (now - journey.at) / 1000);
    if (r.steps !== was && !r.met && !view.calm) audio.play('step', { i: r.steps });
    journey.steps = r.steps;
    if (r.met && !journey.met) { journey.met = true; $('meet').classList.add('met'); audio.play('meet'); }
  }
  $('fight').onclick = () => {
    if (kind === 'run') return startBattle(roundBattle(run), roundName());
    const b = battle(campaign.hero, campaign.level, campaign.stage);
    startBattle(b, b.boss ? 'Final battle' : `Battle ${campaign.stage + 1} of ${STAGES}`);
  };
  $('leaveLadder').onclick = toTitle;

  // ---- playing against the CPU -------------------------------------------
  function startBattle(b, heading) {
    current = { ...b, heading };
    const names = kind === 'local' ? ['Player 1', 'Player 2'] : [who(hero).name, who(b.rival).name];
    view.setStage([hero, b.rival], b.rival, [wear, []]);
    splash = { wear, left: hero, right: b.rival, names: kind === 'local' ? names : null, heading, tricks: b.blitz ? [] : [hero, b.rival].map((id) => abilityOf(id)?.name), at: performance.now(), said: false };
    app.mode = 'splash'; audio.setSong(null); show(null);
  }
  function beginBattle() {
    splash = null;
    if (kind === 'local') {
      input.sit(seatKinds()); app.both = [0, 1].map((i) => ({ POWER: input.seatKey(i, 'POWER'), SPECIAL: input.seatKey(i, 'SPECIAL') }));
      return begin('local', new Match(seed(), { level: current.level, abilities: abilitiesOf(duel) }), [null, null], ['Player 1', 'Player 2'], 0);
    }
    begin('play', new Match(seed(), { ...current, abilities: current.blitz ? null : abilitiesOf([hero, current.rival]) }), [null, new Bot(current.skill, seed())], [who(hero).name, who(current.rival).name], 0);
  }
  function begin(mode, match, bots, names, side) {
    Object.assign(app, { mode, match, bots, names, side });
    app.chars = side ? [view.stage.chars[1], view.stage.chars[0]] : view.stage.chars; // by board
    input.clear(); view.reset(); powerKey(); if (mode !== 'tutorial') view.score.reset(mode === 'local' ? null : targets(), kind === 'blitz' && mode === 'play' ? bestFor(current.difficulty) || 0 : null); audio.setSong(null); tune = pickTune(); overAt = 0; serverResult = null;
  }
  // A different tune from last time.
  const pickTune = () => { const others = BATTLE_SONGS.filter((s) => s !== tune); return others[Math.floor(Math.random() * others.length)]; };
  // The points for two and three stars in the battle at hand.
  const targets = () => (app.mode === 'play' && kind === 'blitz' ? blitzGoals(current.way, current.difficulty) : app.mode === 'play' && kind === 'run' ? goals(run) : app.mode === 'play' && kind === 'campaign' ? starGoals(campaign.level, campaign.stage) : starGoals(app.mode === 'play' ? current.difficulty : 'medium', 3));
  let quitting = false;
  let paused = 'play'; // which kind of match is waiting
  function togglePause() {
    if (app.mode === 'play' || app.mode === 'local') { paused = app.mode; app.mode = 'pause'; $('quit').textContent = kind === 'run' ? (run.perks.death && !run.cheated ? 'Give up (uses Cheat Death)' : 'Give up (ends the run)') : 'Quit match'; quitting = false; show('pause'); }
    else if (app.mode === 'pause') { app.mode = paused; input.clear(); show(null); }
  }

  // ---- two players on one screen -----------------------------------------
  // seat: what each player holds: 'left' or 'right' (halves of the keyboard) or a controller's number. duel: the match-up.
  let seat = [null, null], duel = null;
  const seatKinds = () => { const keys = seat.filter((s) => typeof s === 'string').length; return seat.map((s) => (typeof s === 'string' && keys < 2 ? 'keys' : s)); }; // alone on the keyboard, you get all of it
  function seats() { seat = [null, null]; app.mode = 'menu'; app.match = null; input.sit(null); input.padsPressed(); show('join'); paintSeats(); }
  function paintSeats() {
    const kinds = seatKinds(), both = seat.every((s) => s !== null);
    $('joinHow').textContent = both ? 'Everyone is in.' : 'Press the bottom button on a controller to join. On a keyboard, press Space for the left side or Enter for the right side.';
    [...$('joinSeats').children].forEach((box, i) => {
      const k = kinds[i], g = box.querySelector('canvas').getContext('2d'), key = (a) => keyName(HALVES[k][a][0]); box.classList.toggle('in', k !== null); box.style.setProperty('--c', ['#3a8a4a', '#c2571a'][i]);
      g.clearRect(0, 0, 40, 40); g.globalAlpha = k === null ? 0.25 : 1; joinIcon(g, k); g.globalAlpha = 1;
      box.querySelector('p').textContent = k === null ? 'Waiting' : typeof k === 'number' ? `Controller ${k + 1}` : { keys: 'Keyboard', left: 'Keyboard, left', right: 'Keyboard, right' }[k];
      box.querySelector('small').replaceChildren(...(k !== 'left' && k !== 'right' ? [] : [[k === 'left' ? 'WASD' : 'Arrows', 'move'], ...['SWAP', 'ROTATE', 'RAISE', 'POWER', 'SPECIAL'].map((a) => [key(a), title(a.toLowerCase()).toLowerCase()])].flatMap(([cap, does]) => { const c = document.createElement('kbd'); c.textContent = cap; return [c, does]; })));
    });
    $('joined').disabled = !both; if (both) $('joined').focus({ preventScroll: true }); else document.activeElement?.blur(); fit(); prompts();
  }
  function joinIcon(g, k) { // a controller, or two rows of keys
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    if (typeof k === 'string') { r(2, 11, 36, 20, '#1e1728'); r(4, 13, 32, 14, '#e9e4f5'); r(4, 27, 32, 2, '#8d86a8'); for (let y = 0; y < 2; y++) for (let x = 0; x < 6; x++) r(6 + x * 5, 15 + y * 5, 3, 3, (k === 'left' && x > 2) || (k === 'right' && x < 3) ? '#c4bcd8' : '#5a4a8a'); r(12, 25, 16, 1, '#5a4a8a'); return; }
    r(6, 11, 28, 16, '#1e1728'); r(2, 15, 9, 16, '#1e1728'); r(29, 15, 9, 16, '#1e1728'); r(8, 13, 24, 11, '#5a5470'); r(4, 17, 6, 12, '#5a5470'); r(30, 17, 6, 12, '#5a5470'); r(10, 17, 6, 2, '#e9e4f5'); r(12, 15, 2, 6, '#e9e4f5'); r(26, 14, 2, 2, '#ffc93d'); r(23, 17, 2, 2, '#5cc0ff'); r(29, 17, 2, 2, '#ff7a62'); r(26, 20, 2, 2, '#7ddb55');
  }
  function sitDown(who) { const free = seat.indexOf(null); if (free < 0) return $('joined').click(); if (seat.includes(who)) return; seat[free] = who; audio.play('bank', { chain: 1 + free * 2 }); paintSeats(); }
  function standUp(who) { const i = seat.indexOf(who); if (i < 0) return false; seat[i] = null; if (i === 0 && seat[1] !== null) seat.reverse(); audio.play('move'); paintSeats(); return true; }
  $('joined').onclick = () => { if (seat.every((s) => s !== null)) swapTo(() => pickBoth()); };
  function pickBoth(second = false) {
    const list = (bossOpen(progress) ? [...PLAYABLE, BOSS] : PLAYABLE).map((c) => c.id), first = duel?.[0] || mine, other = duel?.[1] || (first === 'jinx' ? 'pip' : 'jinx');
    if (second) return choose({ list, id: other, title: 'Player 2, choose your character', bare: true, back: () => pickBoth(), done: (id) => { duel = [first, id]; startDuel(); } });
    choose({ list, id: first, title: 'Player 1, choose your character', back: () => { show('join'); paintSeats(); }, done: (id) => { duel = [id, other]; pickBoth(true); } });
  }
  function startDuel(again = false) { kind = 'local'; if (!again) duel.wins = [0, 0]; hero = duel[0]; startBattle({ rival: duel[1], level: 1, boost: 0, difficulty: 'medium' }, 'Player 1 against Player 2'); }
  function duelResult() {
    const m = app.match, w = m.winner, [a, b] = m.boards.map((k) => k.stats); if (w !== 'draw') duel.wins[w]++;
    app.mode = 'over'; runBest = false; input.sit(null); app.both = null;
    $('verdict').textContent = w === 'draw' ? 'Draw' : `Player ${w + 1} wins!`; $('detail').textContent = `Player 1 has won ${duel.wins[0]}, Player 2 has won ${duel.wins[1]}.`;
    $('stats').innerHTML = [['', 'Player 1', 'Player 2'], ['Score', points(a.score), points(b.score)], ['Biggest combo', a.bestCombo, b.bestCombo], ['Longest chain', a.bestChain, b.bestChain]].map(([k, x, y]) => `<div class="duo"><dt>${k}</dt><dd>${x}</dd><dd>${y}</dd></div>`).join('');
    $('again').textContent = 'Rematch'; $('toMenu').textContent = 'Change characters'; $('again').onclick = () => startDuel(true); $('toMenu').onclick = () => pickBoth(); $('backMenu').hidden = false;
    $('starShow').hidden = $('rankRow').hidden = true; $('result').classList.remove('lost'); award = { won: true, who: w === 'draw' ? 0 : w, got: 0, rank: null, down: 0, step: 0, done: true };
    show('result');
  }

  // ---- playing against people --------------------------------------------
  // "192.168.1.20", "host:9000" and full ws:// addresses all work.
  const address = (s) => { s = s.trim(); if (!s) return null; if (/^wss?:\/\//.test(s)) return s; return `ws://${/:\d+$/.test(s) ? s : s + ':8080'}`; };
  const query = new URLSearchParams(location.search).get('server');
  const net = { url: query === 'self' ? location.origin.replace(/^http/, 'ws') : address(query || SERVER_URL || load('server', '')), note: '' };
  const direct = !!globalThis.claude?.use || !!globalThis.desktop?.room; // players link up without a match server, see src/net/room.js
  let place = null; // the lobby the player is in, as the other side sees it too
  const myLook = () => ({ char: mine, wear, pic: picture, rank: progress.rank });
  const note = (t) => { $('netStatus').textContent = t; $('netStatus').hidden = !t; };

  function lobby() {
    kind = 'player'; hero = mine; app.mode = 'menu'; app.match = null; show('lobby');
    $('hostHere').hidden = !globalThis.desktop;
    if (online?.live) return connected();
    $('connected').hidden = true; $('address').hidden = direct; fit();
    if (direct) return connect(null);
    $('server').value = (net.url || '').replace(/^ws:\/\/(.*):8080$/, '$1');
    note('One computer runs the match server and everyone connects to it. Enter its address.');
    if (net.url) connect(net.url);
  }
  function connected() { $('address').hidden = true; $('connected').hidden = false; $('quick').hidden = online.rated === false; note(direct ? 'Your friend needs this page open on their device too.' : net.note); paintLobbies([]); online.browse(); $('open').focus({ preventScroll: true }); fit(); }

  const CANNOT = 'This page could not link you to other players. You both need to be signed in to Claude, and your friend needs an invitation to this page. A public link cannot connect players.';
  let attempt = 0;
  async function connect(url) {
    hangUp(); note('Connecting');
    let client, room = null;
    if (direct) {
      const mine = ++attempt, slow = setTimeout(() => { if (mine === attempt && !online?.live && app.screen === 'lobby') note(CANNOT); }, 15000);
      room = await findRoom();
      if (mine !== attempt || app.screen !== 'lobby') return clearTimeout(slow);
      if (!room) { clearTimeout(slow); return note(CANNOT); }
    }
    const make = (o) => (room ? new RoomClient(room, o) : new OnlineClient(url, o));
    try {
      client = online = make({ token: load('token', null), name: myName(), on: {
        welcome: (m) => { client.live = true; if (!room) { net.url = url; save('token', m.token); save('server', url); } if (app.screen === 'lobby') connected(); },
        lobbies: paintLobbies,
        room: (r) => {
          const was = place; place = r;
          if (!r) return app.screen === 'room' || choosing?.online ? lobby() : undefined;
          if (r.players[1 - r.side] && !was?.players[1 - was.side]) audio.play('bank', { chain: 3 }); else if (r.players[1 - r.side]?.ready && !was?.players[1 - was.side]?.ready) audio.play('bank', { chain: 1 });
          if (app.screen === 'lobby' || app.screen === 'waiting') showRoom(); else if (app.screen === 'room') paintRoom();
        },
        joining: () => note('Joining'),
        status: (t) => { $('waitText').textContent = t; },
        error: (t) => { if (app.screen === 'waiting') show('lobby'); note(t); },
        start: startOnline,
        end: (m) => { serverResult = m; if (!overAt) overAt = performance.now(); },
        closed: () => {
          const was = client.live; if (online === client) online = null;
          if (app.mode === 'online' && !serverResult) return finish('Connection lost', 'The match was not counted.');
          place = null; if (['waiting', 'lobby', 'room'].includes(app.screen) || choosing?.online) { if (app.screen !== 'lobby') show('lobby'); $('connected').hidden = true; $('address').hidden = direct; note(direct ? CANNOT : was ? 'The match server closed the connection.' : 'Could not reach a match server at that address.'); }
        },
      } });
    } catch { note('That address does not look right.'); }
  }
  function hangUp() { attempt++; online?.close(); online = place = null; }

  function paintLobbies(list) {
    if (!list.length) { const p = document.createElement('p'); p.textContent = 'None right now. Open one and others will see it here.'; return $('lobbies').replaceChildren(p); }
    $('lobbies').replaceChildren(...list.map((l) => {
      const b = document.createElement('button'), s = document.createElement('span');
      s.textContent = l.name; s.append(Object.assign(document.createElement('small'), { textContent: `${rankOf(l.rank).name}, ${who(l.char).name}` })); b.type = 'button';
      b.append(copy(pictureArt(cleanPicture(l.pic))), s, 'Join'); b.onclick = () => online?.join(l.code, myLook());
      return b;
    }));
  }
  $('address').onsubmit = (e) => { e.preventDefault(); const u = address($('server').value); if (u) connect(u); };
  $('hostHere').onclick = async () => {
    note('Starting a match server');
    const r = await globalThis.desktop.host();
    if (r.error) return note(r.error);
    net.note = `You are the host. On the same network, others enter ${r.addresses.join(' or ') || 'this computer’s address'}.`;
    connect(`ws://localhost:${r.port}`);
  };
  $('byCode').onsubmit = (e) => { e.preventDefault(); const c = $('code').value.trim(); if (c) online?.join(c, myLook()); };
  $('open').onclick = () => online?.openLobby(myLook()); $('openQuiet').onclick = () => online?.openLobby(myLook(), false);
  $('quick').onclick = () => { wait('Finding a match'); $('waitText').textContent = 'Looking for a player near your rating'; online?.queue(myLook()); };
  // The lobby itself: the two of you, the score so far, and Ready. The match starts when both are.
  function showRoom() { app.mode = 'menu'; app.match = null; hero = mine; audio.setSong('menu', 0); show('room'); paintRoom(); ($('roomReady').disabled ? $('roomPick') : $('roomReady')).focus({ preventScroll: true }); }
  function paintRoom() {
    const r = place, me = r.players[r.side], foe = r.players[1 - r.side], had = $('roomReady').disabled;
    $('roomTitle').textContent = r.side ? `${r.players[0].name}’s lobby` : 'Your lobby'; $('roomKind').textContent = r.open ? 'Public.' : 'Private.'; $('bigCode').textContent = r.code;
    $('roomScore').textContent = foe ? `${r.score[r.side]} : ${r.score[1 - r.side]}` : 'VS';
    [me, foe].forEach((p, i) => {
      const box = $('roomSeats').querySelectorAll('.seat')[i], [face] = box.querySelectorAll('canvas'); box.classList.toggle('empty', !p); box.classList.toggle('set', !!p?.ready);
      if (p) { portrait(face, p.pic); box.style.setProperty('--c', who(p.char).theme.frame[0]); } else face.getContext('2d').clearRect(0, 0, 40, 40);
      box.querySelector('b').textContent = p ? p.name : 'Waiting'; box.querySelector('small').textContent = p ? rankOf(p.rank).name : 'for a player'; box.querySelector('p').textContent = p ? who(p.char).name : ''; box.querySelector('em').textContent = p ? (p.ready ? 'Ready' : 'Choosing') : '';
    });
    $('roomNote').textContent = !foe ? (r.open ? 'Anyone can join from the list, or give a friend the code.' : 'Only people with the code can join.') : me.ready ? `Waiting for ${foe.name}.` : foe.ready ? `${foe.name} is ready when you are.` : 'The match starts when both of you are ready.';
    $('roomReady').textContent = me.ready ? 'Not ready' : 'Ready'; $('roomReady').disabled = !foe; $('roomPick').disabled = me.ready; $('roomInvite').hidden = !online?.invite;
    if (had && foe) $('roomReady').focus({ preventScroll: true }); else if (!$('room').contains(document.activeElement) || document.activeElement.disabled) $(foe ? 'roomReady' : 'roomPick').focus({ preventScroll: true }); fit(); prompts();
  }
  $('roomReady').onclick = () => online?.ready(!place.players[place.side].ready);
  $('roomInvite').onclick = () => online?.invite();
  $('roomPick').onclick = () => chooseHero(() => showRoom(), () => { online?.update(myLook()); showRoom(); }, true);
  function wait(t) { $('waitTitle').textContent = t; $('waitText').textContent = ''; show('waiting'); }
  function stopWaiting() { online?.leave(); lobby(); }
  $('cancelWait').onclick = stopWaiting;

  function startOnline(session, m) {
    const self = who(m.chars[m.side]), theirs = who(m.chars[1 - m.side]);
    view.setStage([self.id, theirs.id], theirs.id, [cleanWear(m.wear?.[m.side]), cleanWear(m.wear?.[1 - m.side])]); // you are always on the left
    const names = ['You', m.opponent];
    begin('online', session.match, [null, null], m.side ? names.reverse() : names, m.side);
    show(null);
  }

  // ---- after a match -----------------------------------------------------
  let runBest = false;
  function blitzResult() {
    const m = app.match, me = m.boards[0].stats, level = current.difficulty, old = bestFor(level) || 0, survival = current.way === 'survival';
    const stars = starsFor(targets(), me.score); runBest = record('blitz', `${current.way}|${level}`, me.score);
    blitzDone(progress, me); save('progress', progress); news = true;
    const lasted = survival ? `You lasted ${mmss(Math.floor(m.clock / 60))}. ` : '';
    finish(runBest ? 'New best!' : survival ? 'Out of lives' : 'Time’s up!', lasted + (!old ? 'That is the score to beat.' : runBest ? `You beat your old best by ${points(me.score - old)}.` : me.score === old ? 'You matched your best exactly.' : `${points(old - me.score)} short of your best.`), true, { stars });
  }
  function result() {
    if (app.mode === 'local') return duelResult();
    if (kind === 'blitz' && app.mode === 'play') return blitzResult();
    runBest = false;
    const w = serverResult ? serverResult.winner : app.match.winner, won = w === app.side, them = who(app.chars[1 - app.side]).name;
    if (w === 'void') return finish('Match cancelled', 'The two games fell out of step, so the match was not counted.');
    let detail = w === 'draw' ? 'Both stacks went over the top.' : won ? 'Their stack went over the top.' : 'Your stack went over the top.';
    if (serverResult) {
      if (serverResult.reason !== 'topout') detail = won ? 'Your opponent left.' : 'You were disconnected.';
      if (serverResult.rated) detail += ` Rating ${serverResult.rating} (${serverResult.change >= 0 ? '+' : ''}${serverResult.change}).`;
    }
    const got = won ? starsFor(targets(), app.match.boards[app.side].stats.score) : 0, was = progress.rank, offline = app.mode === 'play';
    let end = null, go = null;
    if (offline) battleDone(progress, { won, stars: got, rival: current.rival, level: kind === 'campaign' ? campaign.level : kind === 'run' ? run.level : current.difficulty, stats: app.match.boards[app.side].stats, seconds: app.match.clock / TICKS_PER_SECOND });
    if (kind === 'campaign' && app.mode === 'play') {
      if (won) { // only battles you win count, so losing on purpose gains nothing
        campaign.score = (campaign.score || 0) + app.match.boards[app.side].stats.score;
        runBest = record('runs', campaign.level, campaign.score);
        campaign.stage++;
        if (campaign.stage >= STAGES) { save('campaign', null); storyDone(progress, { hero, level: campaign.level, flawless: !campaign.tries }); go = ending; detail = `${them} crumbles. The story is yours.`; } else detail = `${them} is out. ${campaign.stage === STAGES - 1 ? 'Something heavy is moving behind the trees.' : `${who(rivals(hero)[campaign.stage]).name} is next.`}`;
      } else campaign.tries++;
      if (!go) save('campaign', campaign);
    }
    if (kind === 'run' && app.mode === 'play') {
      end = roundDone(run, won, app.match.boards[app.side].stats.score);
      if (won) { runBest = record('adventure', run.level, run.score); detail = end === 'perk' ? `${them} is out. ${ROUNDS - run.round} to go.` : `${them} is out, and that was the last one.`; }
      else detail = end === 'retry' ? 'You cheat death. This round starts over.' : `${them} ends your run.`;
      save('adventure', end === 'won' || end === 'over' ? null : run);
    }
    if (offline) { save('progress', progress); news = true; }
    if (offline && w !== 'draw' && !go) detail = parting(current.rival, won) + (/ went over the top\.$/.test(detail) && !detail.slice(0, -1).includes('.') ? '' : ` ${detail}`);
    finish(w === 'draw' ? 'Draw' : won ? 'You win' : 'You lose', detail, won, { end, go, stars: got, rank: offline ? [was, progress.rank] : null });
  }
  // end: what an Adventure does next. go: where the button leads instead. rank: points before and after.
  function finish(verdict, detail, won, { end = null, go: next = null, stars: got = 0, rank = null } = {}) {
    const m = app.match, me = m.boards[app.side].stats, wasOnline = app.mode === 'online';
    app.mode = 'over';
    $('verdict').textContent = verdict; $('detail').textContent = detail;
    const extra = [];
    if (kind === 'campaign' && !wasOnline) extra.push(['Story score', points(campaign.score || 0) + (runBest ? ', new best' : '')]);
    if (kind === 'run' && !wasOnline) extra.push(['Run score', points(run.score) + (runBest ? ', new best' : '')]);
    if (kind === 'cpu' && !wasOnline) { const fresh = won && record('cpu', current.level, me.score); extra.push([`Best win on ${title(level)}`, points(best.cpu[current.level] || 0) + (fresh ? ', new best' : '')]); }
    if (kind === 'blitz') extra.push([`Best on ${title(current.difficulty)}`, points(bestFor(current.difficulty) || 0)]);
    $('stats').innerHTML = [['Score', points(me.score)], ...extra, ...(m.blitz ? [] : [['Time', mmss(Math.floor(m.clock / 60))]]), ['Biggest combo', me.bestCombo], ['Longest chain', me.bestChain]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const [a, b, go, leave] = wasOnline ? [place ? 'Back to the lobby' : 'Back to lobbies', 'Leave', () => (place ? showRoom() : lobby()), toTitle]
      : next ? ['Continue', 'Back to title', next, toTitle]
        : kind === 'campaign' ? (won ? ['Next battle', 'Save and quit', ladder, toTitle] : ['Try again', 'Back to the path', () => $('fight').onclick(), ladder])
        : kind === 'run' ? { perk: ['Choose a perk', 'Save and quit', path, toTitle], retry: ['Try again', 'Back to the path', () => $('fight').onclick(), path], won: ['Continue', 'Back to title', () => runOver(true), toTitle], over: ['Continue', 'Back to title', () => runOver(false), toTitle] }[end]
          : kind === 'blitz' ? ['Play again', 'Change mode', () => blitz(current.difficulty), () => { toTitle(); popTo('blitz', WAYS[way].name, title(current.difficulty)); }]
          : ['Rematch', 'Change rival', () => startBattle(current, current.heading), chooseRival];
    $('again').textContent = a; $('toMenu').textContent = b; $('again').onclick = go; $('toMenu').onclick = leave;
    $('backMenu').hidden = leave === toTitle; // the other button already leads out
    $('starShow').hidden = (m.winner === 'draw' && kind !== 'blitz') || verdict === 'Connection lost' || verdict === 'Match cancelled'; $('starShow').ariaLabel = `${got} of 3 stars`;
    $('rankRow').hidden = !rank; $('rankRow').classList.remove('up'); $('rankRow').querySelector('small').textContent = '';
    $('result').classList.toggle('lost', !won); award = { won: !!won, got, rank, down: 0, step: rank ? paintRank($('rankRow'), rank[0], rank[1], 0) : 0, done: false };
    show('result');
  }
  // The stars land, then the rank counts up, then anything unlocked is announced.
  $('backMenu').onclick = () => { toTitle(); show('modes'); };
  let award = null, news = false;
  function tell() { if (!news) return false; news = false; return earned(); }
  function paintAward(now) {
    const t = (now - shownAt) / 1000, { got, rank } = award;
    paintStars($('starShow').getContext('2d'), got, t, view.calm);
    const n = view.calm ? got : landed(t, got);
    if (n > award.down) { award.down = n; audio.play(n === 3 ? 'combo' : 'land', {}); audio.play('bank', { chain: n * 2 }); }
    if (award.done) return;
    if (!rank) { award.done = t > showTime(got); return; }
    const f = view.calm ? 1 : Math.max(0, Math.min(1, t - showTime(got))), step = paintRank($('rankRow'), rank[0], rank[1], f);
    if (step > award.step) { award.step = step; $('rankRow').classList.add('up'); audio.play('win'); }
    if (f >= 1) { award.done = true; setTimeout(tell, 500); }
  }
  function ending() {
    app.mode = 'over'; app.match = null;
    const e = endingOf(hero);
    $('endTitle').textContent = e.title; $('endText').textContent = e.text;
    $('endHow').textContent = `${who(hero).name} beat all seven rivals and ${hero === BOSS.id ? 'his own reflection' : BOSS.name} on ${title(campaign.level)}. ${campaign.tries ? `It took ${campaign.tries} extra ${campaign.tries === 1 ? 'try' : 'tries'}.` : 'Not one battle was lost.'}`;
    $('endScore').textContent = `Final score ${points(campaign.score)}${runBest ? ', a new best' : ''}`;
    audio.setSong('menu', 0); show('ending');
  }
  $('endDone').onclick = toTitle;

  // ---- options -----------------------------------------------------------
  const vol = load('volume', {});
  for (const el of all('[data-vol]')) {
    const k = el.dataset.vol, put = () => { el.nextElementSibling.textContent = el.value; audio.set(k, el.value / 10); };
    el.value = Math.round((typeof vol[k] === 'number' ? vol[k] : audio.volume[k]) * 10); put();
    el.oninput = put;
    el.onchange = () => { put(); save('volume', audio.volume); if (k === 'voice') audio.speak(hero); if (k === 'sound') audio.play('pop', { i: 3 }); };
  }
  const saved = upgradeKeys(load('keys', null));
  if (saved && Object.keys(DEFAULT_KEYS).every((a) => Array.isArray(saved[a]) && saved[a].length === 2)) input.setKeys(saved);
  const savedPad = upgradePad(load('pad', null)); if (goodPad(savedPad)) input.pad = { ...DEFAULT_PAD, ...savedPad };
  let tab = 'keys', listening = null; // { action, slot }: waiting for a new key or button
  function padHint() {
    const found = input.found();
    if (!found) return 'This page is not allowed to read controllers. The downloaded game is.';
    return found.length ? `Found: ${found.join(', ')}. Pick a button to change it.` : 'No controller found. Press any button on it. If you started the game from Steam, try turning Steam Input off for it.';
  }
  function paintKeys(focus) {
    const pad = tab === 'pad', what = listening && ACTIONS.find((a) => a[0] === listening.action)[1].toLowerCase();
    $('keyHint').textContent = listening ? `Press a ${pad ? 'controller button' : 'key'} for ${what}. ${pad ? 'Esc or a tap cancels.' : 'Tap the button again to cancel.'}`
      : !pad ? 'Pick a key to change it. Left click also swaps and right click rotates.' : padHint();
    for (const b of all('[data-device]')) b.setAttribute('aria-pressed', b.dataset.device === tab);
    $('keys').className = tab;
    $('keys').replaceChildren(...ACTIONS.map(([action, name]) => {
      const row = document.createElement('div'), s = document.createElement('span'); s.textContent = name; row.append(s);
      (pad ? [input.pad[action]] : input.keys[action]).forEach((code, slot) => {
        const b = document.createElement('button'), on = listening?.action === action && listening.slot === slot, label = pad ? padName(code, input.family) : keyName(code);
        b.type = 'button'; b.textContent = on ? 'Press' : label; b.className = on ? 'wait' : ''; b.dataset.key = action + slot; b.setAttribute('aria-label', pad ? `${name}: ${label}` : `${name}, key ${slot + 1}: ${label}`);
        b.onclick = () => { listening = on ? null : { action, slot }; paintKeys(action + slot); };
        row.append(b);
      });
      return row;
    }));
    fit();
    if (focus) document.querySelector(`[data-key=${focus}]`)?.focus({ preventScroll: true });
  }
  paintKeys();
  for (const b of all('[data-device]')) b.onclick = () => { tab = b.dataset.device; listening = null; paintKeys(); };
  addEventListener('keydown', (e) => { // while listening, the next key goes to the binding and nowhere else
    if (!listening) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat || !e.code) return;
    const { action, slot } = listening;
    if (tab === 'pad') { if (e.code === 'Escape') { listening = null; paintKeys(action + slot); } return; }
    listening = null;
    input.bind(action, slot, e.code); save('keys', input.keys); paintKeys(action + slot);
  }, true);
  $('resetKeys').onclick = () => {
    listening = null;
    if (tab === 'pad') { input.pad = { ...DEFAULT_PAD }; save('pad', input.pad); } else { input.setKeys(structuredClone(DEFAULT_KEYS)); save('keys', input.keys); }
    paintKeys();
  };
  const openOptions = (from) => () => { optionsFrom = from; listening = null; tab = device === 'pad' ? 'pad' : 'keys'; paintKeys(); show('options'); $('options').querySelector('input').focus({ preventScroll: true }); };

  // Updates: only in the Steam Deck / Linux app. One button that walks through check, download and restart.
  $('version').textContent = VERSION;
  const updates = globalThis.desktop?.update;
  if (updates) {
    const step = (note, text, next) => { $('updateNote').textContent = note; $('update').textContent = text; $('update').disabled = !next; $('update').onclick = next; fit(); if (next && app.screen === 'options' && document.activeElement === document.body) $('update').focus({ preventScroll: true }); };
    const check = async () => {
      step('Asking GitHub', 'Checking', null);
      const r = await updates.check();
      if (r.error) return step(r.error, 'Check again', check);
      if (!r.version) return step('You have the newest version.', 'Check again', check);
      step(`Version ${r.version} is out. Your progress is kept.`, `Update (${Math.round(r.size / 1e6)} MB)`, fetchIt);
    };
    const fetchIt = async () => {
      step('Downloading. You can keep playing.', '0%', null);
      const r = await updates.get();
      if (r.error) return step(r.error, 'Try again', check);
      step('The update is ready.', 'Restart now', () => updates.restart());
    };
    updates.onProgress((p) => { $('update').textContent = `${p}%`; });
    $('updates').hidden = false; step('', 'Check for updates', check);
  }

  // Starting over, as if the game had never been opened here.
  $('wipe').onclick = () => show('wiping');
  $('wipeNow').onclick = () => {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('stack-attack:')) localStorage.removeItem(k); } catch { /* nothing was stored */ }
    globalThis.desktop?.saved?.(); location.reload();
  };

  // ---- the Powers page ---------------------------------------------------
  // A grid of portraits. Whichever is highlighted is shown large, with what it does.
  const icons = POWER_LOOK.map((p, i) => pixelPower(i));
  function showPower(i) {
    const p = POWER_LOOK[i], g = $('powerArt').getContext('2d');
    if ($('powerInfo').dataset.power === String(i)) return;
    $('powerInfo').dataset.power = i;
    g.clearRect(0, 0, 23, 24); g.drawImage(icons[i], 0, 0);
    $('powerFrame').style.setProperty('--c', p.deep);
    $('powerArt').getAnimations?.().forEach((a) => a.cancel());
    if (!view.calm) $('powerArt').animate?.([{ transform: 'scale(.4)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'steps(5)' });
    $('powerName').textContent = p.name; $('powerTag').textContent = p.mine ? 'Helps you' : 'Hits your rival'; $('powerTag').className = p.mine ? 'good' : '';
    $('powerAbout').textContent = p.about;
    for (const b of all('[data-power-cell]')) b.setAttribute('aria-pressed', b.dataset.powerCell === String(i));
  }
  $('powerGrid').replaceChildren(...POWER_LOOK.filter((p) => !p.secret).map((p, i) => {
    const b = document.createElement('button'), s = document.createElement('span'); b.type = 'button'; b.dataset.powerCell = i; b.style.setProperty('--c', p.deep);
    s.textContent = p.name; b.append(copy(icons[i]), s);
    b.onfocus = () => { if ($('powerInfo').dataset.power !== String(i)) audio.play('move', { vol: 1.6 }); showPower(i); };
    b.onpointerenter = (e) => { if (e.pointerType === 'mouse') b.focus({ preventScroll: true }); };
    b.onclick = () => showPower(i);
    return b;
  }), Object.assign(document.createElement('button'), { type: 'button', id: 'powersBack', textContent: 'Back', onclick: () => back() }));
  let powersFrom = 'modes';
  const powerHow = () => { $('powerHow').textContent = `Match beside a power tile to grab it, then ${how('POWER', 'press')} to use it.`; };
  const openPowers = (from) => () => { powersFrom = from; powerHow(); showPower(0); show('powers'); };

  // ---- tutorial ----------------------------------------------------------
  let lesson = null, typed = 0, shownStep = -1, nudgeFor = 0, spokeAt = 0, readyAt = 0; // readyAt: when the current line finished, 0 while it is still coming
  const BUTTON = { SWAP: 'Swap', ROTATE: 'Rotate', RAISE: 'Raise', POWER: 'Power', SPECIAL: 'Special' };
  // "press Z" with a keyboard, "tap Swap" on a touch screen, "press A" or "press Cross" on a controller.
  const CLICK = { SWAP: ' or left-click', ROTATE: ' or right-click' };
  function how(action, verb) { if (device === 'pad') return `${verb ? 'press ' : ''}${padName(input.pad[action], input.family)}`; return device === 'touch' ? `${verb ? 'tap ' : ''}${BUTTON[action]}` : `${verb ? 'press ' : ''}${keyName(input.keys[action][0] || input.keys[action][1])}${CLICK[action] || ''}`; }
  const trick = () => abilityOf(hero) || abilityOf('jinx'); // Mossgrin has no special of his own to show
  const words = (t) => t && t.replace(/\{(\w+)\}/g, (_, k) => (k === 'coach' ? who(coach).name : k === 'ability' ? trick().name : k === 'about' ? trick().about : k === 'move' ? (device === 'pad' ? 'the D-pad or left stick' : device === 'touch' ? 'the arrow buttons' : ['LEFT', 'RIGHT', 'UP', 'DOWN'].every((a) => input.keys[a][0]?.startsWith('Arrow')) ? (['KeyA', 'KeyD', 'KeyW', 'KeyS'].every((c, i) => input.keys[['LEFT', 'RIGHT', 'UP', 'DOWN'][i]][1] === c) ? 'the arrow keys or WASD' : 'the arrow keys') : ['LEFT', 'RIGHT', 'UP', 'DOWN'].map((a) => keyName(input.keys[a][0] || input.keys[a][1])).join(', ')) : how(k.toUpperCase()))).replace(/\bPress (Swap|Rotate|Raise|Power)\b/g, 'Tap $1').replace(/then press (Swap|Rotate)/g, 'then tap $1');
  let coach = 'dozer', family = 'xbox';
  // The button that uses a power-up, shown on the slot while one is held.
  function powerKey() { const name = (a) => (device === 'touch' ? null : device === 'pad' ? padName(input.pad[a], input.family) : keyName(input.keys[a].find(Boolean))); view.powerKey = name('POWER'); view.specialKey = name('SPECIAL'); }
  // Instructions follow whatever the player is holding, even if they switch halfway through.
  function using(d) {
    if (d === device && (d !== 'pad' || family === input.family)) return;
    device = d; family = input.family; powerKey(); document.body.classList.toggle('pad', d === 'pad'); topButton();
    if (lesson && lesson.step.type !== 'watch') { $('coachSay').dataset.text = words(lesson.step.say); if ($('coachDo').textContent) $('coachDo').textContent = words(lesson.step.todo); }
    prompts(); fit(); powerHow(); if (app.screen === 'options' && !listening) paintKeys(document.activeElement?.dataset?.key);
  }
  addEventListener('pointerdown', (e) => using(e.pointerType === 'touch' ? 'touch' : 'keys'), true);
  addEventListener('keydown', () => using('keys'), true);
  addEventListener('keydown', (e) => { if (!reveal.open) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && ['Space', 'Enter', 'NumpadEnter', 'Escape'].includes(e.code)) reveal.press(); }, true); // nothing else hears it
  function startTutorial() {
    coach = hero === 'dozer' ? 'pip' : 'dozer'; kind = 'tutorial'; lesson = new Lesson((who(hero).ability || who('jinx').ability)); shownStep = -1;
    view.setStage([hero, coach], coach, [wear, []]);
    begin('tutorial', lesson.match, [null, null], ['You', who(coach).name], 0);
    audio.setSong('menu', 0); show(null); $('coach').hidden = false; paintLesson();
  }
  function endTutorial(done) {
    if (done) { save('learned', true); progress.tutorial = true; earned(); }
    $('coach').hidden = true; view.hint = view.guide = null; lesson = null; app.match = null; app.mode = 'menu'; show('title');
  }
  function paintLesson() {
    if (shownStep === lesson.index) return;
    shownStep = lesson.index; const s = lesson.step;
    input.clear(); typed = 0;
    view.hint = s.type === 'do' ? s.target || null : null;
    const past = (k) => STEPS.slice(0, lesson.index + 1).some((x) => x[k]);
    view.guide = { mine: past('arrive'), rival: past('rival'), you: !!s.you, from: view.guide?.from };
    if (s.arrive) { view.arrive(); audio.power('launch'); }
    $('coach').classList.toggle('play', s.type !== 'read');
    if (s.type === 'watch') { typed = 1e6; return; } // keep the last words up while things play out
    $('coachPart').textContent = STEPS.slice(0, lesson.index + 1).findLast((x) => x.part).part;
    $('coachCount').textContent = `${lesson.part} of ${PARTS.length}`;
    $('coachSay').dataset.text = words(s.say); $('coachDo').textContent = ''; $('coachNext').textContent = s.last ? 'Finish' : 'Next';
    if (view.calm) typed = 1e6;
    readyAt = 0; $('coachNext').disabled = true; typeOn();
  }
  // The words appear as he says them. The full text is laid out from the start, so nothing jumps.
  function typeOn() {
    const el = $('coachSay'), t = el.dataset.text || '', was = typed;
    if (typed > t.length + 1 && el.textContent === t) { spoken(); return false; }
    const now = performance.now(); typed += Math.min(3, (now - (was ? spokeAt : now)) * 0.07) + (was ? 0 : 1); spokeAt = now;
    const n = Math.min(t.length, Math.floor(typed)), rest = document.createElement('i'); rest.textContent = t.slice(n);
    el.replaceChildren(t.slice(0, n), rest);
    if (n >= t.length) { el.textContent = t; if (lesson.step.todo) $('coachDo').textContent = words(lesson.step.todo); spoken(); return false; }
    if (Math.floor(typed / 4) !== Math.floor(was / 4)) audio.power('talk');
    return true;
  }
  // A line has to be said in full before anything the player presses counts, however fast they press.
  function spoken() { if (readyAt) return; readyAt = performance.now(); input.clear(); $('coachNext').disabled = false; }
  const heard = () => readyAt > 0 && performance.now() - readyAt > 250;
  function nextLesson() {
    if (!lesson?.paused || !heard()) return;
    if (!lesson.next()) return endTutorial(true);
    paintLesson();
  }
  function drawCoach(now) {
    const talking = typeOn(), g = $('coachFace').getContext('2d');
    const mood = talking && Math.floor(now / 110) % 2 ? 'talk' : lesson.rival.freeze ? 'worried' : now % 3400 < 130 ? 'blink' : 'normal';
    g.clearRect(0, 0, 40, 40); g.drawImage(sprite(coach, mood), 0, -HEAD);
    if (nudgeFor > 0) nudgeFor--;
    $('coach').classList.toggle('nudge', nudgeFor > 0 && nudgeFor % 12 < 7);
  }
  $('coachNext').onclick = nextLesson;
  $('coachQuit').onclick = () => endTutorial(false);
  $('coach').addEventListener('click', (e) => { if (e.target.closest('button')) audio.play('click'); });
  $('learn').onclick = startTutorial;

  // ---- menu wiring -------------------------------------------------------
  // What each mode is, shown for whichever button is pointed at or focused.
  for (const box of all('.tips')) {
    const tip = box.querySelector('.tip'), say = (e) => { const b = e.target.closest('button'); if (b) { tip.textContent = b.dataset.tip || ''; tip.style.setProperty('--at', `${b.offsetTop - 2}px`); } };
    box.addEventListener('focusin', say); box.addEventListener('pointerover', say);
  }
  // The very first time, ask who is playing. Name and picture go to the profile, where they can be changed.
  $('start').onclick = () => (load('name', '') ? show('modes') : welcome());
  function welcome() {
    const paint = () => { portrait($('newPic'), (looking || PICTURES.find((p) => p.id === picture)).id); pressPics($('newPics')); };
    looking = null; fillPics($('newPics'), PICTURES.filter((p) => !p.unlock), paint); paint(); $('newName').value = myName() === 'Player' ? '' : myName(); show('welcome');
  }
  $('ready').onclick = () => { save('picture', picture); save('name', $('newName').value.trim() || myName()); show('modes'); };
  $('toOptions').onclick = openOptions('title');
  $('exit').onclick = () => { if (globalThis.desktop) globalThis.desktop.exit(); else show('bye'); };
  for (const b of all('[data-back]')) b.onclick = back;
  $('resume').onclick = togglePause;
  $('pauseOptions').onclick = openOptions('pause');
  $('pausePowers').onclick = openPowers('pause');
  $('toPowers').onclick = openPowers('modes');
  // Walking out of an Adventure round counts as losing it, or a lost battle could always be undone. It takes two presses.
  $('quit').onclick = () => {
    if (kind === 'campaign') return ladder();
    if (kind !== 'run') return toTitle();
    if (!quitting) { quitting = true; $('quit').textContent = 'Press again to give up'; return; }
    runBest = false; battleDone(progress, { won: false, level: run.level, stats: app.match.boards[0].stats }); earned();
    if (roundDone(run, false, 0) === 'over') { save('adventure', null); return runOver(false); }
    save('adventure', run); path();
  };
  $('panel').addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('button').passing && !e.target.closest('#pick,#scene')) audio.play('click'); });

  // Move focus to the nearest control in a direction.
  function go(dx, dy) {
    const list = [...$('panel').querySelectorAll('button,input')].filter((b) => seen(b) && !b.disabled && !(app.screen === 'pick' && b.closest('#pickRow,#pickStage'))), from = document.activeElement;
    if (!list.includes(from)) return app.screen === 'pick' ? ($('confirm').focus(), dx && spin(dx)) : list[0]?.focus();
    if (from.type === 'range' && dx) { from.value = +from.value + dx; from.oninput(); from.onchange(); return; }
    if (app.screen === 'pick' && dy) { // back and choose, side by side
      const stops = [$('pick').querySelector('[data-back]'), $('confirm')]; return stops[Math.max(0, Math.min(1, Math.max(0, stops.indexOf(from)) - dy))].focus();
    }
    if (app.screen === 'pick' && dx) return spin(dx); // left and right turn the line-up
    if (from.id === 'thisItem' && dx) { browse(dx); return audio.play('click'); } // left and right flip through the items
    if (dy && from.closest('.menu')) { // a list: one line at a time, however long the words are
      const near = list.filter((b) => b.closest('.fly') === from.closest('.fly')); return near[near.indexOf(from) + dy]?.focus({ preventScroll: true });
    }
    if (dx > 0 && 'more' in from.dataset) return from.click(); // into the pop-out, and back out of it
    if (from.closest('.fly')) return dx < 0 ? popIn() : undefined;
    const c = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = c(from);
    let best = null, score = Infinity;
    for (const el of list) {
      const [a, b] = c(el), along = (a - x) * dx + (b - y) * dy, off = Math.abs((a - x) * dy) + Math.abs((b - y) * dx);
      if (el !== from && along > 4 && along + off * 2.5 < score) { score = along + off * 2.5; best = el; }
    }
    best?.focus(); best?.scrollIntoView({ block: 'nearest' });
  }
  addEventListener('keydown', (e) => {
    if (curtain.busy) return e.preventDefault();
    if (app.mode === 'splash') { if (!e.repeat) skip(); return e.preventDefault(); }
    if (app.mode === 'tutorial') {
      if (e.code === 'Escape') return endTutorial(false);
      if (e.code === 'Space' || e.code === 'Enter') e.preventDefault(); // or a focused button would be pressed as well
      if (!e.repeat && lesson.paused && (e.code === 'Enter' || ['SWAP', 'POWER', 'ROTATE'].some((a) => input.is(a, e.code)))) { e.preventDefault(); nextLesson(); }
      return;
    }
    const typing = isText(e.target) && !e.target.readOnly;
    if (!typing && !e.repeat && input.is('PAUSE', e.code) && (app.mode === 'play' || app.mode === 'local' || (app.mode === 'pause' && app.screen === 'pause'))) { e.preventDefault(); return togglePause(); }
    if ($('panel').hidden) return;
    if (app.screen === 'join' && !e.repeat) { // the two sides of the keyboard join here
      const side = { Space: 'left', Enter: 'right', NumpadEnter: 'right' }[e.code]; if (side) { e.preventDefault(); return sitDown(side); }
      if (e.code === 'Escape' && (standUp('right') || standUp('left'))) return;
    }
    if (e.code === 'Escape') return back();
    if (app.screen === 'scene') { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) scene.press(); } return; }
    if (e.code === 'KeyP' && (app.screen === 'title' || app.screen === 'modes') && !e.repeat) return $('toProfile').click();
    const d = { ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowUp: [0, -1], KeyD: [1, 0], KeyS: [0, 1], KeyA: [-1, 0], KeyW: [0, -1] }[e.code];
    if (!d || (typing && (d[0] || e.code.startsWith('Key'))) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); go(...d);
  });
  addEventListener('keyup', (e) => { if (app.mode === 'tutorial' && e.code === 'Space') e.preventDefault(); });
  const skip = () => { if (splash && !curtain.busy && performance.now() - splash.at > 500) swapTo(beginBattle); };
  $('view').addEventListener('pointerdown', () => { if (app.mode === 'splash') skip(); });
  $('panel').addEventListener('pointerdown', () => { if (app.screen === 'scene' && !curtain.busy) scene.press(); });
  for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => audio.unlock(), true);
  const away = () => { if (app.mode === 'play' || app.mode === 'local') togglePause(); };
  addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  addEventListener('gamepadconnected', () => { input.readPad(); if (app.screen === 'options' && !listening) paintKeys(document.activeElement?.dataset?.key); });
  addEventListener('gamepaddisconnected', (e) => { if (app.screen === 'join') standUp(e.gamepad?.index); if (app.screen === 'options' && !listening) paintKeys(document.activeElement?.dataset?.key); if (device === 'pad' || app.mode === 'local') away(); });
  // Menus always use the bottom button to choose and the right one to go back, whatever the game buttons are.
  function padMenus() {
    const { fresh: down, move: turn, any } = input.padPressed(), fresh = curtain.busy ? 0 : down, move = curtain.busy ? 0 : turn, hit = (i) => i !== null && fresh >> i & 1;
    if (any) using('pad');
    if (app.screen === 'join' && !curtain.busy) { for (const [n, b] of input.padsPressed()) { audio.unlock(); if (b & 1) sitDown(n); else if (b & 2 && !standUp(n)) back(); } if (!move) return; }
    if (app.mode === 'tutorial' && device === 'pad') holdToQuit(input.menuWas >> 1 & 1);
    if (!fresh && !move) return;
    audio.unlock();
    if (reveal.open) return hit(0) || hit(1) || hit(input.pad.SWAP) ? reveal.press() : undefined;
    if (listening) {
      if (!fresh) return;
      const { action, slot } = listening; listening = null;
      if (tab === 'pad') { input.bindPad(action, 31 - Math.clz32(fresh)); save('pad', input.pad); }
      return paintKeys(action + slot);
    }
    if (app.mode === 'splash') return fresh ? skip() : undefined;
    if (app.mode === 'tutorial') { if (hit(0) || hit(input.pad.SWAP)) nextLesson(); return; }
    if (hit(input.pad.PAUSE) && (app.mode === 'play' || app.mode === 'local' || app.screen === 'pause')) return togglePause();
    if ($('panel').hidden) return;
    if ((app.screen === 'result' || app.screen === 'perkPick') && performance.now() - shownAt < 600) return; // still mashing from the match
    if (move & BTN.LEFT) go(-1, 0); if (move & BTN.RIGHT) go(1, 0); if (move & BTN.UP) go(0, -1); if (move & BTN.DOWN) go(0, 1);
    if (hit(3) && (app.screen === 'title' || app.screen === 'modes')) return $('toProfile').click();
    if (editing() && (hit(0) || hit(1))) doneEditing(); else if (hit(0)) document.activeElement?.click(); else if (hit(1)) back();
  }

  // ---- the loop ----------------------------------------------------------
  function sounds(m) {
    soundEvents(audio, m, app.side, app.chars, !!app.both);
    if (m.tick < COUNTDOWN_TICKS && m.tick % (COUNTDOWN_TICKS / 3) === 1) audio.play('count');
    if (m.tick === COUNTDOWN_TICKS) audio.play('go');
    if (m.winner !== null) { audio.setSong(null); const fell = m.boards.some((b, i) => view.falls(b, i, m)); if (fell) audio.play('collapse'); setTimeout(() => audio.play('slam'), 560); setTimeout(() => audio.play(m.winner === app.side || app.both ? 'win' : 'lose'), 900); const w = m.winner; if (typeof w === 'number' && !m.blitz) setTimeout(() => audio.voice(app.chars[w], { big: true, vol: 0.8 }), 1900); return; } // the winner calls out after the jingle
    if (m.tick <= COUNTDOWN_TICKS) return;
    if (m.blitz?.seconds && m.left <= 600 && m.left % 60 === 0) audio.play('count'); // the last ten seconds
    // The music hurries as your stack climbs, and most of all while it is being forced up.
    const home = who(view.stage.home), me = m.boards[app.side], high = me.grid.findLastIndex((r) => r.some((k) => k && (k.g ? k.s !== FALL : k.s === IDLE))) + 1;
    audio.setSong(home === BOSS ? 'boss' : tune, home === BOSS ? 0 : home.key);
    audio.aim = me.surge ? 1 : Math.max(0, Math.min(1, (high - START_ROWS - 1) / (ROWS - START_ROWS - 3)));
  }
  function tick() {
    const m = app.match;
    if (app.mode === 'online') {
      const before = m.tick;
      online?.session.step(input.bits());
      if (m.tick === before && m.winner === null) return; // waiting for the other player
    } else if (curtain.busy) return; // nobody plays behind the curtain
    else if (app.mode === 'local') m.step(input.seatBits(0), input.seatBits(1));
    else if (app.mode === 'play') m.step(...app.bots.map((b, i) => (b ? b.update(m.boards[i]) : held())));
    else if (app.mode === 'tutorial') {
      if (lesson.paused) return; // time stands still while the coach talks
      const at = m.tick; const bits = input.bits(); const flying = view.arriving; lesson.tick((readyAt && !flying) || lesson.step.type === 'watch' ? bits : 0);
      if (lesson.saw('swap')) view.hint = null; // done with those: let the match be seen
      if (lesson.nudge) { nudgeFor = 40; audio.power('stuck'); }
      if (m.tick === at) return;
    } else return;
    const flew = view.arriving; view.collect(m); tally(); if (flew && !view.arriving) audio.play('thud', { size: 6 });
    if (app.mode === 'tutorial') { soundEvents(audio, m, 0, app.chars); for (const b of m.boards) b.events = []; return paintLesson(); }
    if (!overAt) sounds(m); // the match keeps drawing after it ends, but its last sounds play once
    for (const b of m.boards) b.events = []; // handled
    if (m.winner !== null && !overAt) overAt = performance.now();
  }
  const held = () => input.bits();
  // A soft tick for each point that lands in your score, and a chord when a chain's multiplier is banked.
  function tally() { const t = view.tally; if (t.n) audio.play('tally', { i: t.step }); if (t.chain) audio.play('bank', { chain: t.chain }); t.n = t.chain = 0; }

  const STEP = 1000 / TICKS_PER_SECOND;
  let last = performance.now(), owed = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    owed = Math.min(owed + now - last, STEP * 5); last = now; // never fast-forward after a stall
    while (owed >= STEP - 0.5) { tick(); owed -= STEP; }
    padMenus();
    if (app.mode === 'splash') {
      const t = (performance.now() - splash.at) / 1000;
      art.splash(splash, t);
      if (!splash.said && t > 0.6) { splash.said = true; audio.voice(splash.right, { big: current.boss }); }
      if (t > 4 && !curtain.busy) swapTo(beginBattle);
    } else if (app.screen === 'powers' || app.screen === 'perkPick') art.wall();
    else if (app.screen === 'result') stage.podium(app.chars[award?.who ?? app.side], award?.who ? [] : wear, award?.won, (now - shownAt) / 1000);
    else if (app.match && ['play', 'local', 'pause', 'online', 'over', 'tutorial'].includes(app.mode)) { view.draw(app.match, app); if (lesson) drawCoach(now); }
    else if (['title', 'modes'].includes(app.screen)) stage.title(hero, wear);
    else if (app.screen === 'scene') scene.draw(now);
    else if (app.screen === 'ladder') walk(now);
    else if (app.screen === 'pick') { const { x, y, width: w, height: h } = $('pickStage').getBoundingClientRect(); picker.draw({ x, y, w, h }); if (!$('pickDemo').hidden) picker.demo($('pickDemo')); }
    else art.home(hero);
    if (app.screen === 'profile') drawModel(now);
    if (app.screen === 'room' && place) [place.players[place.side], place.players[1 - place.side]].forEach((p, i) => { const c = $('roomSeats').querySelectorAll('.figure')[i]; if (p) drawModel(now, c, p.char, p.wear); else c.getContext('2d').clearRect(0, 0, 48, 78); });
    if (app.screen === 'result' && award) paintAward(now);
    if (app.screen === 'runEnd') { if ($('runHero').dataset.won && now - cheer > 1500) cheer = now; drawModel(now, 'runHero', hero); }
    if (app.screen === 'ending') paintEnding($('endArt').getContext('2d'), hero, view.calm ? 0 : (now - shownAt) / 1000, wear);
    unveil(); reveal.frame(); curtain.frame(now);
    if (!splash) audio.update();
    if (overAt && now - overAt > (view.calm ? 1500 : ENDING) && (app.mode === 'play' || app.mode === 'local' || (app.mode === 'online' && serverResult))) { if (curtain.calm) { overAt = 0; result(); } else if (!curtain.busy) swapTo(() => { overAt = 0; result(); }); }
  }

  toTitle();
  document.fonts?.load('20px "Stack Pixel"').catch(() => {});
  requestAnimationFrame(frame);
  return app;
}
