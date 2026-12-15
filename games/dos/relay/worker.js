// IPX-over-WebSocket relay (Cloudflare Worker, one Durable Object per room code). It never reads the game's packets:
// player 1 (the host) runs DOSBox's own IPX tunnelling server, players 2-4 talk only to it.
//   text   player -> room : {t:'go', mode}   (host: the room is closed to newcomers)   {t:'up'} (host: IPX server is running)
//   text   room -> player : {t:'welcome',id} {t:'players',n} {t:'go',mode,n} {t:'up'} {t:'left',id} {t:'full'} {t:'noroom'} {t:'taken'}
//   binary both ways      : uint32 LE peer id (to whom / from whom) + the IPX packet
const MAX_PLAYERS = 4;
const MAX_PACKET = 1500;   // DOSBox's IPX buffer is 1424 bytes
const RATE = 600, BURST = 1200;   // messages a second from one player (Doom sends about 35 a second to each other player)
const MAX_LIFE = 4 * 3600e3;      // a room is closed after four hours
const MODES = ['coop', 'deathmatch'];
const ORIGINS = [/^https:\/\/rj45thompson\.github\.io$/, /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/];

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === '/health') return new Response('ok');
    const m = u.pathname.match(/^\/room\/([A-Z0-9]{5})$/);
    if (!m) return new Response('Doom netplay relay', {status: 404});
    if (!ORIGINS.some((r) => r.test(req.headers.get('Origin') || ''))) return new Response('forbidden origin', {status: 403});
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', {status: 426});
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};

export class Room {
  constructor() { this.players = new Map(); this.started = false; this.life = null; }

  async fetch(req) {
    const host = new URL(req.url).searchParams.has('host');
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const reply = () => new Response(null, {status: 101, webSocket: client});
    const refuse = (t) => { ws.send(JSON.stringify({t})); ws.close(1000, t); return reply(); };
    if (host && this.players.size) return refuse('taken');
    if (!host && (!this.players.has(1) || this.started)) return refuse('noroom');
    let id = 1;
    while (this.players.has(id)) id++;
    if (id > MAX_PLAYERS) return refuse('full');
    this.players.set(id, {ws, tokens: BURST, at: Date.now()});
    if (id === 1) this.life = setTimeout(() => this.end(), MAX_LIFE);
    ws.addEventListener('message', (e) => this.onMessage(id, ws, e.data));
    const gone = () => this.drop(id, ws);
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
    this.send(ws, {t: 'welcome', id});
    this.all({t: 'players', n: this.players.size});
    return reply();
  }

  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch {} }
  all(o) { for (const p of this.players.values()) this.send(p.ws, o); }

  onMessage(id, ws, data) {
    const p = this.players.get(id);
    if (!p || p.ws !== ws) return;
    const now = Date.now();
    p.tokens = Math.min(BURST, p.tokens + (now - p.at) * RATE / 1000);
    p.at = now;
    if (--p.tokens < 0) return this.kick(id, 'too many messages');
    if (typeof data !== 'string') {
      if (data.byteLength < 5 || data.byteLength > MAX_PACKET + 4) return this.kick(id, 'bad packet');
      const view = new DataView(data), to = view.getUint32(0, true), q = this.players.get(to);
      if (!q || to === id || (id !== 1 && to !== 1)) return;
      view.setUint32(0, id, true);
      try { q.ws.send(data); } catch {}
      return;
    }
    if (id !== 1 || data.length > 100) return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.t === 'go' && !this.started && this.players.size > 1 && MODES.includes(m.mode)) {
      this.started = true;
      this.all({t: 'go', mode: m.mode, n: this.players.size});
    } else if (m.t === 'up' && this.started) {
      for (const [i, q] of this.players) if (i !== 1) this.send(q.ws, {t: 'up'});
    }
  }

  kick(id, why) { const p = this.players.get(id); if (p) { try { p.ws.close(1008, why); } catch {} this.drop(id, p.ws); } }

  drop(id, ws) {
    if (this.players.get(id)?.ws !== ws) return;
    this.players.delete(id);
    if (id === 1) return this.end();   // the game's IPX server left with the host
    this.all({t: 'left', id});
    this.all({t: 'players', n: this.players.size});
  }

  end() {
    clearTimeout(this.life);
    for (const p of this.players.values()) try { p.ws.close(1000, 'room closed'); } catch {}
    this.players.clear();
    this.started = false;
  }
}
