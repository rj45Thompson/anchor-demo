// Which device is this, is its browser one we recommend, and what is there for it. One place for the download page, the lobby and a game's own page.
//   device()          -> {kind: windows | android | chromebook | iphone | mac | other, name: 'Firefox', good: true | false, old: true when a good browser only needs an update}
//   browserLine(d)    -> the one line for a browser we do not recommend, '' for a good one
//   offer('suds-pc')  -> {href, text, size} when that download is ready and made for this device, else null (also inside our own apps, and without internet)
// What is ready is said in versions.json and nowhere else. Newer graphics (WebGPU) by browser: https://web.dev/blog/webgpu-supported-major-browsers
const FOR = {'arcade-pc': 'windows', 'suds-pc': 'windows', 'arcade-android': 'android'};
const num = (re, ua) => { const m = re.exec(ua); return m ? +m[1] : 0; };

export function device(n = navigator) {
  const ua = n.userAgent || '', ios = /iPad|iPhone|iPod/.test(ua) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1);   // an iPad says it is a Mac
  const kind = ios ? 'iphone' : /Android/.test(ua) ? 'android' : /\bCrOS\b/.test(ua) ? 'chromebook' : /Windows/.test(ua) ? 'windows' : /Macintosh/.test(ua) ? 'mac' : 'other';
  const name = /FBAN|FBAV|Instagram|; wv\)/.test(ua) ? 'inapp' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Edg(e|A|iOS)?\//.test(ua) ? 'Edge' : /OPR\/|OPT\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /YaBrowser|Vivaldi|DuckDuckGo|UCBrowser|MiuiBrowser/.test(ua) ? 'other'
    : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari/.test(ua) && /Version\//.test(ua) ? 'Safari' : 'other';
  if (ios) { const v = num(/Version\/(\d+)/, ua) || num(/OS (\d+)_/, ua); return {kind, name, good: name === 'Safari' && v >= 26, old: name === 'Safari' && v < 26}; }
  const fits = name === 'Chrome' || name === 'Edge', v = num(/Chrome\/(\d+)/, ua), need = kind === 'android' ? 121 : 113;   // from these versions on the newer graphics are there
  return {kind, name, good: fits && v >= need, old: fits && v < need};
}

export function browserLine(d) {
  if (d.good) return '';
  if (d.kind === 'iphone') return d.old ? 'The games look best from iOS 26 on. On an older one they should still work.' : 'On an iPhone or iPad the games run best in Safari, from iOS 26 on.';
  if (d.old) return `Your ${d.name} is an old version. Update it and the games look better.`;
  const best = 'The games run best in Chrome or Edge.';
  return d.name === 'inapp' ? 'You are inside another app. ' + best : d.name === 'Firefox' ? 'Firefox should work, we do not test it. ' + best : d.name === 'Safari' ? 'Safari on a Mac should work, we do not test it. ' + best : 'This browser should work, we do not test it. ' + best;
}

export const size = (b) => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.round(b / 1e6) + ' MB';
export const inOwnApp = (win = globalThis) => !!(win.AppHost || win.ARCADE_PC) || /\bArcadeApp\b/.test(win.navigator?.userAgent || '');   // our apps, and the live page opened inside them

export async function offer(item, {nav = navigator, win = globalThis, get = (u) => fetch(u, {cache: 'no-cache'})} = {}) {
  if (inOwnApp(win) || device(nav).kind !== FOR[item]) return null;
  try {
    const r = await get(new URL('./versions.json', import.meta.url).href), i = r.ok && (await r.json()).items[item]; if (!i || i.state !== 'ready') return null;
    return {href: new URL('./#' + item, import.meta.url).href, text: size(i.bytes), size: i.bytes};
  } catch { return null; }
}
