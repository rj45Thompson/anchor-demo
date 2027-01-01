// Everyone in an online room runs the same rules. Put sameVersion() round a Trystero-like room: nobody is let in before both sides have shown the same version;
// any other answer, or none (a page from before this file), gives a friendly PLEASE UPDATE instead of a broken match. The games' codes and links stay as they are.
//   const room = await checked(import.meta.url, ['core.js', 'net.js'], () => joinRoom({appId}, code));
// The version is a fingerprint of the files named: change a rule and it changes by itself, nobody has to remember a number. Name every file whose change would make two
// screens disagree. Join inside the function: a friend who arrives while the fingerprint is made must not be missed.
// The room it gives back has onPeerJoin, onPeerLeave, makeAction and leave, as the game knows them. Cheap: two small files from the browser's cache, one short message a friend.
export const WAIT = 8000;   // ms: a friend who has said nothing by then has an old page

// 'page' in the list: the code that stands in the page itself (Smashed TV). The running page is read as it is; a fresh one is fetched.
const code = (d) => [...d.querySelectorAll('script:not([src])')].map((s) => s.textContent).join('\n');
const page = async (fresh) => code(fresh ? new DOMParser().parseFromString(await (await fetch(location.pathname, {cache: 'reload'})).text(), 'text/html') : document);
export async function rulesVersion(base, files, {fresh = false, get = (u) => fetch(u, {cache: 'force-cache'}), digest = (b) => crypto.subtle.digest('SHA-256', b)} = {}) {
  const parts = await Promise.all(files.map(async (f) => { if (f === 'page') return (await page(fresh)).replace(/\r/g, ''); const r = await get(new URL(f, base).href); if (!r.ok) throw new Error('version: ' + f + ' ' + r.status); return (await r.text()).replace(/\r/g, ''); }));
  return [...new Uint8Array(await digest(new TextEncoder().encode(parts.join('\0'))))].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// is my own page the old one? Asks the site for the newest files, past every cache.
export async function mineIsOld(base, files, mine) { try { return await rulesVersion(base, files, {fresh: true, get: (u) => fetch(u, {cache: 'reload'})}) !== mine; } catch { return false; } }

// one line for the games: the fingerprint, the gate and the words on the screen
export async function checked(base, files, join, opt = {}) {
  const v = await rulesVersion(base, files, opt), room = await join();
  return sameVersion(room, v, {onOld: async () => { const old = await mineIsOld(base, files, v); if (!room.__left) pleaseUpdate(old); }, ...opt});
}

export function sameVersion(room, version, {onOld = () => {}, wait = WAIT, later = setTimeout, stop = clearTimeout} = {}) {
  const ok = new Set(), held = new Map(), timers = new Map(), acts = {}; let join = null, leave = null, told = false;   // held: what a friend said before we had checked them
  const ver = room.makeAction('ver');
  const over = (id) => { stop(timers.get(id)); timers.delete(id); };
  const refuse = (id) => { over(id); held.delete(id); if (!told) { told = true; onOld(id); } };   // one notice, however many old pages knock
  const hear = (d, id) => {
    if (ok.has(id)) return; if (!d || d.v !== version) return refuse(id);
    over(id); ok.add(id); join?.(id); for (const [name, data, meta] of held.get(id) || []) acts[name]?.(data, meta); held.delete(id);
  };
  ver.onMessage = (d, meta) => hear(d, meta.peerId);
  const meet = (id) => { if (ok.has(id) || timers.has(id)) return; timers.set(id, later(() => refuse(id), wait)); Promise.resolve(ver.send({v: version}, {target: id})).catch(() => {}); };
  room.onPeerJoin = meet;
  room.onPeerLeave = (id) => { over(id); held.delete(id); if (ok.delete(id)) leave?.(id); };
  return {
    version, ok,
    get onPeerJoin() { return join; }, set onPeerJoin(f) { join = f; for (const id of ok) f?.(id); },
    get onPeerLeave() { return leave; }, set onPeerLeave(f) { leave = f; },
    makeAction(name) {
      const a = room.makeAction(name);
      a.onMessage = (data, meta) => { const id = meta.peerId; if (ok.has(id)) acts[name]?.(data, meta); else if (timers.has(id)) { const h = held.get(id) || []; if (h.length < 60) h.push([name, data, meta]); held.set(id, h); } };
      return {
        get onMessage() { return acts[name]; }, set onMessage(f) { acts[name] = f; },
        send(data, o) { const to = o?.target == null ? [...ok] : [].concat(o.target).filter((id) => ok.has(id)); return to.length ? Promise.all(to.map((id) => a.send(data, {target: id}))) : Promise.resolve([]); },
      };
    },
    leave() { room.__left = true; for (const t of timers.values()) stop(t); timers.clear(); held.clear(); document_()?.getElementById('needupdate')?.remove(); return room.leave(); },
  };
}

// ---- the words. Square plates from the arcade's own pictures, readable at arm's length, works over any game.
const document_ = () => globalThis.document;
export const WORDS = {
  me: ['PLEASE UPDATE', 'This page is older than your friend\u2019s. Update it, then join again.', 'UPDATE'],
  them: ['YOUR FRIEND HAS TO UPDATE', 'Their page is older than yours. Ask them to reload it and join again.', 'OK'],
};
export function pleaseUpdate(mine, {doc = document_(), reload = () => location.reload()} = {}) {
  if (!doc || doc.getElementById('needupdate')) return; const [head, text, act] = WORDS[mine ? 'me' : 'them'], ui = new URL('../../arcade/ui/', import.meta.url).href;
  const box = doc.createElement('div'); box.id = 'needupdate'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', head);
  box.innerHTML = `<style>#needupdate{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:#05030fd9;color:#fff;font:600 18px/1.4 "Chakra Petch",system-ui,sans-serif;text-align:center}
#needupdate>div{max-width:420px;padding:22px;background:#120a26;border:3px solid #f0cd7a}#needupdate h2{margin:0 0 8px;font:inherit;font-weight:700;font-size:26px;color:#f0cd7a}#needupdate p{margin:0 0 16px}
#needupdate button,#needupdate a{display:inline-block;min-width:160px;font:inherit;font-weight:700;color:#fff;text-decoration:none;cursor:pointer;background:none;padding:2px 8px;border:16px solid transparent;border-radius:0;border-image:url(${ui}plate.svg) 16 fill/16px/0 stretch}
#needupdate button:hover,#needupdate button:focus-visible,#needupdate a:hover,#needupdate a:focus-visible{border-image-source:url(${ui}plate-hover.svg);outline:none}#needupdate button:active,#needupdate a:active{border-image-source:url(${ui}plate-down.svg)}</style><div><h2></h2><p></p><button type="button"></button></div>`;
  box.querySelector('h2').textContent = head; box.querySelector('p').textContent = text; const b = box.querySelector('button'); b.textContent = act;
  if (mine && (globalThis.AppHost || globalThis.ARCADE_PC)) { const a = doc.createElement('a'); a.href = 'https://rj45thompson.github.io/anchor-demo/arcade/download/'; a.textContent = 'GET THE NEW ONE'; b.replaceWith(a); }   // inside an old download a reload cannot help
  else b.onclick = () => { if (mine) reload(); else box.remove(); };
  for (const e of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'keydown']) box.addEventListener(e, (x) => x.stopPropagation());   // the game behind it does not hear this
  doc.body.append(box); box.querySelector('button,a').focus();
}
