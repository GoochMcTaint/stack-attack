import { Match } from '../core/match.js';
import { Bot } from '../ai/bot.js';
import { BTN, TICKS_PER_SECOND, COUNTDOWN_TICKS } from '../core/config.js';
import { OnlineClient } from '../net/client.js';
import { RoomClient, findRoom } from '../net/room.js';
import { PLAYABLE, BOSS, who, isPlayable } from '../shared/roster.js';
import { battle, rivals, STAGES } from '../shared/campaign.js';
import { Lesson, STEPS, PARTS } from '../shared/lessons.js';
import { Audio, soundEvents } from './audio.js';
import { ACTIONS, Input, keyName, padName, goodPad, DEFAULT_KEYS, DEFAULT_PAD, upgradeKeys } from './input.js';
import { Renderer } from './render.js';
import { MenuArt } from './title.js';
import { drawCharacter, sprite } from './characters.js';
import { POWER_LOOK } from './sprites.js';
import { pixelPower } from './icons.js';
import { SERVER_URL } from './settings.js';

const $ = (id) => document.getElementById(id);
const all = (q) => [...document.querySelectorAll(q)];
const title = (s) => s[0].toUpperCase() + s.slice(1);
const seed = () => (Math.random() * 2 ** 31) | 0;
const points = (n) => n.toLocaleString('en-US');
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Saved on this device. Everything still works when storage is unavailable.
const load = (k, or) => { try { return JSON.parse(localStorage.getItem('stack-attack:' + k)) ?? or; } catch { return or; } };
const save = (k, v) => { try { localStorage.setItem('stack-attack:' + k, JSON.stringify(v)); } catch { /* private mode */ } };

export function createApp() {
  const input = new Input(), view = new Renderer($('view')), art = new MenuArt(view), audio = new Audio();
  // mode: menu, splash, play, pause, online, over
  const app = {
    input, view, audio, mode: 'menu', screen: 'title', match: null, bots: [null, null], side: 0, names: ['', ''],
    togglePause,
  };
  input.enabled = () => app.mode === 'play' || app.mode === 'online' || app.mode === 'tutorial';
  let hero = load('hero', 'pip'), rival = load('rival', 'jinx'), level = load('level', 'medium');
  if (!isPlayable(hero)) hero = 'pip';
  if (!who(rival) || rival === BOSS.id) rival = 'jinx';
  if (!['easy', 'medium', 'hard'].includes(level)) level = 'medium';
  // High scores on this device: a whole adventure run, and a single CPU battle, for each difficulty.
  const best = { runs: {}, cpu: {}, ...load('best', {}) };
  function record(table, key, score) { const old = best[table][key] || 0; if (score <= old) return false; best[table][key] = score; save('best', best); return true; }
  let kind = null; // campaign, cpu, player
  let picking = 'hero', campaign = null, current = null; // current: { rival, skill, level, boost, boss }
  let journey = null, walkedTo = ''; // the walk to the next rival, and the last one finished
  let shownAt = 0, device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; // device: what the player last used
  let overAt = 0, splash = null, online = null, serverResult = null, optionsFrom = 'title', dangerFor = 0;

  // ---- screens -----------------------------------------------------------
  const BACK = {
    modes: () => toTitle(), powers: () => show(powersFrom), select: () => (picking === 'rival' ? choose('hero') : show(kind === 'campaign' ? 'modes' : 'quickMenu')), quickMenu: () => show('modes'), adventureMenu: () => show('modes'), lobby: () => { hangUp(); choose('hero'); },
    options: () => show(optionsFrom), bye: () => toTitle(), waiting: () => stopWaiting(), pause: () => togglePause(), ladder: () => toTitle(),
  };

  function show(id) {
    app.screen = id; shownAt = performance.now();
    $('panel').hidden = !id;
    for (const s of $('panel').children) s.hidden = s.id !== id;
    if (!id) { document.activeElement?.blur(); return; }
    $('panel').scrollTop = 0;
    if (id === 'title') $('learn').classList.toggle('new', !load('learned', false)); // newcomers are pointed at the tutorial
    const first = $(id).querySelector('[aria-pressed=true]:not([hidden])') || [...$(id).querySelectorAll('button,input')].find((b) => b.offsetParent);
    if (first?.tagName !== 'INPUT') first?.focus({ preventScroll: true });
  }

  function toTitle() { hangUp(); walkedTo = ''; app.mode = 'menu'; app.match = null; art.replay(); audio.setSong('menu', 0); show('title'); }
  function back() { BACK[app.screen]?.(); }

  // ---- character select --------------------------------------------------
  const chosen = () => (picking === 'hero' ? hero : rival);
  function choose(step) {
    picking = step; app.mode = 'menu'; audio.setSong('menu', 0);
    $('selectTitle').textContent = step === 'hero' ? 'Choose your animal' : 'Choose your rival';
    // Difficulty is picked on the last step before a CPU battle.
    document.querySelector('#select .seg').hidden = kind === 'player' || (kind === 'cpu' && step === 'hero');
    $('confirm').textContent = kind === 'player' || step === 'hero' && kind === 'cpu' ? 'Continue' : kind === 'campaign' ? 'Begin' : 'Fight';
    show('select'); paintChoice();
  }
  function paintChoice() {
    const c = who(chosen()), g = $('bust').getContext('2d');
    g.clearRect(0, 0, 360, 360); drawCharacter(g, c.id, 'normal', 180, 360, 360, { flip: picking === 'rival' });
    $('charName').replaceChildren(c.name + ' ', Object.assign(document.createElement('span'), { textContent: c.animal }));
    $('charBio').textContent = c.bio;
    for (const b of $('cast').children) b.setAttribute('aria-pressed', b.dataset.id === c.id);
    for (const b of all('[data-level]')) b.setAttribute('aria-pressed', b.dataset.level === level);
  }
  for (const c of PLAYABLE) {
    const b = $('cast').appendChild(document.createElement('button'));
    b.type = 'button'; b.dataset.id = c.id; b.style.cssText = `--c:${c.theme.frame[0]};--e:${c.theme.frame[1]}`;
    b.append(copy(sprite(c.id, 'normal')), c.name);
    b.onclick = () => { if (picking === 'hero') hero = c.id; else rival = c.id; save('hero', hero); save('rival', rival); paintChoice(); audio.speak(c.id); };
  }
  function copy(src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; }

  $('confirm').onclick = () => {
    if (kind === 'cpu') return picking === 'hero' ? choose('rival') : startBattle({ rival, skill: { easy: 0, medium: 0.5, hard: 1 }[level], level: { easy: 0, medium: 1, hard: 2 }[level], boost: 0 }, `${title(level)} CPU`);
    if (kind === 'campaign') { campaign = { hero, level, stage: 0, tries: 0, score: 0 }; save('campaign', campaign); return ladder(); }
    lobby();
  };

  // ---- campaign ----------------------------------------------------------
  function ladder() {
    app.mode = 'menu'; app.match = null; hero = campaign.hero; kind = 'campaign'; audio.setSong('menu', 0);
    const s = campaign.stage, rival = rivals(hero)[s], c = who(rival), key = `${hero}${s}`;
    $('ladderText').textContent = s === STAGES - 1 ? 'Final battle' : `Battle ${s + 1} of ${STAGES}`;
    $('rivalName').textContent = `${c.name}, ${c.animal.toLowerCase()}`; $('rivalBio').textContent = c.bio;
    // Coming back to the same rival, after a loss or a break, there is nothing left to walk.
    journey = { hero, rival, boss: rival === BOSS.id, at: performance.now() - (walkedTo === key ? 6000 : 0), steps: 0, met: walkedTo === key };
    $('runScore').textContent = `Score ${points(campaign.score || 0)}`; $('runBest').textContent = best.runs[campaign.level] ? `Best on ${title(campaign.level)} ${points(best.runs[campaign.level])}` : '';
    walkedTo = key; $('meet').classList.toggle('met', journey.met);
    show('ladder'); $('fight').focus({ preventScroll: true });
  }
  function walk(now) {
    const was = journey.steps, r = art.journey(journey, (now - journey.at) / 1000);
    if (r.steps !== was && !r.met && !view.calm) audio.play('step', { i: r.steps });
    journey.steps = r.steps;
    if (r.met && !journey.met) { journey.met = true; $('meet').classList.add('met'); audio.play('meet'); }
  }
  $('fight').onclick = () => {
    const b = battle(campaign.hero, campaign.level, campaign.stage);
    startBattle(b, b.boss ? 'Final battle' : `Battle ${campaign.stage + 1} of ${STAGES}`);
  };
  $('leaveLadder').onclick = toTitle;

  // ---- playing against the CPU -------------------------------------------
  function startBattle(b, heading) {
    current = { ...b, heading };
    const names = [who(hero).name, who(b.rival).name];
    view.setStage([hero, b.rival], b.rival);
    splash = { left: hero, right: b.rival, names, heading, line: who(b.rival).line, at: performance.now(), said: false };
    app.mode = 'splash'; audio.setSong(null); show(null);
  }
  function beginBattle() {
    splash = null;
    begin('play', new Match(seed(), current), [null, new Bot(current.skill, seed())], [who(hero).name, who(current.rival).name], 0);
  }
  function begin(mode, match, bots, names, side) {
    Object.assign(app, { mode, match, bots, names, side });
    app.chars = side ? [view.stage.chars[1], view.stage.chars[0]] : view.stage.chars; // by board
    input.clear(); view.reset(); audio.setSong(null); dangerFor = 0; overAt = 0; serverResult = null;
  }
  function togglePause() {
    if (app.mode === 'play') { app.mode = 'pause'; show('pause'); }
    else if (app.mode === 'pause') { app.mode = 'play'; input.clear(); show(null); }
  }

  // ---- playing against people --------------------------------------------
  // "192.168.1.20", "host:9000" and full ws:// addresses all work.
  const address = (s) => { s = s.trim(); if (!s) return null; if (/^wss?:\/\//.test(s)) return s; return `ws://${/:\d+$/.test(s) ? s : s + ':8080'}`; };
  const query = new URLSearchParams(location.search).get('server');
  const net = { url: query === 'self' ? location.origin.replace(/^http/, 'ws') : address(query || SERVER_URL || load('server', '')), note: '' };
  const onPage = !!globalThis.claude?.use; // claude.ai page: players link up directly
  const note = (t) => { $('netStatus').textContent = t; $('netStatus').hidden = !t; };

  function lobby() {
    show('lobby'); app.mode = 'menu';
    $('nick').value = load('name', '') || 'Player';
    $('hostHere').hidden = !globalThis.desktop;
    if (online?.ready) { connected(); return; }
    $('connected').hidden = true; $('address').hidden = onPage;
    if (onPage) return connect(null);
    $('server').value = (net.url || '').replace(/^ws:\/\/(.*):8080$/, '$1');
    note('One computer runs the match server and everyone connects to it. Enter its address.');
    if (net.url) connect(net.url);
  }
  function connected() { $('address').hidden = true; $('connected').hidden = false; $('quick').hidden = online.rated === false; note(onPage ? 'Your friend needs this page open on their device too.' : net.note); online.browse(); }

  const CANNOT = 'This page could not link you to other players. You both need to be signed in to Claude, and your friend needs an invitation to this page. A public link cannot connect players.';
  let attempt = 0;
  async function connect(url) {
    hangUp(); note('Connecting');
    let client, room = null;
    if (onPage) {
      const mine = ++attempt, slow = setTimeout(() => { if (mine === attempt && !online?.ready && app.screen === 'lobby') note(CANNOT); }, 15000);
      room = await findRoom();
      if (mine !== attempt || app.screen !== 'lobby') return clearTimeout(slow);
      if (!room) { clearTimeout(slow); return note(CANNOT); }
    }
    const make = (o) => (room ? new RoomClient(room, o) : new OnlineClient(url, o));
    try {
      client = online = make({ token: load('token', null), name: load('name', 'Player'), on: {
        welcome: (m) => { client.ready = true; if (!room) { net.url = url; save('token', m.token); save('server', url); } if (app.screen === 'lobby') connected(); },
        lobbies: paintLobbies,
        lobby: (code) => { $('bigCode').textContent = code; $('waitText').textContent = 'Give this code to a friend, or wait for someone to pick your lobby.'; },
        joining: () => wait('Joining'),
        status: (t) => { $('waitText').textContent = t; },
        error: (t) => { if (app.screen === 'waiting') show('lobby'); note(t); },
        start: startOnline,
        end: (m) => { serverResult = m; if (!overAt) overAt = performance.now(); },
        closed: () => {
          const was = client.ready; if (online === client) online = null;
          if (app.mode === 'online' && !serverResult) return finish('Connection lost', 'The match was not counted.');
          if (app.screen === 'waiting' || app.screen === 'lobby') { if (app.screen === 'waiting') show('lobby'); $('connected').hidden = true; $('address').hidden = onPage; note(onPage ? CANNOT : was ? 'The match server closed the connection.' : 'Could not reach a match server at that address.'); }
        },
      } });
    } catch { note('That address does not look right.'); }
  }
  function hangUp() { attempt++; online?.close(); online = null; }

  function paintLobbies(list) {
    if (!list.length) { const p = document.createElement('p'); p.textContent = 'None yet. Open one and wait for a rival.'; return $('lobbies').replaceChildren(p); }
    $('lobbies').replaceChildren(...list.map((l) => {
      const b = document.createElement('button'), s = document.createElement('span');
      s.textContent = `${l.name}, ${who(l.char).name}`; b.type = 'button';
      b.append(copy(sprite(who(l.char).id, 'normal')), s, 'Join'); b.onclick = () => online?.join(l.code, hero);
      return b;
    }));
  }
  const rename = () => { const n = $('nick').value.trim() || 'Player'; if (n === load('name', 'Player')) return; save('name', n); connect(net.url); };
  $('nick').onchange = rename;
  $('address').onsubmit = (e) => { e.preventDefault(); const u = address($('server').value); if (u) connect(u); };
  $('hostHere').onclick = async () => {
    note('Starting a match server');
    const r = await globalThis.desktop.host();
    if (r.error) return note(r.error);
    net.note = `You are the host. On the same network, others enter ${r.addresses.join(' or ') || 'this computer’s address'}.`;
    connect(`ws://localhost:${r.port}`);
  };
  $('byCode').onsubmit = (e) => { e.preventDefault(); const c = $('code').value.trim(); if (c) online?.join(c, hero); };
  $('open').onclick = () => { wait('Your lobby is open'); online?.openLobby(hero); };
  $('quick').onclick = () => { wait('Finding a match'); $('waitText').textContent = 'Looking for a player near your rating'; online?.queue(hero); };
  function wait(t) { $('waitTitle').textContent = t; $('bigCode').textContent = ''; $('waitText').textContent = ''; show('waiting'); }
  function stopWaiting() { online?.leave(); lobby(); }
  $('cancelWait').onclick = stopWaiting;

  function startOnline(session, m) {
    const mine = who(m.chars[m.side]), theirs = who(m.chars[1 - m.side]);
    view.setStage([mine.id, theirs.id], theirs.id); // you are always on the left
    const names = ['You', m.opponent];
    begin('online', session.match, [null, null], m.side ? names.reverse() : names, m.side);
    show(null);
  }

  // ---- after a match -----------------------------------------------------
  let runBest = false;
  function result() {
    runBest = false;
    const w = serverResult ? serverResult.winner : app.match.winner, won = w === app.side, them = who(app.chars[1 - app.side]).name;
    if (w === 'void') return finish('Match cancelled', 'The two games fell out of step, so the match was not counted.');
    let detail = w === 'draw' ? 'Both stacks went over the top.' : won ? 'Their stack went over the top.' : 'Your stack went over the top.';
    if (serverResult) {
      if (serverResult.reason !== 'topout') detail = won ? 'Your opponent left.' : 'You were disconnected.';
      if (serverResult.rated) detail += ` Rating ${serverResult.rating} (${serverResult.change >= 0 ? '+' : ''}${serverResult.change}).`;
    }
    if (kind === 'campaign' && app.mode === 'play') {
      if (won) { // only battles you win count, so losing on purpose gains nothing
        campaign.score = (campaign.score || 0) + app.match.boards[app.side].stats.score;
        runBest = record('runs', campaign.level, campaign.score);
        campaign.stage++;
        if (campaign.stage >= STAGES) { save('campaign', null); return ending(); }
        detail = `${them} is out. ${campaign.stage === STAGES - 1 ? 'Something heavy is moving behind the trees.' : `${who(rivals(hero)[campaign.stage]).name} is next.`}`;
      } else campaign.tries++;
      save('campaign', campaign);
    }
    finish(w === 'draw' ? 'Draw' : won ? 'You win' : 'You lose', detail, won);
  }
  function finish(verdict, detail, won) {
    const m = app.match, me = m.boards[app.side].stats, wasOnline = app.mode === 'online';
    app.mode = 'over';
    $('verdict').textContent = verdict; $('detail').textContent = detail;
    const extra = [];
    if (kind === 'campaign' && !wasOnline) extra.push(['Run score', points(campaign.score || 0) + (runBest ? ', new best' : '')]);
    if (kind === 'cpu' && !wasOnline) { const fresh = won && record('cpu', current.level, me.score); extra.push([`Best win on ${title(level)}`, points(best.cpu[current.level] || 0) + (fresh ? ', new best' : '')]); }
    $('stats').innerHTML = [['Score', points(me.score)], ...extra, ['Time', mmss(Math.floor(m.clock / 60))], ['Blocks cleared', me.cleared], ['Biggest combo', me.bestCombo], ['Longest chain', me.bestChain], ['Stone sent', `${me.sent} blocks`]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const [a, b, go, leave] = wasOnline ? ['Back to lobbies', 'Leave', lobby, toTitle]
      : kind === 'campaign' ? (won ? ['Next battle', 'Save and quit', ladder, toTitle] : ['Try again', 'Back to the path', () => $('fight').onclick(), ladder])
        : ['Rematch', 'Change animals', () => startBattle(current, current.heading), () => choose('hero')];
    $('again').textContent = a; $('toMenu').textContent = b; $('again').onclick = go; $('toMenu').onclick = leave;
    show('result');
  }
  function ending() {
    app.mode = 'over';
    const g = $('endArt').getContext('2d'), order = PLAYABLE.filter((c) => c.id !== hero);
    const sky = g.createLinearGradient(0, 0, 0, 360); sky.addColorStop(0, '#0b5f78'); sky.addColorStop(1, '#ffc56e'); g.fillStyle = sky; g.fillRect(0, 0, 720, 360);
    drawCharacter(g, BOSS.id, 'sad', 360, 350, 320);
    order.forEach((c, i) => drawCharacter(g, c.id, 'happy', 72 + i * 96, 360 + (i % 2) * 16, 160, { flip: i > 3 }));
    drawCharacter(g, hero, 'happy', 360, 360, 240);
    $('endText').textContent = `${who(hero).name} beat all seven rivals and ${BOSS.name} on ${title(campaign.level)}. ${campaign.tries ? `It took ${campaign.tries} extra ${campaign.tries === 1 ? 'try' : 'tries'}.` : 'Not one battle was lost.'}`;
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
  const savedPad = load('pad', null); if (goodPad(savedPad)) input.pad = { ...DEFAULT_PAD, ...savedPad };
  let tab = 'keys', listening = null; // { action, slot }: waiting for a new key or button
  function paintKeys(focus) {
    const pad = tab === 'pad', what = listening && ACTIONS.find((a) => a[0] === listening.action)[1].toLowerCase();
    $('keyHint').textContent = listening ? `Press a ${pad ? 'controller button' : 'key'} for ${what}. ${pad ? 'Esc or a tap cancels.' : 'Tap the button again to cancel.'}`
      : !pad ? 'Pick a key to change it. Left click also swaps and right click rotates.' : input.connected ? 'Pick a button to change it. The left stick always moves.' : 'Connect a controller and press any button on it.';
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
  $('powerGrid').replaceChildren(...POWER_LOOK.map((p, i) => {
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
  let lesson = null, typed = 0, shownStep = -1, stepAt = 0, nudgeFor = 0;
  const BUTTON = { SWAP: 'Swap', ROTATE: 'Rotate', RAISE: 'Raise', POWER: 'Power' };
  // "press Z" with a keyboard, "tap Swap" on a touch screen, "press A" or "press Cross" on a controller.
  const CLICK = { SWAP: ' or left-click', ROTATE: ' or right-click' };
  function how(action, verb) { if (device === 'pad') return `${verb ? 'press ' : ''}${padName(input.pad[action], input.family)}`; return device === 'touch' ? `${verb ? 'tap ' : ''}${BUTTON[action]}` : `${verb ? 'press ' : ''}${keyName(input.keys[action][0] || input.keys[action][1])}${CLICK[action] || ''}`; }
  const words = (t) => t && t.replace(/\{(\w+)\}/g, (_, k) => (k === 'coach' ? who(coach).name : k === 'move' ? (device === 'pad' ? 'the D-pad or left stick' : device === 'touch' ? 'the arrow buttons' : ['LEFT', 'RIGHT', 'UP', 'DOWN'].every((a) => input.keys[a][0]?.startsWith('Arrow')) ? (['KeyA', 'KeyD', 'KeyW', 'KeyS'].every((c, i) => input.keys[['LEFT', 'RIGHT', 'UP', 'DOWN'][i]][1] === c) ? 'the arrow keys or WASD' : 'the arrow keys') : ['LEFT', 'RIGHT', 'UP', 'DOWN'].map((a) => keyName(input.keys[a][0] || input.keys[a][1])).join(', ')) : how(k.toUpperCase()))).replace(/\bPress (Swap|Rotate|Raise|Power)\b/g, 'Tap $1').replace(/then press (Swap|Rotate)/g, 'then tap $1');
  let coach = 'dozer', family = 'xbox';
  // Instructions follow whatever the player is holding, even if they switch halfway through.
  function using(d) {
    if (d === device && (d !== 'pad' || family === input.family)) return;
    device = d; family = input.family; document.body.classList.toggle('pad', d === 'pad');
    if (lesson && lesson.step.type !== 'watch') { $('coachSay').dataset.text = words(lesson.step.say); if ($('coachDo').textContent) $('coachDo').textContent = words(lesson.step.todo); }
    powerHow(); if (app.screen === 'options' && !listening) paintKeys(document.activeElement?.dataset?.key);
  }
  addEventListener('pointerdown', (e) => using(e.pointerType === 'touch' ? 'touch' : 'keys'), true);
  addEventListener('keydown', () => using('keys'), true);
  function startTutorial() {
    coach = hero === 'dozer' ? 'pip' : 'dozer'; kind = 'tutorial'; lesson = new Lesson(); shownStep = -1;
    view.setStage([hero, coach], coach);
    begin('tutorial', lesson.match, [null, null], ['You', who(coach).name], 0);
    audio.setSong('menu', 0); show(null); $('coach').hidden = false; paintLesson();
  }
  function endTutorial(done) {
    if (done) save('learned', true);
    $('coach').hidden = true; view.hint = null; lesson = null; app.match = null; app.mode = 'menu'; show('title');
  }
  function paintLesson() {
    if (shownStep === lesson.index) return;
    shownStep = lesson.index; const s = lesson.step;
    input.clear(); stepAt = performance.now(); typed = 0;
    view.hint = s.type === 'do' ? s.target || null : null;
    $('coach').classList.toggle('play', s.type !== 'read');
    if (s.type === 'watch') return; // keep the last words up while things play out
    $('coachPart').textContent = STEPS.slice(0, lesson.index + 1).findLast((x) => x.part).part;
    $('coachCount').textContent = `${lesson.part} of ${PARTS.length}`;
    $('coachSay').dataset.text = words(s.say); $('coachDo').textContent = ''; $('coachNext').textContent = s.last ? 'Finish' : 'Next';
    if (view.calm) typed = 1e6;
    typeOn();
  }
  // The words appear as he says them. The full text is laid out from the start, so nothing jumps.
  function typeOn() {
    const el = $('coachSay'), t = el.dataset.text || '', was = typed;
    if (typed > t.length + 1 && el.textContent === t) return false;
    typed += 1.1;
    const n = Math.min(t.length, Math.floor(typed)), rest = document.createElement('i'); rest.textContent = t.slice(n);
    el.replaceChildren(t.slice(0, n), rest);
    if (n >= t.length) { el.textContent = t; if (lesson.step.todo) $('coachDo').textContent = words(lesson.step.todo); return false; }
    if (Math.floor(typed / 4) !== Math.floor(was / 4)) audio.power('talk');
    return true;
  }
  function nextLesson() {
    if (!lesson?.paused || performance.now() - stepAt < 250) return;
    if (typed < ($('coachSay').dataset.text || '').length) { typed = 1e6; typeOn(); return; } // first press finishes the sentence
    if (!lesson.next()) return endTutorial(true);
    paintLesson();
  }
  function drawCoach(now) {
    const talking = typeOn(), g = $('coachFace').getContext('2d');
    const mood = talking && Math.floor(now / 110) % 2 ? 'talk' : lesson.rival.freeze ? 'worried' : now % 3400 < 130 ? 'blink' : 'normal';
    g.clearRect(0, 0, 40, 40); g.drawImage(sprite(coach, mood), 0, 0);
    if (nudgeFor > 0) nudgeFor--;
    $('coach').classList.toggle('nudge', nudgeFor > 0 && nudgeFor % 12 < 7);
  }
  $('coachNext').onclick = nextLesson;
  $('coachQuit').onclick = () => endTutorial(false);
  $('coach').addEventListener('click', (e) => { if (e.target.closest('button')) audio.play('click'); });
  $('learn').onclick = startTutorial;

  // ---- menu wiring -------------------------------------------------------
  $('start').onclick = () => show('modes');
  $('toOptions').onclick = openOptions('title');
  $('exit').onclick = () => { if (globalThis.desktop) globalThis.desktop.exit(); else show('bye'); };
  for (const b of all('[data-mode]')) b.onclick = () => { kind = b.dataset.mode; choose('hero'); };
  $('quickPlay').onclick = () => show('quickMenu');
  $('adventure').onclick = () => { if (load('campaign', null)) show('adventureMenu'); else { kind = 'campaign'; choose('hero'); } };
  $('resumeCampaign').onclick = () => { campaign = load('campaign', null); ladder(); };
  for (const b of all('[data-back]')) b.onclick = back;
  for (const b of all('[data-level]')) b.onclick = () => { level = b.dataset.level; save('level', level); paintChoice(); };
  $('resume').onclick = togglePause;
  $('pauseOptions').onclick = openOptions('pause');
  $('pausePowers').onclick = openPowers('pause');
  $('toPowers').onclick = openPowers('modes');
  $('quit').onclick = () => (kind === 'campaign' ? ladder() : toTitle());
  $('panel').addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('#cast')) audio.play('click'); });

  // Move focus to the nearest control in a direction.
  function go(dx, dy) {
    const list = [...$('panel').querySelectorAll('button,input')].filter((b) => b.offsetParent), from = document.activeElement;
    if (!list.includes(from)) return list[0]?.focus();
    if (from.type === 'range' && dx) { from.value = +from.value + dx; from.oninput(); from.onchange(); return; }
    const c = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = c(from);
    let best = null, score = Infinity;
    for (const el of list) {
      const [a, b] = c(el), along = (a - x) * dx + (b - y) * dy, off = Math.abs((a - x) * dy) + Math.abs((b - y) * dx);
      if (el !== from && along > 4 && along + off * 2.5 < score) { score = along + off * 2.5; best = el; }
    }
    best?.focus(); best?.scrollIntoView({ block: 'nearest' });
  }
  addEventListener('keydown', (e) => {
    if (app.mode === 'splash') { if (!e.repeat) skip(); return e.preventDefault(); }
    if (app.mode === 'tutorial') {
      if (e.code === 'Escape') return endTutorial(false);
      if (!e.repeat && lesson.paused && (e.code === 'Enter' || ['SWAP', 'POWER', 'ROTATE'].some((a) => input.is(a, e.code)))) { e.preventDefault(); nextLesson(); }
      return;
    }
    const typing = e.target.tagName === 'INPUT' && e.target.type !== 'range';
    if (!typing && !e.repeat && input.is('PAUSE', e.code) && (app.mode === 'play' || (app.mode === 'pause' && app.screen === 'pause'))) { e.preventDefault(); return togglePause(); }
    if ($('panel').hidden) return;
    if (e.code === 'Escape') return back();
    const d = { ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowUp: [0, -1], KeyD: [1, 0], KeyS: [0, 1], KeyA: [-1, 0], KeyW: [0, -1] }[e.code];
    if (!d || (typing && (d[0] || e.code.startsWith('Key'))) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); go(...d);
  });
  const skip = () => { if (splash && performance.now() - splash.at > 500) beginBattle(); };
  $('view').addEventListener('pointerdown', () => { if (app.mode === 'splash') skip(); });
  for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => audio.unlock(), true);
  const away = () => { if (app.mode === 'play') togglePause(); };
  addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  addEventListener('gamepadconnected', () => { input.readPad(); if (app.screen === 'options' && !listening) paintKeys(document.activeElement?.dataset?.key); });
  addEventListener('gamepaddisconnected', () => { if (device === 'pad') away(); });
  // Menus always use the bottom button to choose and the right one to go back, whatever the game buttons are.
  function padMenus() {
    const { fresh, move, any } = input.padPressed(), hit = (i) => i !== null && fresh >> i & 1;
    if (any) using('pad');
    if (!fresh && !move) return;
    audio.unlock();
    if (listening) {
      if (!fresh) return;
      const { action, slot } = listening; listening = null;
      if (tab === 'pad') { input.bindPad(action, 31 - Math.clz32(fresh)); save('pad', input.pad); }
      return paintKeys(action + slot);
    }
    if (app.mode === 'splash') return fresh ? skip() : undefined;
    if (app.mode === 'tutorial') { if (hit(input.pad.PAUSE)) endTutorial(false); else if (hit(0) || hit(input.pad.SWAP)) nextLesson(); return; }
    if (hit(input.pad.PAUSE) && (app.mode === 'play' || app.screen === 'pause')) return togglePause();
    if ($('panel').hidden) return;
    if (app.screen === 'result' && performance.now() - shownAt < 600) return; // still mashing from the match
    if (move & BTN.LEFT) go(-1, 0); if (move & BTN.RIGHT) go(1, 0); if (move & BTN.UP) go(0, -1); if (move & BTN.DOWN) go(0, 1);
    if (hit(0)) document.activeElement?.click(); else if (hit(1)) back();
  }

  // ---- the loop ----------------------------------------------------------
  function sounds(m) {
    soundEvents(audio, m, app.side, app.chars);
    if (m.tick < COUNTDOWN_TICKS && m.tick % (COUNTDOWN_TICKS / 3) === 1) audio.play('count');
    if (m.tick === COUNTDOWN_TICKS) audio.play('go');
    if (m.winner !== null) { audio.setSong(null); audio.play(m.winner === app.side ? 'win' : 'lose'); const w = m.winner; if (typeof w === 'number') setTimeout(() => audio.voice(app.chars[w], { big: true, vol: 0.8 }), 950); return; } // the winner calls out after the jingle
    if (m.tick <= COUNTDOWN_TICKS) return;
    // Panic music while your stack is near the top, with a short tail so it does not flicker.
    dangerFor = m.boards[app.side].danger || m.boards[app.side].surge ? 90 : Math.max(0, dangerFor - 1);
    const home = who(view.stage.home);
    audio.setSong(dangerFor ? 'danger' : home === BOSS ? 'boss' : 'play', home === BOSS ? 0 : home.key);
  }
  function tick() {
    const m = app.match;
    if (app.mode === 'online') {
      const before = m.tick;
      online?.session.step(input.bits());
      if (m.tick === before && m.winner === null) return; // waiting for the other player
    } else if (app.mode === 'play') m.step(...app.bots.map((b, i) => (b ? b.update(m.boards[i]) : held())));
    else if (app.mode === 'tutorial') {
      if (lesson.paused) return; // time stands still while the coach talks
      const at = m.tick; lesson.tick(input.bits());
      if (lesson.nudge) { nudgeFor = 40; audio.power('stuck'); }
      if (m.tick === at) return;
    } else return;
    view.collect(m); tally();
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
      if (t > 4) beginBattle();
    } else if (app.screen === 'powers') art.wall();
    else if (app.match && ['play', 'pause', 'online', 'over', 'tutorial'].includes(app.mode)) { view.draw(app.match, app); if (lesson) drawCoach(now); }
    else if (['title', 'modes', 'quickMenu', 'adventureMenu', 'bye', 'options'].includes(app.screen)) art.title(['title', 'modes', 'quickMenu', 'adventureMenu'].includes(app.screen));
    else if (app.screen === 'ladder') walk(now);
    else art.home(app.screen === 'select' ? chosen() : hero);
    if (!splash) audio.update();
    if (overAt && now - overAt > 1500 && (app.mode === 'play' || (app.mode === 'online' && serverResult))) { overAt = 0; result(); }
  }

  toTitle();
  document.fonts?.load('20px "Jersey 20"').catch(() => {});
  requestAnimationFrame(frame);
  return app;
}
