// The lobby's one small line: a better browser, or what there is for this device. At most one a visit, each of them once; the cross closes it for good.
// It stands between the stick and the buttons, takes no tap but its own, and is gone while a game, a menu or a card is open.
import {device, browserLine, offer, inOwnApp} from './download/offer.js';
const KEY = 'arcade.tips', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const keep = (id) => { try { localStorage.setItem(KEY, JSON.stringify({...read(), [id]: 1})); } catch { /* a private window asks again next time */ } };
const PAGE = new URL('./download/', import.meta.url).href;

// every line that fits this device, the most useful first: [id, text, button, address]
export async function tipsFor({d = device(), win = globalThis, installed = false, ready = offer} = {}) {
  if (inOwnApp(win)) return [];
  const all = [], say = browserLine(d); if (say) all.push(['browser', say, 'WHAT WORKS', PAGE + '#works']);
  if (d.kind === 'windows') { const o = await ready('arcade-pc'); if (o) all.push(['pc', 'The arcade is also a Windows program. Its games play without internet.', 'PC VERSION, ' + o.text, o.href]); }
  if (d.kind === 'android' && !installed) { const o = await ready('arcade-android'); if (o) all.push(['android', 'The arcade is also an Android app. Its games play without internet.', 'THE APP, ' + o.text, o.href]); }
  if (d.kind === 'chromebook') all.push(['chromebook', 'On a Chromebook you play right here in Chrome. Nothing to download.', 'WHAT WORKS', PAGE + '#works']);
  if (d.kind === 'iphone' && !installed) all.push(['iphone', 'On your home screen it fills the whole screen: tap Share, then Add to Home Screen.', 'SHOW ME', PAGE + '#iphone']);
  return all;
}

// go(address): leaves the lobby. busy(): a game, a menu or a card is up, or the greeter is talking. Returns the element, or null when there is nothing to say
export async function mountTip({host = document.body, go = (u) => { location.href = u; }, busy = () => false, installed = false, ready, after = 6000} = {}) {
  const done = read(), t = (await tipsFor({installed, ready})).find((x) => !done[x[0]]); if (!t) return null;
  const [id, text, word, href] = t, el = document.createElement('div'); el.id = 'arcTip'; el.setAttribute('role', 'status'); el.hidden = true;
  const p = document.createElement('p'), b = document.createElement('button'), x = document.createElement('button'); p.textContent = text; b.type = x.type = 'button'; b.textContent = word; x.className = 'x'; x.setAttribute('aria-label', 'Close, do not show this again');
  let seen = 0, timer = 0; const end = () => { clearInterval(timer); el.remove(); };
  x.onclick = () => { keep(id); end(); }; b.onclick = () => { keep(id); end(); go(href); }; el.append(p, b, x); host.append(el);
  // on screen for 4 seconds counts as shown: it stays until it is closed, and does not come back on the next visit
  setTimeout(() => { timer = setInterval(() => { el.hidden = !!busy(); if (!el.hidden && (seen += 250) === 4000) keep(id); }, 250); }, after);
  return el;
}
