// URL switches every kit game answers the same way:  ?short=1 (skip the menu, a short match, for tests)  &seed=7  &players=3  &cpu=1  &attract=1  &rung=3 (test: open that ladder rung)
export function readQuery(search = globalThis.location?.search || '') {
  const q = new URLSearchParams(search), num = (k, d) => (q.has(k) && Number.isFinite(+q.get(k)) ? +q.get(k) : d);
  return { short: q.get('short') === '1', attract: q.get('attract') === '1', seed: num('seed', 0), players: num('players', 0), cpu: num('cpu', -1), rung: num('rung', 0) };
}
