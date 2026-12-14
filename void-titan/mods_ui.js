// BossRipperPro Community Game Builder - the MODS screen and the MOD CHAT, in the game page.
//
// WHAT IT SHOWS
//   the list: BUILT-IN examples (mod_examples.js), YOURS (made in the chat or opened from a link, kept in this browser), SHARED
//   (the newest mods everyone shared, from the mod relay), each with what it changes (mods.js summarizeMod);
//   the selected mod: PLAY SOLO, PLAY IN A ROOM (friends who join play it too), SHARE (a ?mod=<id> link), EDIT IN CHAT, DELETE;
//   the MOD CHAT: the player types what they want, the relay asks Claude, the mod that comes back is checked HERE again with the
//   game's own validateMod, summarized, and can be played at once, saved, or changed by typing more.
//
// WHAT IT TALKS TO
// The mod relay (mods-relay/, a Cloudflare Worker that holds the Claude key and the shared mods). Its address is the page's
// <meta name="mods-relay" content="https://...">. An empty one means the builder is not switched on yet, and the chat says so
// instead of pretending. A page served from this machine may name a local relay with ?relay=http://127.0.0.1:<port> (for the lab).
//
// NOTHING IS FAKED
// Every state is said in words: no relay, relay not switched on, over a cap, Claude declined, a mod that failed the checks (with each
// reason), a shared mod that is missing or no longer passes. No mod is ever made up here: the chat shows what Claude wrote or why
// there is none.
//
// CLASSES  ModRelay (the five calls) - ModShelf (the player's own mods in localStorage) - createModsUI (the screen and the chat)
// Use case: MODS.md "a player makes a mod by chatting", "a player shares a mod", "a player plays a shared mod".
import {validateMod, summarizeMod, compileMod} from './mods.js';
import {EXAMPLES} from './mod_examples.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const LOCAL_HOSTS = ['127.0.0.1', 'localhost'];

/* ------------------------------------------------------------------------------------------------------ ModRelay */
export class ModRelay {
  /* Every outcome is {ok:true, ...} or {ok:false, say, errors?} where say is a sentence for the screen. */
  constructor(base) { this.base = base ? base.replace(/\/+$/, '') : ''; }
  static fromPage() {
    const q = new URLSearchParams(location.search).get('relay');
    if (q && LOCAL_HOSTS.includes(location.hostname) && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(q)) return new ModRelay(q);
    if (navigator.webdriver) return new ModRelay('');   // automation never calls the live relay (the lobby's netMode rule)
    const m = document.querySelector('meta[name="mods-relay"]');
    return new ModRelay(m ? m.content.trim() : '');
  }
  async call(path, init) {
    if (!this.base) return {ok: false, kind: 'no_relay', say: 'Shared mods are not available right now. Built-in and saved mods still play.'};
    let res;
    try { res = await fetch(this.base + path, init); } catch (e) { return {ok: false, say: 'The mod relay could not be reached: ' + e.message + '.'}; }
    let body;
    try { body = await res.json(); } catch (e) { return {ok: false, say: 'The mod relay answered ' + res.status + ' with something that is not JSON.'}; }
    if (!body || typeof body.ok !== 'boolean') return {ok: false, say: 'The mod relay answered ' + res.status + ' without saying whether it worked.'};
    if (!body.ok && !body.say) return {ok: false, say: 'The mod relay refused (' + res.status + ') without a reason.'};
    return body;
  }
  post(path, body) { return this.call(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}); }
  health() { return this.call('/health', {method: 'GET'}); }
  make(prompt, base) { return this.post('/make', base ? {prompt, base} : {prompt}); }
  share(mod) { return this.post('/share', {mod}); }
  get(id) { return this.call('/mod/' + encodeURIComponent(id), {method: 'GET'}); }
  list() { return this.call('/mods', {method: 'GET'}); }
}

/* ------------------------------------------------------------------------------------------------------ ModShelf */
/* The player's own mods: [{id, mod, saved, sharedId?}] under one localStorage key. Each is checked again when read; one that no longer
   passes (an older format, a hand edit) is listed as broken with its reasons, never silently dropped. If storage is blocked, saving
   says so. */
export class ModShelf {
  constructor(key = 'brp_mods_v1') { this.key = key; }
  read() {
    let raw;
    try { raw = localStorage.getItem(this.key); } catch (e) { return {items: [], broken: [], why: 'This browser blocks saved data, so mods cannot be kept here: ' + e.message}; }
    if (!raw) return {items: [], broken: []};
    let list;
    try { list = JSON.parse(raw); } catch (e) { return {items: [], broken: [], why: 'The saved mods could not be read (' + e.message + ').'}; }
    const items = [], broken = [];
    for (const it of Array.isArray(list) ? list : []) {
      const v = it && validateMod(it.mod);
      if (v && v.ok) items.push({...it, mod: v.mod}); else broken.push({id: it && it.id, name: it && it.mod && it.mod.name, errors: v ? v.errors : ['not a saved mod']});
    }
    return {items, broken};
  }
  write(items) {
    try { localStorage.setItem(this.key, JSON.stringify(items)); return {ok: true}; } catch (e) { return {ok: false, say: 'Could not save in this browser: ' + e.message}; }
  }
  save(mod, extra = {}) {
    const {items} = this.read(), id = extra.id || 'my-' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    const i = items.findIndex((x) => x.id === id), entry = {id, mod, saved: Date.now(), ...extra, ...(i >= 0 ? {sharedId: extra.sharedId || items[i].sharedId} : {})};
    if (i >= 0) items[i] = entry; else items.unshift(entry);
    const w = this.write(items);
    return w.ok ? {ok: true, entry} : w;
  }
  remove(id) { const {items} = this.read(); return this.write(items.filter((x) => x.id !== id)); }
}

/* ------------------------------------------------------------------------------------------------------ the screen */
export function createModsUI({show, playSolo, playRoom, onBack}) {
  const $ = (s) => document.querySelector(s);
  const relay = ModRelay.fromPage(), shelf = new ModShelf();
  const card = $('#mods'), listEl = $('#modList'), sideEl = $('#modSide');
  // aaa-dev-speak: with no relay address the page offers no chat, no sharing and no shared list
  const online = !!relay.base; $('#mChatTop').hidden = !online;
  if (!online) $('#bMods').textContent = 'COMMUNITY BUILDER: MODS';
  let shared = {state: 'idle', mods: [], say: '', shown: 0, total: 0};
  let linked = null;                 // a mod opened from a ?mod= link: {id, mod} or {id, say}
  let sel = null;                    // {src:'ex'|'mine'|'shared'|'link', id}
  let pane = 'detail';               // 'detail' | 'chat'
  const chat = {turns: [], busy: false, mod: null};   // turns: {who:'you'|'claude'|'error', text, mod?, errors?}

  const entries = () => {
    const mine = shelf.read();
    return {
      ex: EXAMPLES.map((e) => ({src: 'ex', id: e.id, mod: e.mod})),
      mine: mine.items.map((x) => ({src: 'mine', id: x.id, mod: x.mod, sharedId: x.sharedId})), broken: mine.broken, why: mine.why,
      shared: shared.mods.map((m) => ({src: 'shared', id: m.id, meta: m, mod: m.mod || null, bad: m.bad || null, sharedId: m.id})),
    };
  };
  const find = (s) => {
    if (!s) return null;
    const E = entries();
    if (s.src === 'link') return linked && linked.mod ? {src: 'link', id: linked.id, mod: linked.mod, sharedId: linked.id} : null;
    return (E[s.src] || []).find((x) => x.id === s.id) || null;
  };

  function row(e, name, sub) {
    const on = sel && sel.src === e.src && sel.id === e.id;
    return `<button class="mrow${on ? ' sel' : ''}" data-src="${e.src}" data-id="${esc(e.id)}"><b>${esc(name)}</b><small>${esc(sub)}</small></button>`;
  }
  function renderList() {
    const E = entries(), L = [];
    if (linked) L.push('<h4>FROM YOUR LINK</h4>', linked.mod ? row({src: 'link', id: linked.id}, linked.mod.name, linked.mod.author ? 'by ' + linked.mod.author : 'shared mod ' + linked.id) : `<p class="merr">${esc(linked.say)}</p>`);
    L.push('<h4>BUILT-IN</h4>', ...E.ex.map((e) => row(e, e.mod.name, e.mod.description || '')));
    L.push('<h4>YOURS</h4>');
    if (E.why) L.push(`<p class="merr">${esc(E.why)}</p>`);
    if (!E.mine.length && !E.why) L.push(`<p class="mnote">None yet.${online ? ' Make one in the MOD CHAT.' : ''}</p>`);
    L.push(...E.mine.map((e) => row(e, e.mod.name, e.sharedId ? 'shared as ' + e.sharedId : 'only in this browser')));
    for (const b of E.broken) L.push(`<p class="merr">A saved mod${b.name ? ' "' + esc(b.name) + '"' : ''} no longer passes the checks: ${esc(b.errors.slice(0, 2).join('; '))}</p>`);
    if (online) L.push('<h4>SHARED BY PLAYERS</h4>');
    if (!online) { listEl.innerHTML = L.join(''); return; }
    if (shared.state === 'loading') L.push('<p class="mnote">Loading the shared mods…</p>');
    else if (shared.state === 'error') L.push(`<p class="merr">${esc(shared.say)}</p>`);
    else if (shared.state === 'ok') {
      if (!shared.mods.length) L.push('<p class="mnote">No one has shared a mod yet.</p>');
      L.push(...E.shared.map((e) => row(e, e.meta.name, (e.meta.author ? 'by ' + e.meta.author + ' · ' : '') + e.id)));
      if (shared.total > shared.shown) L.push(`<p class="mnote">Showing the newest ${shared.shown} of ${shared.total}. Open any other with its link.</p>`);
    }
    listEl.innerHTML = L.join('');
  }

  function renderDetail() {
    const e = find(sel);
    if (!e) { sideEl.innerHTML = online ? '<p class="mnote">Pick a mod on the left, or make a new one in the MOD CHAT.</p><div class="row"><button class="go" id="mChat">MOD CHAT</button></div>' : '<p class="mnote">Pick a mod on the left.</p>'; return; }
    if (e.src === 'shared' && !e.mod) {
      if (e.bad) { sideEl.innerHTML = `<h3>${esc(e.meta.name)}</h3><p class="merr">This shared mod cannot be played here: ${esc(e.bad.slice(0, 3).join('; '))}</p>`; return; }
      sideEl.innerHTML = `<h3>${esc(e.meta.name)}</h3><p class="mnote">Loading…</p>`; loadShared(e.id); return;
    }
    const m = e.mod, lines = summarizeMod(m);
    sideEl.innerHTML = `<h3>${esc(m.name)}</h3>${m.author ? `<div class="mby">by ${esc(m.author)}</div>` : ''}<p>${esc(m.description || '')}</p>
      <ul class="msum">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
      <div class="row mbtns"><button class="go" id="mSolo">PLAY SOLO</button><button id="mRoom">PLAY IN A ROOM</button></div>
      <div class="row mbtns">${online || e.sharedId ? `<button id="mShare">${e.sharedId ? 'COPY LINK' : 'SHARE'}</button>` : ''}${online ? '<button id="mEdit">EDIT IN CHAT</button>' : ''}${e.src === 'mine' ? '<button id="mDel">DELETE</button>' : ''}${e.src !== 'mine' ? '<button id="mKeep">SAVE TO YOURS</button>' : ''}</div>
      <p class="mnote" id="mMsg"></p>`;
  }
  const say = (t, bad) => { const el = $('#mMsg'); if (el) { el.textContent = t; el.className = bad ? 'merr' : 'mnote'; } };

  function renderChat() {
    const T = chat.turns.map((t) => {
      if (t.who === 'you') return `<div class="cy">${esc(t.text)}</div>`;
      if (t.who === 'error') return `<div class="ce">${esc(t.text)}${t.errors ? '<ul>' + t.errors.slice(0, 8).map((x) => '<li>' + esc(x) + '</li>').join('') + (t.errors.length > 8 ? '<li>… ' + (t.errors.length - 8) + ' more</li>' : '') + '</ul>' : ''}</div>`;
      return `<div class="cc"><b>${esc(t.mod.name)}</b><p>${esc(t.mod.description || '')}</p><ul class="msum">${summarizeMod(t.mod).map((l) => '<li>' + esc(l) + '</li>').join('')}</ul>${t.tries > 1 ? '<small>Claude fixed its first try after the game\'s checks refused it.</small>' : ''}</div>`;
    }).join('');
    sideEl.innerHTML = `<h3>MOD CHAT</h3><p class="mnote">Say what you want to play: "low gravity boss rush with double minions", "Frost gets Storm's Sky Bolt", "the Knight on a staircase stage". Claude writes the mod; the game checks it before you can play it.</p>
      <div id="chatLog">${T || '<p class="mnote">' + (chat.mod ? 'Editing "' + esc(chat.mod.name) + '". Say what to change.' : 'Nothing yet.') + '</p>'}</div>
      ${chat.busy ? '<p class="mnote" id="chatBusy">Claude is writing the mod… (this can take up to a minute)</p>' : ''}
      ${chat.mod ? `<p class="mnote">Ready to play: <b>${esc(chat.mod.name)}</b></p><div class="row mbtns"><button class="go" id="cSolo">PLAY SOLO</button><button id="cRoom">PLAY IN A ROOM</button><button id="cSave">SAVE</button></div>` : ''}
      <div class="row chatin"><input id="chatText" maxlength="600" placeholder="Describe your mod…" autocomplete="off"${chat.busy ? ' disabled' : ''}><button class="go" id="chatSend"${chat.busy ? ' disabled' : ''}>${chat.mod ? 'CHANGE IT' : 'MAKE IT'}</button></div>
      <div class="row"><button id="chatNew">NEW CHAT</button><button id="chatClose" data-back>BACK TO MODS</button></div><p class="mnote" id="mMsg"></p>`;
    const log = $('#chatLog'); if (log) log.scrollTop = log.scrollHeight;
    const inp = $('#chatText'); if (inp && !chat.busy) inp.focus({preventScroll: true});
  }
  function render() { renderList(); if (pane === 'chat') renderChat(); else renderDetail(); }

  async function send() {
    const inp = $('#chatText'), text = inp ? inp.value.trim() : '';
    if (!text || chat.busy) return;
    chat.turns.push({who: 'you', text}); chat.busy = true; renderChat();
    const r = await relay.make(text, chat.mod);
    chat.busy = false;
    if (r.ok) {
      const v = validateMod(r.mod);   // checked again here: the page trusts the format, not the relay
      if (v.ok) { chat.mod = v.mod; chat.turns.push({who: 'claude', mod: v.mod, tries: r.tries}); }
      else chat.turns.push({who: 'error', text: 'The relay sent a mod this game refuses:', errors: v.errors});
    } else chat.turns.push({who: 'error', text: r.say, errors: r.errors});
    renderChat();
  }

  async function loadShared(id) {
    const r = await relay.get(id);
    const m = shared.mods.find((x) => x.id === id);
    if (!m) return;
    if (!r.ok) m.bad = [r.say];
    else { const v = validateMod(r.mod); if (v.ok) m.mod = v.mod; else m.bad = v.errors; }
    if (sel && sel.src === 'shared' && sel.id === id && pane === 'detail') renderDetail();
  }
  async function loadList() {
    shared = {...shared, state: 'loading'}; renderList();
    const r = await relay.list();
    shared = r.ok ? {state: 'ok', mods: r.mods.map((m) => ({...m})), shown: r.shown, total: r.total} : {state: 'error', mods: [], say: r.say};
    renderList();
  }
  const modOf = (e) => e.mod || null;

  async function doShare(e) {
    const m = modOf(e);
    if (e.sharedId) return copyLink(e.sharedId);
    say('Sharing…');
    const r = await relay.share(m);
    if (!r.ok) { say(r.say + (r.errors ? ' ' + r.errors.slice(0, 3).join('; ') : ''), true); return; }
    if (e.src === 'mine') shelf.save(m, {id: e.id, sharedId: r.id});
    else { const s = shelf.save(m, {sharedId: r.id}); if (s.ok) sel = {src: 'mine', id: s.entry.id}; }
    render(); copyLink(r.id);
  }
  async function copyLink(id) {
    const url = location.origin + location.pathname + '?mod=' + id;
    try { await navigator.clipboard.writeText(url); say('Link copied: ' + url); } catch (_) { say('Share this link: ' + url); }
  }
  const entryFor = (m, id) => ({mod: m, id, cpus: compileMod(m).r.cpuAllies});

  listEl.addEventListener('click', (ev) => {
    const b = ev.target.closest('.mrow'); if (!b) return;
    sel = {src: b.dataset.src, id: b.dataset.id}; pane = 'detail'; render();
  });
  sideEl.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    const e = find(sel), m = e && modOf(e);
    if (b.id === 'mChat' || b.id === 'mEdit') { if (b.id === 'mEdit' && m) { chat.mod = m; chat.turns = []; } pane = 'chat'; render(); }
    else if (b.id === 'mSolo' && m) playSolo(entryFor(m, e.sharedId || e.id));
    else if (b.id === 'mRoom' && m) playRoom(entryFor(m, e.sharedId || e.id));
    else if (b.id === 'mShare' && m) doShare(e);
    else if (b.id === 'mDel' && e) { const w = shelf.remove(e.id); if (!w.ok) { say(w.say, true); return; } sel = null; render(); }
    else if (b.id === 'mKeep' && m) { const s = shelf.save(m, e.sharedId ? {sharedId: e.sharedId} : {}); if (!s.ok) { say(s.say, true); return; } sel = {src: 'mine', id: s.entry.id}; render(); }
    else if (b.id === 'chatSend') send();
    else if (b.id === 'chatNew') { chat.turns = []; chat.mod = null; renderChat(); }
    else if (b.id === 'chatClose') { pane = 'detail'; render(); }
    else if (b.id === 'cSolo' && chat.mod) playSolo(entryFor(chat.mod, null));
    else if (b.id === 'cRoom' && chat.mod) playRoom(entryFor(chat.mod, null));
    else if (b.id === 'cSave' && chat.mod) { const s = shelf.save(chat.mod); if (!s.ok) { say(s.say, true); return; } sel = {src: 'mine', id: s.entry.id}; renderList(); say('Saved to YOURS as "' + chat.mod.name + '".'); }
  });
  sideEl.addEventListener('keydown', (ev) => { if (ev.target.id === 'chatText' && ev.key === 'Enter') { ev.preventDefault(); send(); } });
  $('#mBack').onclick = () => onBack();
  $('#mChatTop').onclick = () => { pane = 'chat'; render(); };
  addEventListener('keydown', (ev) => { if (!card.hidden && ev.key === 'Escape' && ev.target.tagName !== 'INPUT') { ev.preventDefault(); if (pane === 'chat') { pane = 'detail'; render(); } else onBack(); } });

  /* a shared mod opened from its link: ?mod=<id> */
  async function openLink(id) {
    linked = {id, say: 'Loading the shared mod ' + id + '…'}; sel = null; open();
    const r = await relay.get(id);
    if (!r.ok) linked = {id, say: 'The shared mod ' + id + ' could not be opened: ' + r.say};
    else { const v = validateMod(r.mod); linked = v.ok ? {id, mod: v.mod} : {id, say: 'The shared mod ' + id + ' does not pass this game\'s checks: ' + v.errors.slice(0, 3).join('; ')}; }
    if (linked.mod) sel = {src: 'link', id};
    render();
  }
  function open(toChat = false) { pane = toChat ? 'chat' : 'detail'; show('#mods'); render(); if (shared.state === 'idle' || shared.state === 'error') loadList(); }
  const q = new URLSearchParams(location.search).get('mod');
  return {open, openLink, pendingLink: q, relay, shelf, get state() { return {sel, pane, chat, shared, linked}; }};
}
