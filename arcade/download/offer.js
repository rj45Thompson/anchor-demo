// A game's own page may offer its PC version: offer('suds-pc') gives {href, text} on a Windows PC when that download is ready, and null everywhere else
// (another device, not ready yet, no internet, or inside our own apps). One source of truth: versions.json.
export async function offer(item, {ua = navigator.userAgent, win = globalThis, get = (u) => fetch(u, {cache: 'no-cache'})} = {}) {
  if (win.AppHost || win.ARCADE_PC || !/Windows NT/.test(ua)) return null;
  try { const r = await get(new URL('./versions.json', import.meta.url).href), i = r.ok && (await r.json()).items[item]; if (!i || i.state !== 'ready') return null; return {href: new URL('./#' + item, import.meta.url).href, text: i.bytes >= 1e9 ? (i.bytes / 1e9).toFixed(1) + ' GB' : Math.round(i.bytes / 1e6) + ' MB'}; } catch { return null; }
}
