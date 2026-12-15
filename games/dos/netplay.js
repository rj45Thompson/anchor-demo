// 2-4 player Doom over DOSBox's IPX tunnel: HOST or JOIN by room code, then the shareware's own IPXSETUP.EXE runs,
// unchanged. Packets go through the relay in relay/worker.js. SPDX-License-Identifier: GPL-2.0-or-later

// Set this to the deployed relay (wss://classics-ipx.<account>.workers.dev). While it is empty the published page shows no netplay.
const PUBLIC_RELAY = 'wss://classics-ipx.tami-play.workers.dev';
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const RELAY = LOCAL ? new URLSearchParams(location.search).get('relay') || 'ws://127.0.0.1:8787' : PUBLIC_RELAY;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// ui = {intro, playBtn, boot(net)} from player.js
export function netplay(ui) {
  if (!RELAY) return;
  const make = (tag, attrs, text = '') => { const e = document.createElement(tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.textContent = text; return e; };
  const btn = 'padding:8px 14px', field = 'font:800 15px system-ui;padding:6px;border-radius:8px;text-align:center;text-transform:uppercase;width:9ch';
  const host = make('button', {type: 'button', id: 'host', style: btn}, 'HOST');
  const mode = make('select', {id: 'mode', style: 'padding:6px;border-radius:8px'});
  mode.append(make('option', {value: 'coop'}, 'Co-op'), make('option', {value: 'deathmatch'}, 'Deathmatch'));
  const code = make('input', {id: 'code', maxlength: '5', placeholder: 'CODE', autocomplete: 'off', style: field});
  const join = make('button', {type: 'button', id: 'join', style: btn}, 'JOIN');
  const go = make('button', {type: 'button', id: 'go', style: btn, hidden: ''}, 'START GAME');
  const say = make('p', {id: 'netsay', 'aria-live': 'polite'}, '2 to 4 players: one hosts and shares the code.');
  const row = make('div', {id: 'netplay', style: 'display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center'});
  row.append(host, mode, code, join, go);
  ui.playBtn.after(row, say);
  // typing a code must not reach the game's key handlers
  code.addEventListener('keydown', (e) => e.stopPropagation());

  let ws = null, id = 0, players = 0, game = null, live = false;
  const inbox = [], count = {out: 0, got: 0};
  // what the emulator asks of its network (emulators "transport.net"): whole packets addressed by peer number
  const transport = {
    peerId: 0, connected: [],
    wait() {},
    recvBinary: () => inbox.shift() || null,
    sendBinary(data, to) {
      if (ws?.readyState === 1) {
        const out = new Uint8Array(data.length + 4);
        new DataView(out.buffer).setUint32(0, to, true);
        out.set(data, 4);
        ws.send(out);
        count.out++;
      }
      return data.length || 1;   // 0 would make the emulator retry for ever
    },
    disconnect() {},
  };

  const start = () => {
    if (live) return;
    live = true;
    const ipx = id === 1 ? 'IPXNET STARTSERVER' : 'IPXNET CONNECT 1';
    ui.boot({
      transport,
      conf: ['[ipx]', 'ipx=true'],
      exe: [ipx, 'IPXSETUP.EXE -nodes ' + game.n + (game.mode === 'deathmatch' ? ' -deathmatch -nomonsters' : '')].join('\n'),
      // the host's tunnel must be listening before the others connect
      started: (ci) => { if (id === 1) ci.events().onNetworkConnected(() => ws.send(JSON.stringify({t: 'up'}))); },
    }).catch((e) => { console.error(e); say.textContent = 'The game did not start: ' + e.message; });
  };

  function note(text) {
    say.textContent = text;
    if (!live) return;
    const n = document.getElementById('netnote') || document.body.appendChild(make('div', {id: 'netnote', style: 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:6;background:#120d2aee;border-radius:8px;padding:6px 12px;font-weight:800'}));
    n.textContent = text;
  }

  function open(room, hosting) {
    ws = new WebSocket(RELAY + '/room/' + room + (hosting ? '?host=1' : ''));
    ws.binaryType = 'arraybuffer';
    host.disabled = join.disabled = code.disabled = true;
    ui.playBtn.hidden = true;
    let refused = '';
    ws.onmessage = (e) => {
      if (typeof e.data !== 'string') {
        count.got++;
        if (inbox.length < 512) inbox.push({peerId: new DataView(e.data).getUint32(0, true), data: new Uint8Array(e.data.slice(4))});
        return;
      }
      const m = JSON.parse(e.data);
      if (m.t === 'welcome') { id = transport.peerId = m.id; code.value = room; if (id !== 1) { mode.hidden = true; note('Joined room ' + room + '. Waiting for the host to start.'); } }
      else if (m.t === 'players') { players = m.n; if (id === 1 && !game) { go.hidden = false; go.disabled = players < 2; note('Room code ' + room + ' · ' + players + ' of 4 players'); } }
      else if (m.t === 'go') { game = m; go.hidden = true; note('Starting ' + (m.mode === 'coop' ? 'co-op' : 'deathmatch') + ' for ' + m.n + '...'); if (id === 1) start(); }
      else if (m.t === 'up') start();
      else if (m.t === 'left') { if (game) note('Player ' + m.id + ' left the game.'); }
      else refused = {full: 'That room is full.', noroom: 'No open room with that code.', taken: 'That code is in use, press HOST again.'}[m.t] || '';
    };
    ws.onclose = () => {
      note(refused || (live ? 'The network game has ended (host left or connection lost). Reload to play again.' : 'Could not reach the room. Try again.'));
      if (live) return;
      id = players = 0; game = null;
      host.disabled = join.disabled = code.disabled = false;
      go.hidden = true; mode.hidden = false; ui.playBtn.hidden = false;
    };
  }

  host.addEventListener('click', () => open([...crypto.getRandomValues(new Uint8Array(5))].map((b) => LETTERS[b % 32]).join(''), true));
  join.addEventListener('click', () => {
    const room = code.value.trim().toUpperCase();
    if (/^[A-Z0-9]{5}$/.test(room)) open(room, false); else note('Type the 5-character code.');
  });
  go.addEventListener('click', () => ws.send(JSON.stringify({t: 'go', mode: mode.value})));
  window.__net = () => ({id, players, live, ...count});   // for the check in relay/test.mjs
}
