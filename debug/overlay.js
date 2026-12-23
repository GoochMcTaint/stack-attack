// DEBUG ONLY: on-screen buttons for testing on a phone, plus a few test tools.
// Nothing in src/ refers to this file. To remove debug for good, delete the debug/ folder.
import { BTN, RULES, TIMINGS, POWERS } from '../src/core/config.js';

const CSS = `
#dbg{position:absolute;inset:auto 0 0 0;height:0;z-index:5;font:700 14px/1 system-ui,sans-serif}
#dbg button{all:unset;position:absolute;box-sizing:border-box;display:grid;place-items:center;text-align:center;color:#fff;background:#12343acc;border:2px solid #ffffffaa;border-radius:16px;touch-action:none;-webkit-user-select:none;user-select:none;cursor:pointer}
#dbg button.on,#dbg button:active{background:#ef5a3c}
#dbg svg{width:24px;fill:#fff;pointer-events:none}
#dbg .tools{position:absolute;display:grid;gap:5px;padding:8px;background:#12343af2;border-radius:14px;width:190px}
#dbg .tools[hidden]{display:none}
#dbg .tools button{position:static;height:32px;border-radius:10px}
#dbg .tools output{color:#fff;font:13px/1.4 ui-monospace,monospace;white-space:pre}
`;
const arrow = (deg) => `<svg viewBox="0 0 24 24" style="transform:rotate(${deg}deg)"><path d="M12 4 21 19H3z"/></svg>`;

export function attachDebug(app) {
  const root = document.getElementById('game');
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = CSS;
  const ui = root.appendChild(document.createElement('div'));
  ui.id = 'dbg';

  // Game buttons feed the same Input object as the keyboard. Position is from the bottom corner.
  const K = 56;
  const pads = [
    ['Up', arrow(0), BTN.UP, 'left', 12 + K, 12 + K * 2, K, K], ['Left', arrow(-90), BTN.LEFT, 'left', 12, 12 + K, K, K],
    ['Right', arrow(90), BTN.RIGHT, 'left', 12 + K * 2, 12 + K, K, K], ['Down', arrow(180), BTN.DOWN, 'left', 12 + K, 12, K, K],
    ['Swap', 'Swap', BTN.SWAP, 'right', 12, 12, 84, 84], ['Rotate', 'Rotate', BTN.ROTATE, 'right', 104, 12, 68, 68],
    ['Power', 'Power', BTN.POWER, 'right', 104, 88, 68, 94], ['Raise', 'Raise', BTN.RAISE, 'right', 12, 104, 84, 60],
  ];
  const press = (el, down, up) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('on'); down(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => { el.classList.remove('on'); up?.(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  const make = (parent, name, html) => {
    const b = parent.appendChild(document.createElement('button'));
    b.type = 'button'; b.tabIndex = -1; b.innerHTML = html; b.setAttribute('aria-label', name); b.dataset.dbg = name;
    return b;
  };
  for (const [name, html, bit, side, x, y, w, h] of pads) {
    const b = make(ui, name, html);
    b.style.cssText = `${side}:${x}px;bottom:${y}px;width:${w}px;height:${h}px`;
    press(b, () => app.input.press('dbg:' + name, bit), () => app.input.release('dbg:' + name));
  }

  // Test tools (offline matches only).
  const tools = document.createElement('div');
  tools.className = 'tools'; tools.hidden = true;
  const small = (name, left, fn) => {
    const b = make(ui, name, name);
    b.style.cssText = `left:${left}px;bottom:${16 + K * 2}px;width:${K - 6}px;height:44px;font-size:13px`;
    press(b, fn);
  };
  small('Pause', 18 + K * 2, () => app.togglePause());
  small('Tools', 12, () => { tools.hidden = !tools.hidden; });
  ui.appendChild(tools);
  const offline = () => app.mode === 'play';
  const tool = (name, fn) => press(make(tools, name, name), () => offline() && fn());
  tool('Drop 8x2 on me', () => app.match.boards[app.side].receive(8, 2));
  tool('Drop 8x2 on CPU', () => app.match.boards[1].receive(8, 2));
  tool('Freeze or thaw CPU', () => {
    const bot = app.bots[1];
    if (Object.hasOwn(bot, 'update')) delete bot.update; else bot.update = () => 0;
  });
  let give = 0;
  tool('Give next power-up', () => { app.match.boards[app.side].held = give++ % POWERS.length; });
  tool('Hit me with next one', () => { const k = [0, 2, 3, 4, 5][give++ % 5]; app.match.boards[app.side].hitWith(k); });
  tool('Shove me 2 rows', () => app.match.boards[app.side].shove(2));
  tool('Win this match', () => { app.match.winner = app.side; });
  tool('Lose this match', () => { app.match.winner = 1 - app.side; });
  tool('Classic or quick clears', () => {
    RULES.timing = RULES.timing === 'classic' ? 'quick' : 'classic';
    for (const b of app.match.boards) b.T = TIMINGS[RULES.timing];
  });
  const out = tools.appendChild(document.createElement('output'));

  // Keep the boards clear of the buttons: below them in portrait, beside them in landscape.
  const place = () => {
    const wide = root.clientWidth > root.clientHeight;
    app.view.setInsets(wide ? { left: 188, right: 180, bottom: 0 } : { left: 0, right: 0, bottom: 188 });
    tools.style.cssText = wide ? 'left:8px;bottom:190px' : 'left:50%;margin-left:-95px;bottom:192px';
  };
  new ResizeObserver(place).observe(root);
  place();

  let frames = 0, since = performance.now();
  (function loop(now) {
    requestAnimationFrame(loop);
    ui.style.display = ['play', 'online', 'tutorial'].includes(app.mode) ? '' : 'none';
    frames++;
    if (!(now - since > 500)) return;
    if (!app.match) return;
    const b = app.match.boards[app.side];
    out.textContent = `${Math.round(frames * 1000 / (now - since))} fps  ${RULES.timing}\nseed ${app.match.seed}\nchain ${b.chain}  points ${b.points}`;
    frames = 0; since = now;
  })();
}
