// core/leave/leave.js: leaving a game gives everything back: the loop stops, the sound stops, the graphics memory is freed at once. A page the browser only puts aside (Back and Forward) is paused and goes on where it was. Plain ES module, no imports, no game words.
// Why: a family stays in one tab and goes lobby > game > lobby > next game. A page that is left, or a frame that is taken away, frees its drawing context only when the browser gets round to it.
//
//   const out = leaving({ renderer: r, sounds: [() => ac, () => Sound.all] });   // a function where the thing is made later (sound starts with the first tap); one thing or a list of them
//   function frame(now) { out.raf(frame); ... }                   // instead of requestAnimationFrame: no new picture is asked for once the page is left
//   out.add(() => clearInterval(t));                              // anything else to stop for good: timers, workers, sockets, the camera
//
// pagehide with persisted: the page is put aside, nothing is freed, the round goes on when it comes back. pagehide without it: gone, everything is freed.
// Loaded afresh only when it must be: the graphics were lost while the page was aside, or a page that said goodbye for good is visible again after all.
// freeTree(object) is for PLAY AGAIN: buffers and materials of things made for one round.   Tested with stubs in leave.test.mjs.

export function leaving({ renderer = null, sounds = [], stop = [], win = globalThis.window } = {}) {
  const get = (x) => (typeof x === 'function' ? x() : x), stops = [...stop], held = new Set(); let state = 'on', reloading = false, next = null, asked = 0, watched = null;   // state: on, aside, gone
  const safe = (f) => { try { const p = f(); p?.catch?.(() => {}); return p; } catch (e) { /* one part that fails must not keep the others */ } };
  const each = (f) => { for (const s of sounds) safe(() => { const x = get(s); for (const c of x?.[Symbol.iterator] ? [...x] : [x]) if (c) safe(() => f(c)); }); };
  // a picture can be asked for while the page is left (the loop asks first, then draws): it is kept for the way back
  const raf = (fn) => { next = fn; if (state === 'on') asked = win.requestAnimationFrame(fn); return asked; };
  const again = () => { if (reloading) return; reloading = true; win.location.reload(); };
  function aside() {
    if (state !== 'on') return; state = 'aside'; win.cancelAnimationFrame(asked);
    each((c) => { if (!c.dispose && c.state === 'running') { held.add(c); return c.suspend(); } });   // only what was sounding: a sound the player paused stays paused. audio/sound.js (it has dispose) goes quiet and comes back by itself
    const cv = safe(() => get(renderer)?.domElement); if (cv && cv !== watched) { watched = cv; cv.addEventListener?.('webglcontextlost', () => { if (state === 'on') again(); }); }   // the news can come a moment after the page is back
  }
  function leave() {
    if (state === 'gone') return; state = 'gone'; win.cancelAnimationFrame(asked);
    for (const f of stops) safe(f);
    each((c) => (c.dispose ? c.dispose() : c.close && c.state !== 'closed' ? c.close() : null));
    safe(() => { const r = get(renderer); if (!r) return; r.setAnimationLoop?.(null); r.dispose?.(); r.forceContextLoss?.(); });   // losing the context frees every buffer, picture and target in one go
  }
  function comeBack() {
    if (state === 'on') return;
    if (state === 'gone' || safe(() => get(renderer)?.getContext?.().isContextLost())) { again(); return; }
    state = 'on'; for (const c of held) safe(() => c.resume()); held.clear(); if (next) raf(next);
  }
  win.addEventListener('pagehide', (e) => (e?.persisted ? aside() : leave()));
  win.addEventListener('pageshow', (e) => { if (e.persisted) comeBack(); });
  win.document.addEventListener('visibilitychange', () => { if (!win.document.hidden) comeBack(); });   // some phones say pagehide on an app switch and never pageshow: never a dead picture
  return { raf, leave, add: (f) => { stops.push(f); return f; }, get left() { return state !== 'on'; } };
}

// frees what `root` holds on the graphics card. keep(thing) => true for a geometry, material or picture that others still use; pictures are only freed when asked for (they are nearly always shared)
export function freeTree(root, { keep = () => false, pictures = false } = {}) {
  const done = new Set(), free = (x) => { if (!x || done.has(x) || keep(x)) return; done.add(x); x.dispose?.(); };
  root.traverse((o) => { free(o.geometry); for (const m of [].concat(o.material || [])) { if (pictures) for (const v of Object.values(m)) if (v?.isTexture) free(v); free(m); } if (o.isInstancedMesh || o.isSkinnedMesh) free(o.isInstancedMesh ? o : o.skeleton); });
  root.removeFromParent?.(); return done.size;
}
