// the version check (lobby redo 12-29): the floor is wider than the live street and positions go through floor.js toServer, so an OLD lobby page that is still open
// would mix its raw street positions with the new pages' mapped ones. The server is not touched: the page itself asks the static file arcade/version.json
// (same origin, never cached) when it opens, every 5 minutes and when the tab comes back, and reloads itself when the build there is not its own.
// Pages open from before this file existed cannot do this; they leave when their tab is reloaded.
export const BUILD = '2027-01-01-lobby-look-1';
export const stale = (local, remote) => typeof remote === 'string' && remote.length > 0 && remote !== local;
export async function check(fetchFn, url, local = BUILD) {
  try { const r = await fetchFn(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), {cache: 'no-store'}); if (!r.ok) return false; const j = await r.json(); return stale(local, j && j.build); } catch (_) { return false; }   // offline or no file: keep playing
}
export function watch({fetchFn = globalThis.fetch && globalThis.fetch.bind(globalThis), url = new URL('./version.json', import.meta.url).href, reload = () => location.reload(), every = 300000, doc = globalThis.document, local = BUILD} = {}) {
  if (!fetchFn) return () => {};
  const go = async () => { if (await check(fetchFn, url, local)) reload(); };
  go(); const id = setInterval(go, every), vis = () => { if (doc && !doc.hidden) go(); };
  if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', vis);
  return () => { clearInterval(id); if (doc && doc.removeEventListener) doc.removeEventListener('visibilitychange', vis); };
}
