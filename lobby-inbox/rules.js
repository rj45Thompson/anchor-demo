/* rules.js - the lobby greeter's message box: what a visitor may send, and how often. Pure functions, no network (test/inbox.test.mjs).
 *
 * The visitor's words are only ever DATA. They are cleaned here, stored as plain text, and never turned into anything that acts:
 * no link is followed, no markup is kept, nothing is posted anywhere. A person reads them later.
 *   - one line, 4..300 characters, an optional nickname of up to 20 letters/digits
 *   - links, email addresses and phone-like numbers are refused (the screen says "please don't send personal details")
 *   - markup and code characters are removed, control and hidden characters are removed
 *   - a honeypot field ("website") that no person sees: if it holds anything, the message is thrown away and the sender is told "thanks"
 *   - per visitor: 1 a minute, 5 a day; the whole site: 100 a day
 */
export const LIMITS = Object.freeze({minChars: 4, maxChars: 300, nameMax: 20, maxBytes: 900, perMinute: 1, perDay: 5, siteDay: 100, keepDays: 30, bodyMax: 4096});

const URLISH = /(https?:|www\.|:\/\/|\b[a-z0-9-]+\.(com|net|org|io|gg|ru|cn|xyz|ly|me|co|app|dev|link|site|top|info|biz|tk|ml|ga|cf)\b)/i;
const EMAILISH = /\S@\S|\bat\s+\S+\s+dot\s+\S+/i;
const PHONEISH = /\d[\d\s().-]{6,}\d/;
// hidden characters, written as code points so this file holds no invisible text
const HIDE = [[0, 31], [0x7f, 0x9f], [0xad, 0xad], [0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x2064], [0x2066, 0x206f], [0xfeff, 0xfeff], [0xfff9, 0xfffb]];
const HIDDEN = new RegExp('[' + HIDE.map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b)).join('') + ']', 'g');
const MARKUP = /[<>{}`\\$|^~\[\]]/g;

const oneLine = (s) => s.normalize('NFKC').replace(/[\r\n\t]+/g, ' ').replace(HIDDEN, '').replace(MARKUP, '').replace(/ {2,}/g, ' ').trim();

/* body -> {ok:true, text, name} | {ok:false, kind:'invalid', why} | {ok:false, kind:'spam'} (the honeypot) */
export function readMessage(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {ok: false, kind: 'invalid', why: 'Send the message as {"text": "..."}.'};
  for (const k of Object.keys(body)) if (!['text', 'name', 'website', 'game', 'dev', 'scr'].includes(k)) return {ok: false, kind: 'invalid', why: 'Unknown field.'};
  if (body.website !== undefined && body.website !== null && body.website !== '') return {ok: false, kind: 'spam'};
  if (typeof body.text !== 'string') return {ok: false, kind: 'invalid', why: 'Write your message in the box.'};
  if (body.text.length > LIMITS.maxChars * 4) return {ok: false, kind: 'invalid', why: 'That is too long. Keep it under ' + LIMITS.maxChars + ' characters.'};
  const text = oneLine(body.text);
  if (!text.length) return {ok: false, kind: 'invalid', why: 'Write your message in the box.'};
  if (text.length < LIMITS.minChars) return {ok: false, kind: 'invalid', why: 'Say a little more: at least ' + LIMITS.minChars + ' characters.'};
  if (text.length > LIMITS.maxChars) return {ok: false, kind: 'invalid', why: 'Keep it under ' + LIMITS.maxChars + ' characters (this is ' + text.length + ').'};
  if (EMAILISH.test(text) || PHONEISH.test(text)) return {ok: false, kind: 'invalid', why: "Please don't send personal details like an email address or a phone number."};
  if (URLISH.test(text)) return {ok: false, kind: 'invalid', why: 'Links are not allowed. Say it in words.'};
  let name = '';
  if (body.name !== undefined && body.name !== null && body.name !== '') {
    if (typeof body.name !== 'string') return {ok: false, kind: 'invalid', why: 'The nickname must be text.'};
    name = oneLine(body.name).replace(/[^A-Za-z0-9 _.'-]/g, '').trim().slice(0, LIMITS.nameMax).trim();
    if (URLISH.test(name) || EMAILISH.test(name) || PHONEISH.test(name)) name = '';
  }
  // what the visitor was looking at: which game, phone or PC, and the screen size. Each is checked against a tight shape and dropped if it is not.
  const game = typeof body.game === 'string' && /^[a-z0-9]{2,24}$/.test(body.game) ? body.game : '';
  const dev = body.dev === 'phone' || body.dev === 'pc' ? body.dev : '';
  const scr = typeof body.scr === 'string' && /^\d{3,4}x\d{3,4}$/.test(body.scr) ? body.scr : '';
  if (new TextEncoder().encode(JSON.stringify({t: 0, n: name, x: text, g: game, d: dev, s: scr})).length > LIMITS.maxBytes) return {ok: false, kind: 'invalid', why: 'That is too long. Keep it under ' + LIMITS.maxChars + ' characters.'};
  return {ok: true, text, name, game, dev, scr};
}

/* counts so far -> {ok:true} | {ok:false, why, say}. minute: this visitor's messages in the last minute; visitorToday / siteToday: today (UTC) */
export function decide({minute, visitorToday, siteToday}, lim = LIMITS) {
  if (siteToday >= lim.siteDay) return {ok: false, why: 'site', say: 'The message box is full for today. Please try again tomorrow.'};
  if (visitorToday >= lim.perDay) return {ok: false, why: 'day', say: 'You have sent enough messages for today. Thank you! Try again tomorrow.'};
  if (minute >= lim.perMinute) return {ok: false, why: 'minute', say: 'One message a minute, please. Wait a moment and try again.'};
  return {ok: true};
}

export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
export const allowedOrigins = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
export const originOk = (origin, list) => !!origin && list.includes(origin);
export const corsHeaders = (origin) => ({'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', Vary: 'Origin'});

/* the key a message is kept under: time first so a list is in order; the random tail keeps two in the same millisecond apart */
export const messageKey = (ms, rand) => 'msg:' + String(ms).padStart(13, '0') + '-' + rand;
