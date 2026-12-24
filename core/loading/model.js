// core/loading/model.js - the numbers behind every loading bar (no DOM, so node can test it).
// Rules (LOADING_ORDER.md): the percent comes from real steps (bytes, models, first drawing), never goes backwards,
// shows 100 only when the game answers to a tap (ready()), says "still working" when a step stalls, and an error is plain words + a retry.
export class LoadingModel {
  /** steps: [{id, weight}]  e.g. [{id:'files',weight:6},{id:'models',weight:3},{id:'first',weight:1}]. now(): ms clock (injectable for tests). */
  constructor(steps, { stallMs = 4000, now = () => Date.now() } = {}) {
    if (!Array.isArray(steps) || !steps.length) throw new Error('LoadingModel needs at least one step');
    this.steps = steps.map((s) => ({ id: s.id, weight: Math.max(0.0001, +s.weight || 1), f: 0 }));
    for (const s of this.steps) if (this.steps.filter((o) => o.id === s.id).length > 1) throw new Error('duplicate step ' + s.id);
    this.total = this.steps.reduce((a, s) => a + s.weight, 0);
    this.stallMs = stallMs; this.now = now;
    this.shown = 0; this.isReady = false; this.error = null; this.t0 = now(); this.lastMove = this.t0; this.listeners = [];
  }
  step(id) { const s = this.steps.find((x) => x.id === id); if (!s) throw new Error('unknown step ' + id); return s; }
  /** f in 0..1 for one step; a step never goes back either. */
  progress(id, f) { const s = this.step(id); f = Math.min(1, Math.max(0, +f || 0)); if (f > s.f) { s.f = f; this._moved(); } return this.percent; }
  done(id) { return this.progress(id, 1); }
  /** The game answers to a tap now: only this allows 100. */
  ready() { for (const s of this.steps) s.f = 1; this.isReady = true; this._moved(true); return this.percent; }
  fail(words, retry) { this.error = { words: String(words || 'Something went wrong while loading.'), retry: typeof retry === 'function' ? retry : null }; this._emit(); }
  /** after TRY AGAIN: forget the error, keep what already loaded (the bar must not go backwards). */
  clearError() { this.error = null; this.lastMove = this.now(); this._emit(); }
  get raw() { return this.steps.reduce((a, s) => a + s.f * s.weight, 0) / this.total; }
  /** whole percent 0..100. Never backwards; 99 at most until ready(). */
  get percent() { const cap = this.isReady ? 100 : 99; const p = Math.min(cap, Math.floor(this.raw * 100 + 1e-9)); if (p > this.shown) this.shown = p; return this.shown; }
  get stalled() { return !this.isReady && !this.error && this.now() - this.lastMove >= this.stallMs; }
  /** what the view says under the bar: words, no codes. */
  get label() { return this.error ? this.error.words : this.isReady ? 'READY' : this.stalled ? 'STILL WORKING' : 'LOADING'; }
  onChange(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter((x) => x !== fn); }; }
  _moved(force) { const before = this.shown; this.percent; if (force || this.shown !== before) this.lastMove = this.now(); this._emit(); }
  _emit() { for (const fn of this.listeners) try { fn(this); } catch {} }
}

/** Download files and report real bytes: files = [url...] or [{url, bytes}] (bytes = expected size if no Content-Length).
 *  Resolves with the Response objects' array buffers by url; onFraction(f) gets 0..1 of ALL bytes. fetchImpl injectable for tests. */
export async function fetchAll(files, onFraction, fetchImpl = (typeof fetch === 'function' ? fetch : null)) {
  const list = files.map((f) => (typeof f === 'string' ? { url: f, bytes: 0 } : f)); const got = new Map(), size = new Map(), out = {};
  const report = () => { let have = 0, want = 0; for (const f of list) { have += got.get(f.url) || 0; want += Math.max(size.get(f.url) || f.bytes || 0, got.get(f.url) || 0, 1); } onFraction(Math.min(1, have / want)); };
  await Promise.all(list.map(async (f) => {
    const r = await fetchImpl(f.url); if (!r.ok) throw new Error(f.url + ' ' + r.status);
    size.set(f.url, +r.headers.get('content-length') || f.bytes || 0);
    if (!r.body || !r.body.getReader) { out[f.url] = await r.arrayBuffer(); got.set(f.url, out[f.url].byteLength); size.set(f.url, out[f.url].byteLength); report(); return; }
    const rd = r.body.getReader(), chunks = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); n += value.byteLength; got.set(f.url, n); report(); }
    const all = new Uint8Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.byteLength; } out[f.url] = all.buffer; size.set(f.url, n); report();
  }));
  return out;
}

/** Should the short film run at all? (LOADING_ORDER.md rule 4: never slow loading down.) env is injectable for tests.
 *  elapsedMs/expectedMs: how long this load has taken / will take; second visits under 3 s get no film. */
export function filmAllowed({ secondVisit = false, expectedMs = Infinity, saveData = false, lowPower = false, reducedMotion = false } = {}) {
  if (saveData || lowPower || reducedMotion) return false;
  if (secondVisit && expectedMs < 3000) return false;
  return true;
}
export function filmEnv(w = (typeof window !== 'undefined' ? window : null)) {
  if (!w) return {};
  const nav = w.navigator || {}, c = nav.connection || {};
  return { saveData: !!c.saveData, lowPower: (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory || 8) <= 2, reducedMotion: !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) };
}
/** one line of at most six words, changing every 4 s */
export function tipAt(lines, ms) { const ok = (lines || []).filter((l) => String(l).trim().split(/\s+/).length <= 6); return ok.length ? ok[Math.floor(ms / 4000) % ok.length] : ''; }
