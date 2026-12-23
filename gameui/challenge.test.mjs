import { encode, decode, linkFor, fromHash, shareText, outcome, share, fmt, VERSION, MAX_TOKEN } from './challenge.js';
let n = 0; const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } n++; };
const d = { g: 'words', s: 12, p: 1240, r: '##.#.##', l: 'L12' };
// round trip
const t = encode(d); ok(t.length < 120 && /^[A-Za-z0-9_-]+$/.test(t), 'small url-safe token');
const back = decode(t); ok(back.ok && back.g === 'words' && back.s === 12 && back.p === 1240 && back.r === '##.#.##' && back.l === 'L12', 'round trip');
const l = linkFor('https://x.io/puzzle/words/index.html?a=1#old', d); ok(l.startsWith('https://x.io/puzzle/words/index.html#c='), 'link base'); ok(fromHash('#' + l.split('#')[1]).p === 1240 && fromHash('#a=1&c=' + t).s === 12, 'from hash');
ok(decode(encode({ g: 'cairn', s: 0, p: 0 })).ok, 'zero values and no pattern');
// broken links
for (const [x, why] of [['', 'empty'], [undefined, 'empty'], ['a'.repeat(MAX_TOKEN + 1), 'size'], ['not base64!', 'chars'], ['AAAA', 'format'], [btoa('[1,2]').replace(/=/g, ''), 'format']]) ok(decode(x).why === why, 'broken ' + String(x).slice(0, 12) + ' -> ' + decode(x).why);
const raw = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
ok(decode(raw({ v: VERSION, g: 'words', s: 1, p: -5, r: '', l: '' })).why === 'fields', 'negative score');
ok(decode(raw({ v: VERSION, g: 'words', s: 1.5, p: 5 })).why === 'fields', 'fractional seed');
ok(decode(raw({ v: VERSION, g: 'words', s: 1, p: '5' })).why === 'fields', 'string score');
ok(decode(raw({ v: VERSION, g: '<img src=x onerror=alert(1)>', s: 1, p: 5 })).why === 'fields', 'markup in game id');
ok(decode(raw({ v: VERSION, g: 'words', s: 1, p: 5, r: '<script>', l: '' })).why === 'fields', 'markup in pattern');
ok(decode(raw({ v: VERSION, g: 'words', s: 1, p: 5, l: 'x'.repeat(40) })).why === 'fields', 'long label');
ok(decode(raw({ v: VERSION, g: 'words', s: 1, p: 1e12 })).why === 'fields', 'huge score');
ok(!('x' in decode(raw({ v: VERSION, g: 'words', s: 1, p: 5, x: 'extra' }))), 'unknown keys dropped');
ok(fromHash('').why === 'empty' && fromHash('#c=%%%').why === 'chars', 'bad hash');
ok(decode(encode({ g: 'popstack', s: 5, p: 9, k: 3 })).k === 3 && !('k' in decode(encode({ g: 'popstack', s: 5, p: 9 }))), 'rival skill is optional and round-trips');
ok(decode(raw({ v: VERSION, g: 'popstack', s: 1, p: 5, k: 'x' })).why === 'fields' && decode(raw({ v: VERSION, g: 'popstack', s: 1, p: 5, k: 99 })).why === 'fields', 'bad skill refused');
// old / new version
ok(decode(raw({ v: VERSION - 1, g: 'words', s: 1, p: 5 })).why === 'version', 'old version');
ok(decode(raw({ v: VERSION + 1, g: 'words', s: 1, p: 5 })).why === 'version', 'newer version');
ok(decode(raw({ g: 'words', s: 1, p: 5 })).why === 'version', 'no version');
// encode refuses junk
let threw = 0; for (const bad of [{ g: 'W', s: 1, p: 1 }, { g: 'words', s: -1, p: 1 }, { g: 'words', s: 1, p: 1, r: '<b>' }]) { try { encode(bad); } catch (e) { threw++; } } ok(threw === 3, 'encode refuses bad fields');
// text and outcome
ok(fmt(1240) === '1,240' && fmt(5) === '5' && fmt(1234567) === '1,234,567', 'fmt');
ok(shareText('Word Wheel', d) === 'I got 1,240 in Word Wheel. Beat me:\n\u{1F7EA}\u{1F7EA}\u2B1C\u{1F7EA}\u2B1C\u{1F7EA}\u{1F7EA}', 'share text with squares'); ok(shareText('Cairn', { p: 5, r: '' }) === 'I got 5 in Cairn. Beat me:' && !/[#]/.test(shareText('Word Wheel', d)), 'no code, no pattern when none');
ok(outcome(1300, back).r === 'win' && outcome(1240, back).r === 'tie' && outcome(10, back).text === '1,240 WINS THIS ONE', 'outcome');
// share: sheet, cancel, clipboard, nothing
const base = 'https://x.io/g/';
let got = null; ok(await share({ base, title: 'W', data: d }, { navigator: { share: async (x) => { got = x; } } }) === 'shared' && got.url.includes('#c=') && got.text.includes('1,240'), 'share sheet');
ok(await share({ base, title: 'W', data: d }, { navigator: { share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } } }) === 'cancelled', 'cancel');
let clip = ''; ok(await share({ base, title: 'W', data: d }, { navigator: { clipboard: { writeText: async (x) => { clip = x; } } } }) === 'copied' && clip.includes('#c=') && clip.includes('1,240'), 'clipboard fallback');
ok(await share({ base, title: 'W', data: d }, { navigator: { share: async () => { throw new Error('nope'); }, clipboard: { writeText: async (x) => { clip = x; } } } }) === 'copied', 'sheet fails -> clipboard');
ok(await share({ base, title: 'W', data: d }, { navigator: {} }) === 'failed', 'nothing available');
console.log('challenge: ' + n + ' passed');
