// The lobby greeter, Token: a small automated host at the arcade's door. It says hi once, helps a visitor pick a game in three taps
// (greeter-logic.js, all lines pre-written, no AI, no API key), walks them to the cabinet, and takes a short message for the developer.
//   - It says plainly that it is automated and that a message is not a live chat.
//   - It is never in the way: a small button, a panel that is dismissed with one tap or Esc and is not opened again by itself, and the
//     walking keys and the stick keep working while it is open. This device is greeted once; a device marked known (?known=1) never is.
//   - A message goes to the lobby-inbox relay (lobby-inbox/), which cleans it and keeps it 30 days. The visitor's text is only ever put on
//     screen with textContent, and nothing a visitor writes triggers anything.
import {NAME, HELLO, AUTOMATED, MESSAGE_NOTE, QUESTIONS, GAMES, pick, roomOf, ROOM_NAME, CAMERA_NOTE} from './greeter-logic.js';

export const INBOX_URL = 'https://lobby-inbox.tami-play.workers.dev/msg';
const KEY = 'arcade.greeter', KNOWN = 'arcade.known', SENT = 'arcade.greeter.sent';
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* a private window keeps nothing */ } },
};

/* a message to the relay -> {ok, say}. `live` false (a test browser) sends nothing and says so. */
export async function sendMessage(text, name, honey, {live, url = INBOX_URL, fetchFn = fetch} = {}) {
  if (!live) return {ok: false, say: 'This is a test browser, so nothing was sent.'};
  try {
    const res = await fetchFn(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({text, ...(name ? {name} : {}), website: honey || ''})});
    const j = await res.json().catch(() => null);
    if (j && j.ok) return {ok: true, say: 'Sent. Thank you! The developer will read it.'};
    return {ok: false, say: (j && typeof j.say === 'string' && j.say.slice(0, 200)) || 'The message box did not accept that. Try again later.'};
  } catch (e) { return {ok: false, say: 'The message box can not be reached right now. Try again later.'}; }
}

export function createGreeter({find, walk, title = (id) => id, note = () => {}, host = document.body, search = location.search, now = () => Date.now(), delay = 2400}) {
  const q = new URLSearchParams(search);
  if (q.get('known') === '1') store.set(KNOWN, '1'); else if (q.get('known') === '0') { try { localStorage.removeItem(KNOWN); } catch (e) { /* nothing to clear */ } }
  const known = store.get(KNOWN) === '1';
  const live = !navigator.webdriver || q.get('inbox') === 'live';
  const greeted = !!store.get(KEY) || !!store.get('arcade.last');   // seen before, or has played in the hall before

  const root = document.createElement('div'); root.id = 'greeter';
  root.innerHTML = '<button id="grTab" type="button" aria-haspopup="dialog" aria-expanded="false" aria-label="Open the automated greeter"><img src="../arcade/ui/token.svg" alt=""><span>ASK ' + NAME + '</span></button>'
    + '<section id="grPanel" role="dialog" aria-label="Automated greeter" hidden><div id="grHead"><img src="../arcade/ui/token.svg" alt=""><div><b>' + NAME + '</b><small>AUTOMATED GREETER</small></div>'
    + '<button id="grX" type="button" aria-label="Close the greeter">X</button></div><div id="grBody" aria-live="polite"></div></section>';
  host.appendChild(root);
  const $ = (s) => root.querySelector(s), tab = $('#grTab'), panel = $('#grPanel'), body = $('#grBody');
  if (known) tab.classList.add('known');
  let answers = {}, step = 0, timer = 0, sending = false;

  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn); else e.setAttribute(k, v); } for (const kid of kids) e.append(kid); return e; };   // text goes in as text nodes, never as markup
  const p = (t, c) => el('p', c ? {class: c} : {}, t);
  const btn = (label, fn, cls) => el('button', {type: 'button', ...(cls ? {class: cls} : {}), on: {click: fn}}, label);
  const show = (...nodes) => { body.replaceChildren(...nodes); panel.scrollTop = 0; };

  function open(first) {
    clearTimeout(timer); panel.hidden = false; tab.setAttribute('aria-expanded', 'true'); hello();
    if (first) { /* the first greeting: nothing is focused, so the walking keys keep working */ } else (body.querySelector('button') || panel).focus?.({preventScroll: true});
  }
  function close() { clearTimeout(timer); panel.hidden = true; tab.setAttribute('aria-expanded', 'false'); store.set(KEY, String(now())); tab.focus?.({preventScroll: true}); document.activeElement?.blur?.(); }
  function hello() {
    answers = {}; step = 0;
    show(p(HELLO), p(AUTOMATED, 'gsmall'), el('div', {class: 'gopts'}, btn('HELP ME PICK A GAME', () => ask(0), 'go'), btn('TELL THE DEVELOPER SOMETHING', compose), btn('NO THANKS', close)));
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
      nodes.push(el('div', {class: 'gpick'}, el('b', {}, title(x.id)), p(GAMES[x.id].line + (x.room !== 'hall' ? ' (It is in ' + ROOM_NAME[x.room] + '.)' : '')),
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
  function compose() {
    const text = el('input', {type: 'text', id: 'grText', maxlength: '300', autocomplete: 'off', 'aria-label': 'Your message', placeholder: 'Your message'});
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
      const r = await sendMessage(text.value, nick.value.trim(), honey.value, {live});
      sending = false; sendB.disabled = false; say.className = 'gsay' + (r.ok ? '' : ' bad'); say.textContent = r.say;
      if (r.ok) { store.set(SENT, [...used, now()].join(',')); text.value = ''; count.textContent = '0 / 300'; sendB.disabled = true; setTimeout(() => { sendB.disabled = false; }, 60000); }
    }
    show(p('Leave a message for the developer.', 'gq'), p(MESSAGE_NOTE), p(AUTOMATED, 'gsmall'),
      el('label', {for: 'grText'}, 'MESSAGE', count), text, el('label', {for: 'grNick'}, 'NICKNAME (OPTIONAL)'), nick, el('div', {class: 'gtrap', 'aria-hidden': 'true'}, el('label', {for: 'grWebsite'}, 'Leave this empty'), honey),
      say, el('div', {class: 'gopts row'}, sendB, btn('BACK', hello)));
    text.focus({preventScroll: true});
  }

  tab.addEventListener('click', () => (panel.hidden ? open(false) : close()));
  $('#grX').addEventListener('click', close);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { close(); e.stopImmediatePropagation(); } }, true);
  if (!known && !greeted) timer = setTimeout(() => { if (panel.hidden) { store.set(KEY, String(now())); panel.hidden = false; tab.setAttribute('aria-expanded', 'true'); hello(); } }, delay);
  return {open, close, get isOpen() { return !panel.hidden; }, root, known, greeted};
}
