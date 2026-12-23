// CHALLENGE A FRIEND: everything sits in the link, no server, no login, no name.
//   https://.../puzzle/words/index.html#c=<token>      token = base64url of one small JSON object
// The token carries: v (version), g (game id), s (seed: same puzzle), p (score to beat), r (result pattern), l (short label),
// and optionally k (the CPU rival's skill 1..9, so a friend plays the very same rival).
// A link is untrusted text from anywhere: decode() checks size, characters, version and every field's type before anything
// uses it, and the result is shown as TEXT only (textContent, never innerHTML).
// Used by: puzzle/words, games/2048 (Cairn), puzzle/panel, puzzle/fight, and the kit session's games.
export const VERSION = 1;
export const MAX_TOKEN = 400;           // characters; a real one is ~70
export const MAX_SCORE = 99999999;
const GAME = /^[a-z0-9]{2,16}$/, PATTERN = /^[#.o+*=|: -]{0,32}$/, LABEL = /^[A-Za-z0-9 .#:-]{0,16}$/;

const b64 = (s) => (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (t) => { const p = t.replace(/-/g, '+').replace(/_/g, '/'); const q = p + '==='.slice((p.length + 3) % 4); return typeof atob === 'function' ? atob(q) : Buffer.from(q, 'base64').toString('binary'); };
const isInt = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;

// check a plain object; returns the clean object or null. Unknown keys are dropped.
function clean(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (typeof o.g !== 'string' || !GAME.test(o.g)) return null;
  if (!isInt(o.s, 2147483647) || !isInt(o.p, MAX_SCORE)) return null;
  const r = o.r === undefined ? '' : o.r, l = o.l === undefined ? '' : o.l;
  if (typeof r !== 'string' || !PATTERN.test(r) || typeof l !== 'string' || !LABEL.test(l)) return null;
  if (o.k !== undefined && !(Number.isInteger(o.k) && o.k >= 1 && o.k <= 9)) return null;   // k: rival skill, when the game has a CPU rival
  return o.k === undefined ? { g: o.g, s: o.s, p: o.p, r, l } : { g: o.g, s: o.s, p: o.p, r, l, k: o.k };
}

export function encode(o) {
  const c = clean(o); if (!c) throw new Error('challenge: bad fields');
  const t = b64(JSON.stringify({ v: VERSION, ...c })); if (t.length > MAX_TOKEN) throw new Error('challenge: too long'); return t;
}

// -> { ok:true, g, s, p, r, l } | { ok:false, why:'empty'|'size'|'chars'|'format'|'version'|'fields' }
export function decode(token) {
  if (typeof token !== 'string' || !token) return { ok: false, why: 'empty' };
  if (token.length > MAX_TOKEN) return { ok: false, why: 'size' };
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return { ok: false, why: 'chars' };
  let o; try { o = JSON.parse(unb64(token)); } catch (e) { return { ok: false, why: 'format' }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, why: 'format' };
  if (o.v !== VERSION) return { ok: false, why: 'version' };
  const c = clean(o); return c ? { ok: true, ...c } : { ok: false, why: 'fields' };
}

export const linkFor = (base, o) => String(base).split('#')[0].split('?')[0] + '#c=' + encode(o);
export function fromHash(hash) { const m = /^#?(?:.*&)?c=([^&]*)/.exec(hash || ''); return m ? decode(m[1]) : { ok: false, why: 'empty' }; }
export const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// one line, said with some pride, no code: "I got 1,240 in Cairn. Beat me:" (the link follows). The pattern is only how it went
// (# a word, + a bonus word, . a miss), drawn as coloured squares, never which words.
const SQ = { '#': '\u{1F7EA}', '+': '\u{1F7E8}', '.': '\u2B1C' };
export const squares = (r) => [...r].map(c => SQ[c] || '').join('');
export const shareText = (title, o) => 'I got ' + fmt(o.p) + ' in ' + title + '. Beat me:' + (/[#+]/.test(o.r) ? '\n' + squares(o.r) : '');

// small coloured squares for a screen: purple word, gold bonus word. Built from the checked characters only, never from markup.
export function drawPattern(parent, r, doc = globalThis.document) {
  const row = doc.createElement('div'); row.style.cssText = 'display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin:6px 0';
  for (const c of r) { if (c !== '#' && c !== '+') continue; const q = doc.createElement('span'); q.style.cssText = 'width:16px;height:16px;border-radius:3px;background:' + (c === '#' ? '#9a5ae0' : '#ffd24a') + ';box-shadow:inset 0 -3px 0 #0003'; row.appendChild(q); }
  parent.appendChild(row); return row;
}

// the friend's result against the score to beat (a friend's link is just for fun)
export function outcome(mine, c) { return mine > c.p ? { r: 'win', text: 'YOU BEAT ' + fmt(c.p) + '!' } : mine === c.p ? { r: 'tie', text: 'TIED AT ' + fmt(c.p) } : { r: 'lose', text: fmt(c.p) + ' WINS THIS ONE' }; }

// Only call this from a real tap. Share sheet where there is one, the clipboard where there is not.
// -> 'shared' | 'cancelled' | 'copied' | 'failed'   (env is only for the test)
export async function share({ base, title, data }, env = globalThis) {
  const url = linkFor(base, data), text = shareText(title, data), nav = env.navigator || {};
  if (typeof nav.share === 'function') { try { await nav.share({ title, text, url }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; } }
  try { await nav.clipboard.writeText(text + '\n' + url); return 'copied'; } catch (e) { return 'failed'; }
}
