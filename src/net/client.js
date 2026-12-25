import { LockstepSession } from './lockstep.js';
import { PROTOCOL } from './protocol.js';

// One player's link to the match server. Works in the browser, Electron and Node 22+.
// on: { welcome, lobbies(list), room(state, or null once it is closed), status(text), error(text), start(session, info), end(result), closed }
export class OnlineClient {
  constructor(url, { name, token, on, open = (u) => new WebSocket(u) }) {
    this.on = on;
    this.session = null;
    this.ws = open(url);
    this.ws.onopen = () => this.send({ t: 'hello', v: PROTOCOL, name, token });
    this.ws.onmessage = (e) => this.receive(JSON.parse(e.data));
    this.ws.onclose = () => this.on.closed?.();
    this.ws.onerror = () => {};
  }

  send(msg) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(msg)); }
  browse() { this.send({ t: 'browse' }); }
  // look: { char, wear, pic, rank }
  openLobby(look, open = true) { this.send({ t: 'open', open, look }); }
  join(code, look) { this.send({ t: 'join', code, look }); }
  update(look) { this.send({ t: 'look', look }); }
  ready(on) { this.send({ t: 'ready', on }); }
  queue(look) { this.send({ t: 'queue', look }); }
  leave() { this.send({ t: 'leave' }); }
  close() { this.on = {}; this.ws.close(); }

  receive(m) {
    switch (m.t) {
      case 'welcome': this.rating = m.rating; this.on.welcome?.(m); break;
      case 'lobbies': this.on.lobbies?.(m.list); break;
      case 'room': this.on.room?.(m.room); break;
      case 'error': this.on.error?.(m.text); break;
      case 'searching': this.on.status?.(`Looking for a player rated near ${m.rating} (within ${m.range})`); break;
      case 'start':
        this.session = new LockstepSession({ seed: m.seed, side: m.side, chars: m.chars, send: (x) => this.send(x) });
        this.on.start?.(this.session, m);
        break;
      case 'in': this.session?.remoteInput(m.f, m.b); break;
      case 'end': this.on.end?.(m); break;
    }
  }
}
