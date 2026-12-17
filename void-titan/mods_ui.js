// Community Game Builder - the BUILD WITH US screen (#mods) in the game page: SUGGEST a change, see YOUR SUGGESTIONS, FORK THE GAME,
// and play mods that are saved here or opened from a ?mod= link.
//
// WHAT IT SHOWS
//   SUGGEST: a box for an idea in plain words, with examples. The relay (mods-relay/, suggest.js) checks it, screens it and sends the
//   good ones to RJ. The player gets a ticket number; the game says "your suggestion #N is live" when RJ marks it live.
//   YOUR SUGGESTIONS: the tickets sent from this browser and where each one is.
//   FORK THE GAME: how to copy the whole game to your own GitHub account and release your own version.
//   YOURS / SHARED BY PLAYERS: mods saved here, opened from a link or shared by players (mods.js), still playable.
//   (RJ 2026-12-14: the five built-in example mods and the MOD CHAT are gone from this screen.)
//
// WHAT IT TALKS TO
// The relay (mods-relay/, a Cloudflare Worker). Its address is the page's <meta name="mods-relay" content="https://...">. An empty
// one means the box is not available, and the screen says so and points at the Discord instead. A page served from this machine may
// name a local relay with ?relay=http://127.0.0.1:<port> (for the lab).
//
// NOTHING IS FAKED: every state is said in words (no relay, over a cap, refused text with its reason, a ticket the relay does not know).
//
// CLASSES  ModRelay (the calls) - ModShelf (saved mods) - TicketShelf (sent suggestions) - createModsUI (the screen)
// Use case: MODS.md "UC-MOD4: a player suggests a change", "UC-MOD5: a player forks the game", "a player plays a shared mod".
import {validateMod, summarizeMod, compileMod} from './mods.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const LOCAL_HOSTS = ['127.0.0.1', 'localhost'];
export const DISCORD = 'https://discord.gg/uevjcfQDhF';   // the BossRipperPro Discord (RJ 2026-12-14), #ideas
export const FORK_URL = 'https://github.com/rj45Thompson/anchor-demo/fork';
export const EXAMPLE_IDEAS = ['Add a new arcade game where you stack falling crates', 'The jump animation is too slow', 'Give the Knight a shield throw',
  'A boss that splits in two at half health'];
export const STATUS_WORDS = {new: 'sent', review: 'with the team for review', approved: 'approved: being built', declined: 'not this time',
  dropped: 'not taken', live: 'LIVE in the game'};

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
    try { res = await fetch(this.base + path, init); } catch (e) { return {ok: false, say: 'Shared mods could not be reached. Check your connection and try again.'}; }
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
  suggest(text, name) { return this.post('/suggest', name ? {text, name} : {text}); }
  tickets(ids) { return this.call('/suggestions?ids=' + ids.join(','), {method: 'GET'}); }
}

/* ------------------------------------------------------------------------------------------------------ TicketShelf */
/* The suggestions sent from this browser: [{id, text, sent, status, told}] under one localStorage key. told = the player has already
   been shown that this ticket went live. */
export class TicketShelf {
  constructor(key = 'cgb_tickets_v1') { this.key = key; }
  read() { try { const l = JSON.parse(localStorage.getItem(this.key) || '[]'); return Array.isArray(l) ? l.filter((t) => t && Number.isInteger(t.id)) : []; } catch (_) { return []; } }
  write(list) { try { localStorage.setItem(this.key, JSON.stringify(list.slice(0, 50))); return true; } catch (_) { return false; } }
  add(t) { const l = this.read().filter((x) => x.id !== t.id); l.unshift(t); return this.write(l); }
  update(statuses) {
    const l = this.read(), fresh = [];
    for (const st of statuses) { const t = l.find((x) => x.id === st.id); if (!t) continue; t.status = st.status; if (st.status === 'live' && !t.told) { t.told = true; fresh.push(t); } }
    this.write(l);
    return fresh;
  }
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
  const relay = ModRelay.fromPage(), shelf = new ModShelf(), tickets = new TicketShelf();
  const card = $('#mods'), listEl = $('#modList'), sideEl = $('#modSide');
  const online = !!relay.base;
  let shared = {state: 'idle', mods: [], say: '', shown: 0, total: 0};
  let linked = null;                 // a mod opened from a ?mod= link: {id, mod} or {id, say}
  let sel = null;                    // {src:'mine'|'shared'|'link', id} or {src:'suggest'|'fork'|'ticket', id}
  const box = {busy: false, text: '', name: '', say: '', bad: false, sent: null};   // the SUGGEST pane

  const entries = () => {
    const mine = shelf.read();
    return {
      mine: mine.items.map((x) => ({src: 'mine', id: x.id, mod: x.mod, sharedId: x.sharedId})), broken: mine.broken, why: mine.why,
      shared: shared.mods.map((m) => ({src: 'shared', id: m.id, meta: m, mod: m.mod || null, bad: m.bad || null, sharedId: m.id})),
    };
  };
  const find = (s) => {
    if (!s || ['suggest', 'fork', 'ticket'].includes(s.src)) return null;
    const E = entries();
    if (s.src === 'link') return linked && linked.mod ? {src: 'link', id: linked.id, mod: linked.mod, sharedId: linked.id} : null;
    return (E[s.src] || []).find((x) => x.id === s.id) || null;
  };

  function row(e, name, sub, extra = '') {
    const on = sel && sel.src === e.src && String(sel.id) === String(e.id);
    return `<button class="mrow${on ? ' sel' : ''}${extra}" data-src="${e.src}" data-id="${esc(e.id)}"><b>${esc(name)}</b><small>${esc(sub)}</small></button>`;
  }
  function renderList() {
    const E = entries(), T = tickets.read(), L = [];
    L.push('<h4>BUILD WITH US</h4>', row({src: 'suggest', id: 'box'}, 'SUGGEST A CHANGE', 'we build it and tell you when it is live', ' mcta'),
      row({src: 'fork', id: 'fork'}, 'FORK THE GAME', 'make your own version and release it'));
    if (T.length) {
      L.push('<h4>YOUR SUGGESTIONS</h4>');
      L.push(...T.map((t) => row({src: 'ticket', id: t.id}, '#' + t.id + ' ' + t.text, STATUS_WORDS[t.status] || 'sent', t.status === 'live' ? ' mlive' : '')));
    }
    if (linked) L.push('<h4>FROM YOUR LINK</h4>', linked.mod ? row({src: 'link', id: linked.id}, linked.mod.name, linked.mod.author ? 'by ' + linked.mod.author : 'shared mod ' + linked.id) : `<p class="merr">${esc(linked.say)}</p>`);
    if (E.mine.length || E.broken.length || E.why) {
      L.push('<h4>YOUR MODS</h4>');
      if (E.why) L.push(`<p class="merr">${esc(E.why)}</p>`);
      L.push(...E.mine.map((e) => row(e, e.mod.name, e.sharedId ? 'shared as ' + e.sharedId : 'only in this browser')));
      for (const b of E.broken) L.push(`<p class="merr">A saved mod${b.name ? ' "' + esc(b.name) + '"' : ''} no longer passes the checks: ${esc(b.errors.slice(0, 2).join('; '))}</p>`);
    }
    if (online && shared.state === 'ok' && shared.mods.length) {
      L.push('<h4>SHARED BY PLAYERS</h4>', ...E.shared.map((e) => row(e, e.meta.name, (e.meta.author ? 'by ' + e.meta.author + ' · ' : '') + e.id)));
      if (shared.total > shared.shown) L.push(`<p class="mnote">Showing the newest ${shared.shown} of ${shared.total}. Open any other with its link.</p>`);
    }
    listEl.innerHTML = L.join('');
  }

  const discordLine = `<p class="mnote">Talk it over with everyone in the <a href="${DISCORD}" target="_blank" rel="noopener">BossRipperPro Discord</a> (#ideas).</p>`;
  function renderSuggest() {
    if (box.sent) {
      const t = box.sent;
      sideEl.innerHTML = t.kept
        ? `<h3>THANKS! TICKET #${t.id}</h3><p>Your idea is with the team. We build the good ones, and this game will tell you when #${t.id} is live. It is also posted in #deployments on the Discord.</p>${discordLine}<div class="row mbtns"><button class="go" id="sAgain">SUGGEST ANOTHER</button></div>`
        : `<h3>THANKS</h3><p>Ticket #${t.id} was not taken: it did not read as an idea for the game. Try saying what you want to change, in plain words.</p><div class="row mbtns"><button class="go" id="sAgain">TRY AGAIN</button></div>`;
      return;
    }
    const ex = EXAMPLE_IDEAS.map((x) => `<button class="mex" data-ex="${esc(x)}">"${esc(x)}"</button>`).join('');
    sideEl.innerHTML = `<h3>SUGGEST A CHANGE</h3>
      <p>This game is built by its players. Say what you want: a new arcade game, a fix, a new hero, something that feels wrong. We build the good ideas and this game tells you when yours is live.</p>
      <div class="mexs">${ex}</div>
      ${online ? `<textarea id="sText" maxlength="500" rows="4" placeholder="Your idea, in plain words…"${box.busy ? ' disabled' : ''}>${esc(box.text)}</textarea>
      <div class="row chatin"><input id="sName" maxlength="24" placeholder="Your name (optional)" autocomplete="off" value="${esc(box.name)}"${box.busy ? ' disabled' : ''}><button class="go" id="sSend"${box.busy ? ' disabled' : ''}>${box.busy ? 'SENDING…' : 'SEND'}</button></div>
      <p class="mnote">Plain words only: no links or code. ${3} ideas a day each. If your idea clashes with the main game, FORK THE GAME and build it your way.</p>`
      : `<p class="merr">The suggestion box is not available right now.</p>`}
      <p class="${box.bad ? 'merr' : 'mnote'}" id="mMsg">${esc(box.say)}</p>${discordLine}`;
  }
  function renderFork() {
    sideEl.innerHTML = `<h3>FORK THE GAME</h3>
      <p>An idea that clashes with the main game? Make your own version. A fork copies the whole game to your own GitHub account. Change anything you like and release it as your own.</p>
      <ol class="msum"><li>Sign in to GitHub (free), then press FORK ON GITHUB and <b>Create fork</b>.</li>
      <li>In your copy open <b>Settings</b>, then <b>Pages</b>. Set the branch to <b>main</b> and press <b>Save</b>.</li>
      <li>A few minutes later your version is live at <b>https://YOUR-NAME.github.io/anchor-demo/void-titan/</b></li></ol>
      <p class="mnote">Your copy plays solo and on one screen straight away. Online rooms and this suggestion box belong to the main game, so they do not work in a copy until you run your own.</p>
      <div class="row mbtns"><button class="go" id="fGo" data-href="${FORK_URL}">FORK ON GITHUB</button></div>`;
  }
  function renderTicket(id) {
    const t = tickets.read().find((x) => x.id === Number(id));
    if (!t) { renderSuggest(); return; }
    sideEl.innerHTML = `<h3>SUGGESTION #${t.id}</h3><p class="mby">${esc(STATUS_WORDS[t.status] || 'sent')}</p><p>${esc(t.text)}</p>
      <p class="mnote">Sent ${new Date(t.sent).toLocaleDateString()}. The game checks for news each time you open this screen.</p>${discordLine}`;
  }
  function renderDetail() {
    if (!sel || sel.src === 'suggest') return renderSuggest();
    if (sel.src === 'fork') return renderFork();
    if (sel.src === 'ticket') return renderTicket(sel.id);
    const e = find(sel);
    if (!e) return renderSuggest();
    if (e.src === 'shared' && !e.mod) {
      if (e.bad) { sideEl.innerHTML = `<h3>${esc(e.meta.name)}</h3><p class="merr">This shared mod cannot be played here: ${esc(e.bad.slice(0, 3).join('; '))}</p>`; return; }
      sideEl.innerHTML = `<h3>${esc(e.meta.name)}</h3><p class="mnote">Loading…</p>`; loadShared(e.id); return;
    }
    const m = e.mod, lines = summarizeMod(m);
    sideEl.innerHTML = `<h3>${esc(m.name)}</h3>${m.author ? `<div class="mby">by ${esc(m.author)}</div>` : ''}<p>${esc(m.description || '')}</p>
      <ul class="msum">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
      <div class="row mbtns"><button class="go" id="mSolo">PLAY SOLO</button><button id="mRoom">PLAY IN A ROOM</button></div>
      <div class="row mbtns">${online || e.sharedId ? `<button id="mShare">${e.sharedId ? 'COPY LINK' : 'SHARE'}</button>` : ''}${e.src === 'mine' ? '<button id="mDel">DELETE</button>' : ''}${e.src !== 'mine' ? '<button id="mKeep">SAVE TO YOURS</button>' : ''}</div>
      <p class="mnote" id="mMsg"></p>`;
  }
  const say = (t, bad) => { const el = $('#mMsg'); if (el) { el.textContent = t; el.className = bad ? 'merr' : 'mnote'; } };
  function render() { renderList(); renderDetail(); }

  async function sendSuggestion() {
    const ta = $('#sText'), nm = $('#sName');
    box.text = ta ? ta.value : box.text; box.name = nm ? nm.value.trim() : box.name;
    const text = box.text.trim();
    if (!text || box.busy) return;
    box.busy = true; box.say = ''; renderSuggest();
    const r = await relay.suggest(text, box.name);
    box.busy = false;
    if (!r.ok) { box.say = r.say; box.bad = true; renderSuggest(); return; }
    tickets.add({id: r.id, text: text.slice(0, 120), sent: Date.now(), status: r.kept ? 'review' : 'dropped'});
    box.sent = {id: r.id, kept: r.kept}; box.text = ''; box.say = ''; box.bad = false;
    render();
  }

  /* "your suggestion #N is live": asked once when the game loads and each time this screen opens */
  async function checkTickets() {
    const T = tickets.read().filter((t) => !['live', 'declined', 'dropped'].includes(t.status));
    if (!online || !T.length) return;
    const r = await relay.tickets(T.map((t) => t.id));
    if (!r.ok || !Array.isArray(r.tickets)) return;
    const fresh = tickets.update(r.tickets);
    if (!card.hidden) renderList();
    if (fresh.length) toast(fresh.length === 1 ? `Your suggestion #${fresh[0].id} is LIVE in the game!` : `${fresh.length} of your suggestions are LIVE in the game!`);
  }
  function toast(text) {
    let el = $('#cgbToast');
    if (!el) { el = document.createElement('div'); el.id = 'cgbToast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = text; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 9000);
  }

  async function loadShared(id) {
    const r = await relay.get(id);
    const m = shared.mods.find((x) => x.id === id);
    if (!m) return;
    if (!r.ok) m.bad = [r.say];
    else { const v = validateMod(r.mod); if (v.ok) m.mod = v.mod; else m.bad = v.errors; }
    if (sel && sel.src === 'shared' && sel.id === id) renderDetail();
  }
  async function loadList() {
    shared = {...shared, state: 'loading'};
    const r = await relay.list();
    shared = r.ok ? {state: 'ok', mods: r.mods.map((m) => ({...m})), shown: r.shown, total: r.total} : {state: 'error', mods: [], say: r.say};
    renderList();
  }
  async function doShare(e) {
    if (e.sharedId) return copyLink(e.sharedId);
    say('Sharing…');
    const r = await relay.share(e.mod);
    if (!r.ok) { say(r.say + (r.errors ? ' ' + r.errors.slice(0, 3).join('; ') : ''), true); return; }
    if (e.src === 'mine') shelf.save(e.mod, {id: e.id, sharedId: r.id});
    else { const s = shelf.save(e.mod, {sharedId: r.id}); if (s.ok) sel = {src: 'mine', id: s.entry.id}; }
    render(); copyLink(r.id);
  }
  async function copyLink(id) {
    const url = location.origin + location.pathname + '?mod=' + id;
    try { await navigator.clipboard.writeText(url); say('Link copied: ' + url); } catch (_) { say('Share this link: ' + url); }
  }
  const entryFor = (m, id) => ({mod: m, id, cpus: compileMod(m).r.cpuAllies});

  listEl.addEventListener('click', (ev) => {
    const b = ev.target.closest('.mrow'); if (!b) return;
    sel = {src: b.dataset.src, id: b.dataset.id};
    if (sel.src === 'suggest') box.sent = null;
    render();
  });
  sideEl.addEventListener('click', (ev) => {
    const ex = ev.target.closest('.mex');
    if (ex) { const ta = $('#sText'); if (ta) { ta.value = ex.dataset.ex; box.text = ex.dataset.ex; ta.focus(); } return; }
    const b = ev.target.closest('button'); if (!b) return;
    const e = find(sel), m = e && e.mod;
    if (b.id === 'sSend') sendSuggestion();
    else if (b.id === 'sAgain') { box.sent = null; renderSuggest(); }
    else if (b.id === 'fGo') window.open(FORK_URL, '_blank', 'noopener');
    else if (b.id === 'mSolo' && m) playSolo(entryFor(m, e.sharedId || e.id));
    else if (b.id === 'mRoom' && m) playRoom(entryFor(m, e.sharedId || e.id));
    else if (b.id === 'mShare' && m) doShare(e);
    else if (b.id === 'mDel' && e) { const w = shelf.remove(e.id); if (!w.ok) { say(w.say, true); return; } sel = null; render(); }
    else if (b.id === 'mKeep' && m) { const s = shelf.save(m, e.sharedId ? {sharedId: e.sharedId} : {}); if (!s.ok) { say(s.say, true); return; } sel = {src: 'mine', id: s.entry.id}; render(); }
  });
  sideEl.addEventListener('input', (ev) => { if (ev.target.id === 'sText') box.text = ev.target.value; else if (ev.target.id === 'sName') box.name = ev.target.value; });
  sideEl.addEventListener('keydown', (ev) => { if (ev.target.id === 'sText' && ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); sendSuggestion(); } });
  $('#mBack').onclick = () => onBack();
  addEventListener('keydown', (ev) => { if (!card.hidden && ev.key === 'Escape' && !['INPUT', 'TEXTAREA'].includes(ev.target.tagName)) { ev.preventDefault(); onBack(); } });

  /* a shared mod opened from its link: ?mod=<id> */
  async function openLink(id) {
    linked = {id, say: 'Loading the shared mod ' + id + '…'}; sel = null; open();
    const r = await relay.get(id);
    if (!r.ok) linked = {id, say: 'The shared mod ' + id + ' could not be opened: ' + r.say};
    else { const v = validateMod(r.mod); linked = v.ok ? {id, mod: v.mod} : {id, say: 'The shared mod ' + id + ' does not pass this game\'s checks: ' + v.errors.slice(0, 3).join('; ')}; }
    if (linked.mod) sel = {src: 'link', id};
    render();
  }
  function open() {
    if (!sel) sel = {src: 'suggest', id: 'box'};
    show('#mods'); render();
    if (online && (shared.state === 'idle' || shared.state === 'error')) loadList();
    checkTickets();
  }
  setTimeout(checkTickets, 4000);   // news for this player's tickets, once the page has settled
  const q = new URLSearchParams(location.search).get('mod');
  return {open, openLink, pendingLink: q, relay, shelf, tickets, get state() { return {sel, box, shared, linked}; }};
}
