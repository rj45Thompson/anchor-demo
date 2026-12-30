// The lobby greeter, Token: a small automated host at the arcade's door. It says hi once, helps a visitor pick a game in three taps
// (greeter-logic.js, all lines pre-written, no AI, no API key), walks them to the cabinet, and takes a short message for the developer.
//   - It says plainly that it is automated and that a message is not a live chat.
//   - It is never in the way: a small button. On the first visit of a device one short line stands by it for 5 seconds, or until the first
//     touch or key; after that the button is all there is. The panel opens only from the button, closes with one tap or Esc, and the walking
//     keys and the stick keep working while it is open. A device marked known (?known=1) never gets the line.
//   - A message goes to the lobby-inbox relay (lobby-inbox/), which cleans it and keeps it 30 days. The visitor's text is only ever put on
//     screen with textContent, and nothing a visitor writes triggers anything.
import {NAME, HELLO, FIRST_LINE, AUTOMATED, COMMENT_NOTE, THANKS, QUESTIONS, GAMES, pick, roomOf, ROOM_NAME, CAMERA_NOTE, AREA_NOTE} from './greeter-logic.js';

export const INBOX_URL = 'https://lobby-inbox.tami-play.workers.dev/msg', CHAT_URL = 'https://lobby-inbox.tami-play.workers.dev/chat';
const KEY = 'arcade.greeter', KNOWN = 'arcade.known', SENT = 'arcade.greeter.sent';
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* a private window keeps nothing */ } },
};

/* a message to the relay -> {ok, say}. `live` false (a test browser) sends nothing and says so. */
export async function sendMessage(text, name, honey, {game = '', dev = '', scr = '', live, url = INBOX_URL, fetchFn = fetch} = {}) {
  if (!live) return {ok: false, say: 'This is a test browser, so nothing was sent.'};
  try {
    const res = await fetchFn(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({text, ...(name ? {name} : {}), ...(game ? {game} : {}), ...(dev ? {dev} : {}), ...(scr ? {scr} : {}), website: honey || ''})});
    const j = await res.json().catch(() => null);
    if (j && j.ok) return {ok: true, say: THANKS};
    return {ok: false, say: (j && typeof j.say === 'string' && j.say.slice(0, 200)) || 'The message box did not accept that. Try again later.'};
  } catch (e) { return {ok: false, say: 'The message box can not be reached right now. Try again later.'}; }
}

/* one turn with the AI helper -> {mode:'ai', text, suggest} | {mode:'lines'} (anything wrong, a cap, switched off: the set lines, never an error) */
export async function askHelper(text, history, {live, url = CHAT_URL, fetchFn = fetch} = {}) {
  if (!live) return {mode: 'lines'};
  try {
    const res = await fetchFn(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({text, history})});
    const j = await res.json().catch(() => null);
    if (j && j.ok && j.mode === 'ai' && typeof j.text === 'string') return {mode: 'ai', text: j.text.slice(0, 400), suggest: Array.isArray(j.suggest) ? j.suggest.filter((x) => typeof x === 'string').slice(0, 3) : []};
  } catch (e) { /* fall through to the set lines */ }
  return {mode: 'lines'};
}
export async function helperOn({live, url = CHAT_URL, fetchFn = fetch} = {}) {
  if (!live) return false;
  try { const j = await (await fetchFn(url)).json(); return !!(j && j.ok && j.on === true); } catch (e) { return false; }
}

export function createGreeter({find, walk, title = (id) => id, games = [], coarse = false, note = () => {}, host = document.body, search = location.search, now = () => Date.now(), delay = 900, stay = 3000}) {
  const q = new URLSearchParams(search);
  if (q.get('known') === '1') store.set(KNOWN, '1'); else if (q.get('known') === '0') { try { localStorage.removeItem(KNOWN); } catch (e) { /* nothing to clear */ } }
  const known = store.get(KNOWN) === '1';
  const live = !navigator.webdriver || q.get('inbox') === 'live';

  const root = document.createElement('div'); root.id = 'greeter';
  root.innerHTML = '<button id="grTab" type="button" aria-haspopup="dialog" aria-expanded="false" aria-label="Open the Lobby Master, an automated helper"><img src="../arcade/ui/token.svg" alt=""><span>' + NAME + '</span></button>'
    + '<p id="grSay" role="status" hidden></p>'
    + '<section id="grPanel" role="dialog" aria-label="Lobby Master, an automated helper" hidden><div id="grHead"><img src="../arcade/ui/token.svg" alt=""><div><b>' + NAME + '</b><small>AUTOMATED HELPER</small></div>'
    + '<button id="grX" type="button" aria-label="Close the greeter">X</button></div><div id="grBody" aria-live="polite"></div></section>';
  host.appendChild(root);
  const $ = (s) => root.querySelector(s), tab = $('#grTab'), panel = $('#grPanel'), body = $('#grBody');
  if (known) tab.classList.add('known');
  let answers = {}, step = 0, timer = 0, sending = false, aiOn = false, turns = [];
  helperOn({live}).then((on) => { aiOn = on; if (on && !panel.hidden && body.querySelector('[data-hello]')) hello(); });

  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn); else e.setAttribute(k, v); } for (const kid of kids) e.append(kid); return e; };   // text goes in as text nodes, never as markup
  const p = (t, c) => el('p', c ? {class: c} : {}, t);
  const btn = (label, fn, cls) => el('button', {type: 'button', ...(cls ? {class: cls} : {}), on: {click: fn}}, label);
  const show = (...nodes) => { body.replaceChildren(...nodes); panel.scrollTop = 0; };

  function open() {
    hush(); panel.hidden = false; tab.setAttribute('aria-expanded', 'true'); hello();
    (body.querySelector('button') || panel).focus?.({preventScroll: true});
  }
  function close() { panel.hidden = true; tab.setAttribute('aria-expanded', 'false'); store.set(KEY, String(now())); tab.focus?.({preventScroll: true}); document.activeElement?.blur?.(); }
  function hello(lead) {
    answers = {}; step = 0;
    show(...(lead ? [p(lead, 'gnote')] : []), p(HELLO), el('div', {class: 'gopts row', 'data-hello': '1'}, btn('PICK ME A GAME', () => ask(0), 'go'), btn('SEND A COMMENT', compose), ...(aiOn ? [btn('CHAT WITH THE AI HELPER', () => helper(), 'go')] : [])));
  }
  function ask(i) {
    step = i; const Q = QUESTIONS[i];
    show(p('Question ' + (i + 1) + ' of ' + QUESTIONS.length, 'gsmall'), p(Q.ask, 'gq'),
      el('div', {class: 'gopts' + (Q.options.length > 2 ? ' row' : '')}, ...Q.options.map((o) => btn(o.label, () => { answers[Q.key] = o.v; i + 1 < QUESTIONS.length ? ask(i + 1) : result(); }))),
      el('div', {class: 'gopts'}, btn('BACK', () => (i ? ask(i - 1) : hello()))));
  }
  function result() {
    const picks = pick(answers, 3, (id) => !!find(roomOf(id) === 'hall' ? id : roomOf(id)));   // only games this room can walk to
    if (!picks.length) { show(p('I could not find a game to suggest. Open the GAMES list at the top to see them all.'), btn('BACK', () => ask(0))); return; }
    const first = picks[0], nodes = [p(first.note === 'crowd' ? 'Games like that here are for one player, so take turns. These fit best:' : first.note === 'mood' ? 'Nothing matches that exactly, so here are good ones to start with:' : 'Try one of these:', 'gnote')];
    for (const x of picks) {
      nodes.push(el('div', {class: 'gpick'}, el('b', {}, title(x.id)), p(GAMES[x.id].line + (x.room !== 'hall' ? ' (It is in ' + ROOM_NAME[x.room] + '.)' : AREA_NOTE(x.id))),
        btn(x.room === 'hall' ? 'TAKE ME THERE' : 'TAKE ME TO THE DOOR', () => go(x), 'go')));
    }
    if (picks.some((x) => x.room === 'cameraroom')) nodes.push(p(CAMERA_NOTE, 'gsmall'));
    nodes.push(el('div', {class: 'gopts'}, btn('START OVER', () => ask(0)), btn('CLOSE', close)));
    show(...nodes);
  }
  function go(x) {
    const s = find(x.room === 'hall' ? x.id : x.room);
    if (!s) return;
    close(); walk(s);
    note(x.room === 'hall' ? 'Walking to ' + s.cab.title + '...' : 'Walking to the door of ' + ROOM_NAME[x.room] + '...');
  }
  /* the AI helper's chat. It is labelled AI HELPER on every line, keeps no record, and the only way a message reaches the developer is the
     comment form, which shows the exact text before anything is sent. */
  function helper(note) {
    const log = el('div', {class: 'glog', role: 'log', 'aria-live': 'polite'});
    const line = (who, t) => log.append(el('div', {class: 'gline ' + who}, el('b', {}, who === 'me' ? 'YOU' : 'AI HELPER'), el('span', {}, t)));
    if (!turns.length) line('ai', "Hi, I'm the AI helper. Ask me about the arcade's games, how to play, or how to join friends.");
    for (const t of turns) line(t.role === 'user' ? 'me' : 'ai', t.content);
    const input = el('input', {type: 'text', id: 'grChat', maxlength: '200', autocomplete: 'off', 'aria-label': 'Ask the AI helper', placeholder: 'Ask about a game'});
    const picks = el('div', {class: 'gopts'}), sendB = btn('ASK', ask1, 'go');
    input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); if (e.key === 'Enter') { e.preventDefault(); ask1(); } });
    async function ask1() {
      const t = input.value.trim(); if (!t || sending) return;
      sending = true; sendB.disabled = true; input.value = ''; line('me', t); picks.replaceChildren(); log.scrollTop = log.scrollHeight;
      const r = await askHelper(t, turns, {live}); sending = false; sendB.disabled = false;
      if (r.mode !== 'ai') { aiOn = false; turns = []; hello('The AI helper is resting right now, so here are my set lines.'); return; }   // no error screen: the set lines
      turns.push({role: 'user', content: t}, {role: 'assistant', content: r.text}); turns = turns.slice(-6); line('ai', r.text); log.scrollTop = log.scrollHeight;
      for (const id of r.suggest) { const s = find(roomOf(id) === 'hall' ? id : roomOf(id)); if (s && GAMES[id]) picks.append(btn('TAKE ME TO ' + title(id), () => go({id, room: roomOf(id)}), 'go')); }
    }
    show(p('AI HELPER', 'gq'), p("An AI answers here, not a person. It can be wrong, and nothing you type here is kept.", 'gsmall'), log, picks, input, el('div', {class: 'gopts row'}, sendB, btn('SEND A COMMENT', compose), btn('BACK', () => hello())));
    input.focus({preventScroll: true});
  }
  function compose() {
    const last = store.get('arcade.last') || '', sel = el('select', {id: 'grGame', 'aria-label': 'Which game is it about?'}, el('option', {value: 'general'}, 'The arcade in general'), ...games.map((g) => el('option', {value: g.id}, g.title)));
    sel.value = games.some((g) => g.id === last) ? last : 'general';
    const text = el('input', {type: 'text', id: 'grText', maxlength: '300', autocomplete: 'off', 'aria-label': 'Your comment', placeholder: 'What could be better?'});
    const nick = el('input', {type: 'text', id: 'grNick', maxlength: '20', autocomplete: 'off', 'aria-label': 'Nickname (optional)', placeholder: 'Nickname (optional)'});
    const honey = el('input', {type: 'text', id: 'grWebsite', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true'});
    const count = el('span', {class: 'gcount'}, '0 / 300'), say = el('p', {class: 'gsay', role: 'status'}, '');
    const sendB = btn('SEND', send, 'go');
    for (const i of [text, nick, honey]) i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); if (e.key === 'Enter' && i !== honey) { e.preventDefault(); send(); } });
    text.addEventListener('input', () => { count.textContent = text.value.length + ' / 300'; });
    async function send() {
      if (sending) return;
      const used = (store.get(SENT) || '').split(',').filter((t) => now() - Number(t) < 86400000);
      if (used.length >= 5) { say.className = 'gsay bad'; say.textContent = 'You have sent enough messages for today. Thank you!'; return; }
      if (text.value.trim().length < 4) { say.className = 'gsay bad'; say.textContent = 'Say a little more: at least 4 characters.'; return; }
      sending = true; sendB.disabled = true; say.className = 'gsay'; say.textContent = 'Sending...';
      const r = await sendMessage(text.value, nick.value.trim(), honey.value, {live, game: sel.value === 'general' ? '' : sel.value, dev: coarse ? 'phone' : 'pc', scr: Math.round(innerWidth) + 'x' + Math.round(innerHeight)});
      sending = false; sendB.disabled = false; say.className = 'gsay' + (r.ok ? '' : ' bad'); say.textContent = r.say;
      if (r.ok) { store.set(SENT, [...used, now()].join(',')); text.value = ''; count.textContent = '0 / 300'; sendB.disabled = true; setTimeout(() => { sendB.disabled = false; }, 60000); }
    }
    show(p('What would you change?', 'gq'), p(COMMENT_NOTE), p(AUTOMATED, 'gsmall'),
      el('label', {for: 'grGame'}, 'WHICH GAME'), sel, el('label', {for: 'grText'}, 'YOUR COMMENT', count), text, el('label', {for: 'grNick'}, 'NICKNAME (OPTIONAL)'), nick, el('div', {class: 'gtrap', 'aria-hidden': 'true'}, el('label', {for: 'grWebsite'}, 'Leave this empty'), honey),
      say, el('div', {class: 'gopts row'}, sendB, btn('BACK', () => hello())));
    text.focus({preventScroll: true});
  }

  tab.addEventListener('click', () => (panel.hidden ? open() : close()));
  $('#grX').addEventListener('click', close);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { close(); e.stopImmediatePropagation(); } }, true);
  // the first visit's one line: text only, it takes no taps and no focus
  const line = $('#grSay'); let gone = false;
  function hush() { gone = true; clearTimeout(timer); line.hidden = true; for (const ev of ['pointerdown', 'keydown']) removeEventListener(ev, hush, true); }
  if (!known && !store.get(KEY)) {
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, hush, true);
    timer = setTimeout(() => { if (gone) return; store.set(KEY, String(now())); line.textContent = FIRST_LINE; line.hidden = false; timer = setTimeout(hush, stay); }, delay);
  }
  return {open, close, get isOpen() { return !panel.hidden; }, root, known};
}
