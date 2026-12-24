// What the game and the arcade lobby (arcade/) both keep or ask: today's fastest kills (kept on this device: no server list exists), the
// day's mod, and whether this page may dial the lobby server. No DOM, no three: node tests read it.
import {EXAMPLES} from './mod_examples.js';

export const FAST_KEY = 'sbf_fastest';
export const dayKey = (d = new Date()) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
export const modOfDay = (d = new Date()) => EXAMPLES[Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % EXAMPLES.length].mod;
export function recordKill(store, boss, secs, d = new Date()) {
  let rec; try { rec = JSON.parse(store.getItem(FAST_KEY)); } catch (_) { rec = null; }
  if (!rec || rec.day !== dayKey(d) || !Array.isArray(rec.rows)) rec = {day: dayKey(d), rows: []};
  rec.rows.push({boss: String(boss).slice(0, 18), s: Math.round(secs * 10) / 10}); rec.rows.sort((a, b) => a.s - b.s); rec.rows = rec.rows.slice(0, 3);
  store.setItem(FAST_KEY, JSON.stringify(rec)); return rec.rows;
}
export function fastestToday(store, d = new Date()) {
  try { const rec = JSON.parse(store.getItem(FAST_KEY)); return rec && rec.day === dayKey(d) && Array.isArray(rec.rows) ? rec.rows : []; } catch (_) { return []; }
}
// the coin games and the fight bets stay off in a family arcade; ?bets=1 brings them back (nothing is deleted)
export const betsOn = (search) => new URLSearchParams(search).has('bets');
// UC-HUB 1a-test: under automation the lobby never dials the production server. It tries only for a real player, or when the page names a
// localhost server (?server=ws://127.0.0.1:port, the only kind net.js accepts). ?offline keeps anyone offline.
export function netMode(search, webdriver) {
  const q = new URLSearchParams(search);
  if (q.has('offline')) return 'off';
  const srv = q.get('server'), local = !!srv && /^ws:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(srv);
  return webdriver && !local ? 'off' : 'try';
}
