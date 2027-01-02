// The page's only logic: which device is this (offer.js), which files are ready (versions.json), and what is written on the buttons.
import {device, browserLine, size, inOwnApp} from './offer.js';
const $ = (q, el = document) => el.querySelector(q), all = (q, el = document) => [...el.querySelectorAll(q)];
const me = device(), phone = me.kind === 'android' || me.kind === 'iphone', url = location.origin + location.pathname;

const row = $(`.works tr[data-on="${me.kind}"]`); if (row) { row.classList.add('mine'); row.parentNode.prepend(row); }
const you = {windows: 'You are on a Windows PC.', android: 'You are on Android: play right here in Chrome.', chromebook: 'You are on a Chromebook: play right here in Chrome, nothing to download.', iphone: 'You are on an iPhone or iPad: play right here in Safari, nothing to download.', mac: 'You are on a Mac: play right here, nothing to download.', other: 'There is no download for this device. You can play in the browser.'};
$('#you').textContent = you[me.kind]; const warn = browserLine(me); if (warn) { $('#yours').textContent = warn; $('#yours').hidden = false; }
const box = $('#cards'), order = {windows: ['pc', 'android', 'iphone'], android: ['android', 'pc', 'iphone'], iphone: ['iphone', 'android', 'pc']}[me.kind] || ['pc', 'android', 'iphone'];
for (const k of order) for (const c of all(`.card[data-for="${k}"]`)) box.append(c);

// a phone hands the page's address to its own share sheet; without one the address is copied
const send = $('#send'), word = $('b', send); $('#toPhone').hidden = phone; $('#toPc').hidden = !phone;
send.onclick = () => {
  if (navigator.share) return navigator.share({title: 'The arcade: downloads and devices', url}).catch(() => {});
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => { word.textContent = 'LINK COPIED'; }, () => prompt('Copy this link', url));
};

const day = (s) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
function plate(cls, href, head, line) {
  const a = document.createElement(href ? 'a' : 'div'), b = document.createElement('b'), s = document.createElement('span'); a.className = 'plate ' + cls; b.textContent = head; s.textContent = line; a.append(b, s);
  if (href) { a.href = href; a.target = '_top'; }   // the arcade keeps its pages in a frame on a phone: a download belongs to the whole tab
  return a;
}
const isReady = (i) => !!i && i.state === 'ready' && !!i.file && !!i.tag && i.bytes > 0 && /^[0-9a-f]{64}$/.test(i.sha256 || '');
function show(v) {
  const items = v?.items || {};
  for (const c of all('.card[data-item]')) {
    const i = items[c.dataset.item], get = $('.get', c); if (i?.state === 'hidden' || !i && c.hidden) { c.hidden = true; continue; } c.hidden = false; if (i?.gpuGB && $('[data-gpu]', c)) $('[data-gpu]', c).textContent = `${i.gpuGB} GB of its own memory or more`; get.textContent = '';
    if (isReady(i)) {
      get.append(plate('gold', `https://github.com/${v.repo}/releases/download/${encodeURIComponent(i.tag)}/${encodeURIComponent(i.file)}`, /\.apk$/.test(i.file) ? 'ANDROID APP' : 'DOWNLOAD', size(i.bytes) + (/\.apk$/.test(i.file) ? '' : ', zip file')));
      $('[data-fine]', c).textContent = `Version ${i.version}, ${day(i.date)}. File ${i.file}, ${i.bytes.toLocaleString('en-US')} bytes. SHA-256: ${i.sha256}`;
    } else if (v && c.dataset.item === 'arcade-android') {   // the app waits for the owner's word about its key: until then the browser is the way
      get.append(plate('gold', '../', 'OPEN IT IN CHROME', 'Nothing to download')); for (const e of all('[data-ready]', c)) e.hidden = true; $('[data-browser]', c).hidden = false;
    } else get.append(v ? plate('off', '', 'COMING', 'Not ready to download yet') : plate('', 'https://github.com/rj45Thompson/anchor-demo/releases', 'LIST OF DOWNLOADS', 'The buttons could not be loaded'));
  }
  if (v) for (const td of all('[data-dl]')) { const web = td.dataset.dl.startsWith('arcade-android') && !isReady(items['arcade-android']);   // the table says the same as the cards below
    if (!web) td.textContent = ''; for (const id of td.dataset.dl.split(' ')) { if (web && id === 'arcade-android') continue;
      const i = items[id], name = $('h2', document.getElementById(id)).textContent, d = document.createElement('div'); if (!i || i.state === 'hidden') continue;
      if (isReady(i)) { const a = document.createElement('a'); a.href = '#' + id; a.textContent = name; d.append(a, ', ' + size(i.bytes).replace(' ', '\u00a0')); } else d.textContent = name + ', coming'; td.append(d);
    }
  }
  const mine = Object.keys(items).find((id) => isReady(items[id]) && $(`.card[data-item="${id}"]`)?.dataset.for === {windows: 'pc', android: 'android'}[me.kind]), now = $('#now a');
  if (mine && !inOwnApp()) { now.href = '#' + mine; $('b', now).textContent = me.kind === 'windows' ? 'DOWNLOADS FOR THIS PC' : 'THE ANDROID APP'; } $('#now').hidden = false;
  const zip = Object.values(items).find((i) => isReady(i) && /\.zip$/.test(i.file)); if (zip) $('#hash').textContent = `certutil -hashfile ${zip.file} SHA256`;
}
fetch('versions.json', {cache: 'no-cache'}).then((r) => { if (!r.ok) throw 0; return r.json(); }).then(show, () => show(null));
