// core/leave/leave.js: leaving a game gives everything back: the loop stops, the sound stops, the graphics memory is freed at once, and a page the browser brings back is started afresh. Plain ES module, no imports, no game words.
// Why: a family stays in one tab and goes lobby > game > lobby > next game. A page that is left, or a frame that is taken away, frees its drawing context only when the
// browser gets round to it, and a page kept in the browser's back/forward store keeps all of it.
//
//   const out = leaving({ renderer: r, sounds: [() => ac] });     // a function where the thing is made later (sound starts with the first tap)
//   function frame(now) { out.raf(frame); ... }                   // instead of requestAnimationFrame: no new picture is asked for once the page is left
//   out.add(() => clearInterval(t));                              // anything else to stop: timers, workers, sockets, the camera
//
// When the browser brings the page back (pageshow with persisted, or it is simply visible again after a false goodbye) the page is loaded afresh: its graphics are gone.
// A game that can build itself again gives back: () => {...} instead; it runs once, and the loop goes on by itself.
// freeTree(object) is for PLAY AGAIN: buffers and materials of things made for one round.   Tested with stubs in leave.test.mjs.

export function leaving({ renderer = null, sounds = [], stop = [], back = null, win = globalThis.window } = {}) {
  const get = (x) => (typeof x === 'function' ? x() : x), stops = [...stop]; let left = false, reloading = false, next = null, asked = 0;
  const safe = (f) => { try { const p = f(); p?.catch?.(() => {}); } catch (e) { /* one part that fails must not keep the others */ } };
  // a picture can be asked for while the page is left (the loop asks first, then draws): it is kept for the way back
  const raf = (fn) => { next = fn; if (!left) asked = win.requestAnimationFrame(fn); return asked; };
  function leave() {
    if (left) return; left = true; win.cancelAnimationFrame(asked);
    for (const f of stops) safe(f);
    for (const s of sounds) safe(() => { const c = get(s); if (c && c.state !== 'closed') return back ? c.suspend() : c.close(); });
    safe(() => { const r = get(renderer); if (!r) return; r.setAnimationLoop?.(null); if (!back) r.dispose?.(); r.forceContextLoss?.(); });   // losing the context frees every buffer, picture and target in one go
  }
  function comeBack() {
    if (!left || reloading) return;
    if (!back) { reloading = true; win.location.reload(); return; }
    left = false; safe(() => get(renderer)?.forceContextRestore?.()); for (const s of sounds) safe(() => get(s)?.resume?.()); safe(back); if (next) raf(next);
  }
  win.addEventListener('pagehide', leave);
  win.addEventListener('pageshow', (e) => { if (e.persisted) comeBack(); });
  win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden) comeBack(); });   // some phones say pagehide on an app switch and never pageshow: never a dead picture
  return { raf, leave, add: (f) => { stops.push(f); return f; }, get left() { return left; } };
}

// frees what `root` holds on the graphics card. keep(thing) => true for a geometry, material or picture that others still use; pictures are only freed when asked for (they are nearly always shared)
export function freeTree(root, { keep = () => false, pictures = false } = {}) {
  const done = new Set(), free = (x) => { if (!x || done.has(x) || keep(x)) return; done.add(x); x.dispose?.(); };
  root.traverse((o) => { free(o.geometry); for (const m of [].concat(o.material || [])) { if (pictures) for (const v of Object.values(m)) if (v?.isTexture) free(v); free(m); } if (o.isInstancedMesh || o.isSkinnedMesh) free(o.isInstancedMesh ? o : o.skeleton); });
  root.removeFromParent?.(); return done.size;
}
