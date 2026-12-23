// Cairn: challenge a friend. The same stones (seeded spawns), a score to beat, all from the link's #c=... (gameui/challenge.js).
import * as Ch from '../../gameui/challenge.js';
const GM = window.GameManager, HA = window.HTMLActuator;
const chIn = Ch.fromHash(location.hash), chal = chIn.ok && chIn.g === 'cairn' ? chIn : null;
const tok = (location.hash.match(/c=([^&]*)/) || [])[1] || '';
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let seed = 1, firstSetup = true, last = { score: 0, n: 0 };
// every spawn depends only on (seed, move number): the same moves on the same seed give the same game
function seeded(salt, fn, ctx, args) { const o = Math.random; Math.random = rng(seed * 7919 + salt); try { return fn.apply(ctx, args); } finally { Math.random = o; } }
const origSetup = GM.prototype.setup, origMove = GM.prototype.move;
GM.prototype.setup = function () {
  let prev = this.storageManager.getGameState();
  if (chal && firstSetup && store.get('cairn-chal-used') !== tok) { this.storageManager.clearGameState(); prev = null; store.set('cairn-chal-used', tok); }
  firstSetup = false;
  if (prev) seed = Number(store.get('cairn-seed')) || (Math.random() * 2147483646 + 1 | 0);
  else { seed = chal ? chal.s : (Math.random() * 2147483646 + 1 | 0); store.set('cairn-seed', String(seed)); }
  setBanner();
  return seeded(0, origSetup, this, arguments);
};
GM.prototype.move = function () { if (!moved) { moved = true; setBanner(); } return seeded(this.moves + 1, origMove, this, arguments); };
const origActuate = HA.prototype.actuate, origMessage = HA.prototype.message;
HA.prototype.actuate = function (grid, meta) {
  let m = 0; grid.cells.forEach(c => c.forEach(t => { if (t && t.value > m) m = t.value; }));
  last = { score: meta.score, n: Math.min(11, m ? Math.round(Math.log2(m)) : 0) };
  return origActuate.apply(this, arguments);
};
const $ = (s) => document.querySelector(s);
HA.prototype.message = function () {
  const r = origMessage.apply(this, arguments), res = $('.chres'); if (res) res.textContent = chal ? Ch.outcome(last.score, chal).text : '';
  setBanner(true); if (btn) { btn.textContent = label(); btn.classList.toggle('first', !!chal); } return r;
};
function setBanner(done) { if (!chal) return; let b = $('#beat'); if (!b) { b = document.createElement('div'); b.id = 'beat'; document.body.appendChild(b); } b.textContent = done ? Ch.outcome(last.score, chal).text : 'A FRIEND SCORED ' + Ch.fmt(chal.p) + '.\nCAN YOU BEAT IT?'; b.classList.toggle('big', !done && !moved); }
let moved = false;
const btn = $('.challenge-button'), label = () => chal ? 'Send your score back' : 'Challenge a friend';
if (btn) btn.addEventListener('click', async () => {
  const r = await Ch.share({ base: location.href, title: 'Cairn', data: { g: 'cairn', s: seed, p: last.score, r: '', l: '' } });
  btn.textContent = r === 'copied' ? 'Link copied' : r === 'failed' ? 'Sharing is not available' : label(); setTimeout(() => { btn.textContent = label(); }, 2500);
});
window.cairnBoot();
