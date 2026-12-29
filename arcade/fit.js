// One small script for every page a link can land on (the arcade, a cabinet's own page, Boss Ripper): fill the screen,
// not the part of it under the browser's address bar.
//  - --fs-w / --fs-h follow visualViewport (so a page can size to what is really visible, not to 100vh)
//  - the first tap asks for full screen (address bar gone) and, if the phone is held sideways, to stay sideways; refused = nothing happens
//  - a page opened by itself (not inside the arcade's frame) gets ONE small Back button: 45% opaque, whole when pressed
// <script src="../arcade/fit.js" data-back="none"> leaves the Back button to the page (Boss Ripper has its own menus).
// <script data-prompt="none"> keeps the full-screen words (the pill, the iPhone's Add to Home Screen line) off the page: the page says it in
// its own menu (arcFit.canFull, arcFit.ios, arcFit.installed()). The first tap still asks for full screen.
// A navigation always ends full screen, so on a phone a page marked data-shell (the arcade, the school) never navigates: it becomes a
// SHELL, and the hall, the games and the way back all load in one same-origin frame inside it. The hall is unloaded while a game runs.
(function () {
  'use strict';
  if (window.arcFit) return;
  var d = document, de = d.documentElement, me = d.currentScript, mySrc = me ? me.src : location.href,   // read now: a later <base href> moves me.src
    inFrame = window.parent !== window;
  // The web host now and then answers 503 for one file; a module page then hangs on its loading bar for ever. If one of the page's own scripts
  // fails while the page starts (first 30 s), load the page again, at most three times.
  var again = false, tries = 'fitAgain:' + location.pathname;
  function failed(u) {
    if (again || performance.now() > 30000 || (u && new URL(u, location.href).origin !== location.origin)) return;
    var n = 3; try { n = +sessionStorage.getItem(tries) || 0; if (n < 3) sessionStorage.setItem(tries, n + 1); } catch (e) { /* no storage: no second try, or it could loop */ }
    if (n < 3) { again = true; setTimeout(function () { location.reload(); }, 700 * (n + 1)); }
  }
  window.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'SCRIPT' && (t.src || t.type === 'module')) failed(t.src); }, true);   // an inline module (arcade/play.html) whose import failed has no src
  window.addEventListener('unhandledrejection', function (e) { if (/dynamically imported module|Importing a module script failed/i.test(String(e.reason && e.reason.message))) failed(''); });
  setTimeout(function () { if (!again) try { sessionStorage.removeItem(tries); } catch (e) { /* nothing kept */ } }, 31000);
  var touchy = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  var shellWin = null; try { if (inFrame && window.top.__arcShell) shellWin = window.top; } catch (e) { /* framed by another site */ }
  var css = d.createElement('style');
  // the Back button is a picture (ui/back*.webp: a steel plate made with SDXL 1.0, the word baked in); its text is kept, unseen, for readers and tests
  function art(state) { return new URL('ui/back' + state + '.webp', mySrc).href; }
  css.textContent = ':root{--fs-w:100vw;--fs-h:100vh;--fs-h:100dvh}' +
    '#fsBack{position:fixed;z-index:2147483000;top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));box-sizing:border-box;width:87px;min-width:44px;height:44px;margin:0;padding:0;overflow:hidden;' +
    '-webkit-appearance:none;appearance:none;font:800 13px/1 system-ui,sans-serif;color:transparent;text-shadow:none;background:transparent url("' + art('') + '") center/contain no-repeat;border:0;border-radius:0;box-shadow:none;outline:0;opacity:.45;cursor:pointer;' +
    'touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:opacity .12s}' +
    '#fsBack:hover,#fsBack:focus-visible{opacity:1;background-image:url("' + art('-hover') + '")}' +
    '#fsBack:active{opacity:1;background-image:url("' + art('-down') + '")}';
  // <script data-page>: a page that is read or set up first. Its top line starts under the Back button and the full-screen pill stays off it.
  if (me && me.dataset.page !== undefined) css.textContent += 'html.fsPage{padding-top:calc(env(safe-area-inset-top) + 56px)}#fsPrompt{display:none!important}';
  (d.head || de).appendChild(css);

  function size() {
    var v = window.visualViewport;
    de.style.setProperty('--fs-w', (v ? v.width : innerWidth) + 'px');
    de.style.setProperty('--fs-h', (v ? v.height : innerHeight) + 'px');
  }
  size();
  addEventListener('resize', size);
  if (window.visualViewport) visualViewport.addEventListener('resize', size);

  // ---- the head: a fullscreen web manifest (Add to Home Screen opens without browser bars), theme colour, the iOS/Android "app" flags
  function meta(name, content) {
    if (d.querySelector('meta[name="' + name + '"]')) return;
    var m = d.createElement('meta'); m.name = name; m.content = content; (d.head || de).appendChild(m);
  }
  if (!d.querySelector('link[rel="manifest"]')) {
    var lk = d.createElement('link'); lk.rel = 'manifest';
    lk.href = (me && me.dataset.manifest) ? new URL(me.dataset.manifest, mySrc).href : new URL('manifest.webmanifest', mySrc).href;
    (d.head || de).appendChild(lk);
  }
  meta('theme-color', '#120d2a'); meta('mobile-web-app-capable', 'yes'); meta('apple-mobile-web-app-capable', 'yes');
  meta('apple-mobile-web-app-status-bar-style', 'black'); meta('color-scheme', 'dark');

  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var installed = function () { return matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true; };
  var landscapeOnly = !!(me && me.dataset.orient === 'landscape');
  var canFull = !!(de.requestFullscreen && d.fullscreenEnabled !== false);

  // el goes full screen (hides the address bar); a phone held sideways (or a page that says data-orient="landscape") is asked to stay so. Any refusal is fine.
  function full(el) {
    el = el || de;
    if (d.fullscreenElement || !el.requestFullscreen) return;
    var r;
    try { r = el.requestFullscreen({navigationUI: 'hide'}); } catch (e) { return; }
    var sideways = innerWidth > innerHeight || landscapeOnly;
    if (r && r.then) r.then(function () {
      if (sideways && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
    }).catch(function () {});
  }
  var api = window.arcFit = {full: full, size: size, canFull: canFull, ios: ios, installed: installed};
  // where a 44px tab can stand without lying on one of the page's own controls: the first free place from a short list, the top middle first.
  // doc: the page whose controls count; dx, dy: where that page's corner is on this screen; skip: the tab itself
  // the page changed since the last placement (words, controls, size): the chip's place is only worked out again then
  var ver = 1; api.dirty = function () { ver++; };
  addEventListener('resize', api.dirty);
  try { new MutationObserver(function () { ver++; }).observe(d.documentElement, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden']}); } catch (e) {}
  // plates (the hall's back arrow asks for it): the small plate under a word, and a picture, count as well as the word itself
  api.spot = function (doc, dx, dy, skip, bw, pref, plates) {
    bw = bw || 44;
    var W = innerWidth, H = innerHeight, w = doc.defaultView;
    // cheap first: every rectangle is read once, nothing is written; the costly questions (style, what is on top, text rectangles) are asked only of what lies under a place being tried, and the first free place wins
    var els = doc.querySelectorAll('button,a[href],input,select,textarea,summary,[role=button],[onclick],.btn,[class*=btn],[class*=button],[id*=btn]'), ctl = [];
    for (var i = 0; i < els.length; i++) {
      var e = els[i], b = e.getBoundingClientRect();
      if (e === skip || e.id === 'fsBack' || e.id === 'fsPrompt' || !b.width || !b.height || (b.width > W * 0.9 && b.height > H * 0.6)) continue;
      ctl.push({e: e, b: b, ok: 0});   // ok: 0 not asked yet, 1 blocks, -1 does not
    }
    var tw = doc.createTreeWalker(doc.body || doc.documentElement, 4), tn, seen = 0, txt = [], okP = new Map(), prc = new Map();
    while ((tn = tw.nextNode()) && seen++ < 4000) {
      if (!tn.nodeValue || !tn.nodeValue.trim()) continue;
      var pe = tn.parentElement; if (!pe || pe === skip) continue;
      var pr = prc.get(pe); if (!pr) { pr = pe.getBoundingClientRect(); prc.set(pe, pr); }
      txt.push({n: tn, p: pe, r: pr});
    }
    // the plate a word stands on: the nearest small parent with a border, a picture or a plain colour (a faint gradient strip is none)
    var plateOf = function (p) {
      for (var q = p, n = 0; q && q !== doc.body && n < 4; q = q.parentElement, n++) {
        var r = q.getBoundingClientRect(); if (r.height > 120 || r.width > W * 0.6) return null;
        var s = w.getComputedStyle(q), a = /rgba\([^)]*, ([\d.]+)\)/.exec(s.backgroundColor);
        if (s.borderImageSource !== 'none' || /url\(/.test(s.backgroundImage) || (s.backgroundColor !== 'transparent' && (!a || +a[1] > 0.2)) || (parseFloat(s.borderTopWidth) > 0 && !/, 0\)$/.test(s.borderTopColor))) return r;
      }
      return null;
    }, pics = plates ? [].map.call(doc.querySelectorAll('img'), function (e) { return {e: e, r: e.getBoundingClientRect()}; }).filter(function (o) { return o.e !== skip && o.r.width > 8 && o.r.width < W * 0.6 && o.r.height > 8 && o.r.height < 120; }) : [];
    var hit = function (x, y, x2, y2, a, m) { return x < a.right + m && x2 > a.left - m && y < a.bottom + m && y2 > a.top - m; };
    var blocked = function (x, y) {
      var x2 = x + bw, y2 = y + 44, k, o, b2, c;
      for (k = 0; k < ctl.length; k++) {
        o = ctl[k]; b2 = o.b; if (o.ok < 0 || !hit(x - dx, y - dy, x2 - dx, y2 - dy, b2, 6)) continue;
        if (!o.ok) {
          c = w.getComputedStyle(o.e); o.ok = -1;
          if (!(c.visibility === 'hidden' || c.display === 'none' || c.pointerEvents === 'none' || +c.opacity === 0)) {
            var on = doc.elementFromPoint(Math.min(Math.max(b2.left + b2.width / 2, 0), w.innerWidth - 1), Math.min(Math.max(b2.top + b2.height / 2, 0), w.innerHeight - 1));
            if (!(on && on !== o.e && !o.e.contains(on) && on !== skip)) o.ok = 1;   // under a menu or a card: it cannot be pressed now
          }
        }
        if (o.ok > 0) return true;
      }
      for (k = 0; k < txt.length; k++) {   // the page's own words count too: a chip never stands on text
        o = txt[k]; if (o.bad || !hit(x - dx, y - dy, x2 - dx, y2 - dy, o.r, 40)) continue;
        var ok = okP.get(o.p);
        if (ok === undefined) { ok = !(o.p.closest && o.p.closest('#fsBack,#fsTab,#fsPrompt,script,style,noscript')); if (ok) { var pc = w.getComputedStyle(o.p); ok = !(pc.visibility === 'hidden' || pc.display === 'none' || +pc.opacity === 0); } okP.set(o.p, ok); }
        if (!ok) { o.bad = 1; continue; }
        if (plates) { if (o.pl === undefined) o.pl = plateOf(o.p); if (o.pl && hit(x - dx, y - dy, x2 - dx, y2 - dy, o.pl, 0)) return true; }
        if (!o.rs) { var rg = doc.createRange(); rg.selectNodeContents(o.n); o.rs = rg.getClientRects(); }
        for (var q = 0; q < o.rs.length; q++) { var t = o.rs[q]; if (t.width < 2 || t.height < 2 || t.right < 0 || t.bottom < 0 || t.left > W || t.top > H) continue; if (x < t.right + dx + 4 && x2 > t.left + dx - 4 && y < t.bottom + dy + 4 && y2 > t.top + dy - 4) return true; }
      }
      for (k = 0; k < pics.length; k++) if (hit(x - dx, y - dy, x2 - dx, y2 - dy, pics[k].r, 0) && (!pics[k].e.checkVisibility || pics[k].e.checkVisibility({opacityProperty: true, visibilityProperty: true}))) return true;
      return false;
    };
    var cs = getComputedStyle(document.documentElement), top = parseFloat(cs.getPropertyValue('--fs-sat')) || 0;
    var at = [[W / 2 - bw / 2, top], [W * 0.3 - bw / 2, top], [W * 0.7 - bw / 2, top], [0, H * 0.3], [W - bw, H * 0.3], [0, H * 0.45], [W - bw, H * 0.45], [0, top], [W - bw, top], [0, H * 0.18], [W - bw, H * 0.18]];
    for (var gy = 0; gy < H - 44; gy += 46) { at.push([0, gy], [W - bw, gy]); } for (var gx = 0; gx < W - bw; gx += 46) at.push([gx, top], [gx, H - 44]);
    if (pref) at = (pref[0].length ? pref : [pref]).concat(at);   // one place, or a list of them, best first
    for (var kk = 0; kk < at.length; kk++) if (!blocked(at[kk][0], at[kk][1])) return [Math.round(at[kk][0]), Math.round(at[kk][1])];
    return [0, Math.round(H * 0.3)];
  };
  (d.head || de).appendChild((function () { var s = d.createElement('style'); s.textContent = ':root{--fs-sat:env(safe-area-inset-top)}'; return s; })());

  if (shellWin) {
    // inside the shell every request for full screen is the shell's, so it outlives this page; a tap here asks, as on a page of its own
    api.full = function () { shellWin.arcFit.full(); };
    Element.prototype.requestFullscreen = function (o) { return shellWin.document.fullscreenElement ? Promise.resolve() : shellWin.document.documentElement.requestFullscreen(o); };
    var tap = function (e) { if (e.type === 'keydown' && (e.key === 'Escape' || e.key === 'Back')) return; if (!shellWin.document.fullscreenElement) shellWin.arcFit.full(); };
    ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (t) { addEventListener(t, tap, true); });
    // a link out of the arcade (the front page, another site) takes the whole tab with it
    addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target) return;
      var u = new URL(a.href), root = new URL('../', mySrc).pathname;
      if (u.origin !== location.origin || u.pathname === root || u.pathname === root + 'index.html') a.target = '_top';
    }, true);
  }

  // a touch screen, a page of its own (the arcade takes a game in its frame full screen itself), not already an installed app
  var pill = null;
  // WHERE THE PILL STANDS (B35 and the pill check): it stands only on a spot with no visible text, button or input under it. Today's place first (top centre), then top right and top left
  // below the Back tab, then bottom centre. It is decided when it shows and when the page changes (resize, a new card or view): it moves only if something now lies under it, and
  // it never jumps otherwise. No free spot: it does not show at all (the first tap still asks for full screen).
  var TOPY = 'calc(max(8px,env(safe-area-inset-top)) + 52px)', TOPY2 = 'calc(max(8px,env(safe-area-inset-top)) + 56px)', BOTY = 'calc(max(12px,env(safe-area-inset-bottom)))';
  var PILL_SPOTS = [         // top centre, top right, top left (under the Back tab), bottom right, bottom left, bottom centre
    'left:50%;right:auto;bottom:auto;transform:translateX(-50%);top:' + TOPY,
    'left:auto;right:8px;bottom:auto;transform:none;top:' + TOPY,
    'left:8px;right:auto;bottom:auto;transform:none;top:' + TOPY2,
    'left:auto;right:8px;top:auto;transform:none;bottom:' + BOTY,
    'left:8px;right:auto;top:auto;transform:none;bottom:' + BOTY,
    'left:50%;right:auto;top:auto;transform:translateX(-50%);bottom:' + BOTY
  ];
  // free = nothing visible under it that a player reads or taps (words by the box of the words, buttons, links, inputs) AND it crosses no frame edge: a card or panel with a border or
  // a border-image counts as taken when the pill touches its frame (a pill wholly outside is free; wholly inside, over no words, is free too).
  // The page may hold the game in a frame (arcade/play.html): the words and buttons that matter are then INSIDE the frame. A same-origin frame is read like the page itself (its boxes moved by the
  // frame's position and scale); a frame that cannot be read (another origin, not loaded yet) makes the spot "unknown": then only the two bottom corners (spots 3 and 4) are used.
  function pillScan(doc, win, r, tx, depth, st) {
    var ours = '#fsPrompt,#fsBack,#fsTab,#fsHint,script,style,noscript', W = win.innerWidth, H = win.innerHeight;
    var box = function (b) { return { left: b.left * tx.s + tx.x, right: b.right * tx.s + tx.x, top: b.top * tx.s + tx.y, bottom: b.bottom * tx.s + tx.y, width: b.width * tx.s, height: b.height * tx.s }; };
    var ov = function (b0) { var b = box(b0); return b.width > 0 && b.height > 0 && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top; };
    var shown = function (e) { var c = win.getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && parseFloat(c.opacity) > 0.05; };
    var framed = function (c) {
      if (c.borderImageSource && c.borderImageSource !== 'none') return true;
      var sides = ['Top', 'Right', 'Bottom', 'Left'];
      for (var q = 0; q < 4; q++) if (parseFloat(c['border' + sides[q] + 'Width']) > 0 && c['border' + sides[q] + 'Style'] !== 'none' && !/transparent|, 0\)$/.test(c['border' + sides[q] + 'Color'])) return true;
      return false;
    };
    var tw = doc.createTreeWalker(doc.body, 4), n;                                  // the words on the page, by the box of the words themselves
    while ((n = tw.nextNode())) {
      if (!/\S/.test(n.nodeValue)) continue;
      var p = n.parentElement; if (!p || !ov(p.getBoundingClientRect()) && p.getBoundingClientRect().height < 400 || (p.closest && p.closest(ours)) || !shown(p)) continue;
      var rg = doc.createRange(); rg.selectNodeContents(n); var rs = rg.getClientRects();
      for (var i = 0; i < rs.length; i++) if (ov(rs[i])) return false;
    }
    var es = doc.querySelectorAll('button,a[href],input,select,textarea,[role=button]');
    for (var j = 0; j < es.length; j++) { var e = es[j]; if (!ov(e.getBoundingClientRect()) || (e.closest && e.closest(ours)) || !shown(e)) continue; return false; }
    var pics = doc.querySelectorAll('img,svg');
    for (var pi = 0; pi < pics.length; pi++) { var pe = pics[pi], pb = pe.getBoundingClientRect(); if (pb.width >= 24 && pb.height >= 24 && !(pb.width > W * 0.9 && pb.height > H * 0.8) && ov(pb) && !(pe.closest && pe.closest(ours)) && shown(pe)) return false; }      // a picture under it counts too
    var all = doc.body.querySelectorAll('*');
    if (all.length < 3000) for (var k = 0; k < all.length; k++) {
      var f = all[k], b = f.getBoundingClientRect(); if (b.width < 24 || b.height < 24 || (b.width > W * 0.9 && b.height > H * 0.8) || !ov(b) || f.id === 'fsPrompt' || (f.closest && f.closest(ours))) continue;
      var cs = win.getComputedStyle(f); if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05 || !framed(cs)) continue;
      var bb = box(b), m = 12, inside = r.left >= bb.left + m && r.right <= bb.right - m && r.top >= bb.top + m && r.bottom <= bb.bottom - m;
      if (!inside) return false;                                                    // it touches a frame edge
    }
    if (depth < 2) {
      var fr = doc.querySelectorAll('iframe,frame');
      for (var q2 = 0; q2 < fr.length; q2++) {
        var fe = fr[q2], fb = fe.getBoundingClientRect(); if (!ov(fb) || fb.width < 40 || fb.height < 40 || !shown(fe)) continue;
        var cd = null, cw = null; try { cd = fe.contentDocument; cw = fe.contentWindow; } catch (x) { cd = null; }
        if (!cd || !cd.body || !cw || !cw.innerWidth || cd.readyState === 'loading') { st.unknown = true; continue; }
        var sc = fb.width / cw.innerWidth || 1; if (api.pillQuick) api.pillQuick(cd);
        if (!pillScan(cd, cw, r, { s: tx.s * sc, x: tx.x + fb.left * tx.s, y: tx.y + fb.top * tx.s }, depth + 1, st)) return false;
      }
    }
    return true;
  }
  var pillStats = api.pillStats = {n: 0, ms: 0, max: 0};
  function pillFree(r, k) { var t0 = performance.now(); try { return pillFree0(r, k); } finally { var dt = performance.now() - t0; pillStats.n++; pillStats.ms += dt; if (dt > pillStats.max) pillStats.max = dt; } }
  function pillFree0(r, k) {
    var st = { unknown: false };
    try { if (!pillScan(d, window, r, { s: 1, x: 0, y: 0 }, 0, st)) return false; } catch (x) { return true; }
    return !(st.unknown && (k === undefined || k < 3 || k > 4));                      // a frame it could not read: only the bottom corners
  }
  api.pillFree = function (r, k) { return pillFree(r, k); };      // for the pill checks
  function pillPlace(force) {
    if (!pill) return false;
    if (!force && pill.dataset.spot) { pill.style.display = 'block'; if (pillFree(pill.getBoundingClientRect(), parseInt(pill.dataset.spot, 10))) return true; }      // free where it is: no jump
    for (var nar = 0; nar < 2; nar++) {                                           // the full pill in every spot first, then the narrower one (about 130 px)
      pill.style.width = nar ? '130px' : '187px'; pill.style.height = nar ? '24px' : '34px';
      for (var k = 0; k < PILL_SPOTS.length; k++) {
        pill.style.cssText += ';' + PILL_SPOTS[k]; pill.style.display = 'block';
        if (pillFree(pill.getBoundingClientRect(), k)) { pill.dataset.spot = k + (nar ? 'n' : ''); return true; }
      }
    }
    delete pill.dataset.spot; return false;
  }
  function pillWatch() {
    clearTimeout(pillWatch.t); var again = function (ms) { if (ms && ms.every(function (m) { return m.target === pill; })) return; clearTimeout(pillWatch.q); pillWatch.q = setTimeout(function () { if (pill && pill.style.display !== 'none') { if (!pillPlace(false)) pill.style.display = 'none'; } }, 250); };
    if (pillWatch.o) pillWatch.o.disconnect();
    try { pillWatch.o = new MutationObserver(again); pillWatch.o.observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] }); } catch (x) { /* no observer: the resize event still moves it */ }
    clearTimeout(pillWatch.i); pillWatch.fast = Date.now() + 2000; var look = function () {      // a card that fades or slides in under it changes no attribute: look every 0.1 s in the first 2 s and for 1 s after a tap or a turn of the phone, every 0.5 s after that; wait 10x as long as a look took when a heavy page makes it slow
      var t0 = performance.now(); if (pill && pill.style.display !== 'none' && !pillFree(pill.getBoundingClientRect(), parseInt(pill.dataset.spot, 10))) { if (!pillPlace(false)) pill.style.display = 'none'; }
      pillWatch.i = setTimeout(look, Math.max(Date.now() < pillWatch.fast ? 100 : 500, 10 * (performance.now() - t0)));
    }; pillWatch.i = setTimeout(look, 100);
    pillWatch.quick = function () { pillWatch.fast = Date.now() + 1000; clearTimeout(pillWatch.i); pillWatch.i = setTimeout(look, 60); };
    if (!pillWatch.tap) { pillWatch.tap = true; ['pointerdown', 'touchstart', 'orientationchange'].forEach(function (ev) { addEventListener(ev, function () { if (pill && pill.style.display !== 'none') pillWatch.quick(); }, true); }); }
    api.pillQuick = function (doc) { if (doc && !doc.__pq) { doc.__pq = 1; doc.addEventListener('pointerdown', function () { if (pill && pill.style.display !== 'none' && pillWatch.quick) pillWatch.quick(); }, true); } };
    pillWatch.t = setTimeout(function () { if (pillWatch.o) pillWatch.o.disconnect(); clearTimeout(pillWatch.i); }, 4200);
  }
  addEventListener('resize', function () { if (pill && pill.style.display !== 'none') { clearTimeout(pillWatch.q); pillWatch.q = setTimeout(function () { if (!pillPlace(false)) pill.style.display = 'none'; }, 250); } });
  function pillShow(on) {
    if (!pill) return;
    if (!on) { pill.style.display = 'none'; return; }
    if (!pillPlace(true)) { pill.style.display = 'none'; clearTimeout(pillShow.t); return; }      // nowhere free: not shown
    pill.style.opacity = '1'; clearTimeout(pillShow.t); pillShow.t = setTimeout(function () { pill.style.display = 'none'; if (pillWatch.o) pillWatch.o.disconnect(); }, 4000); pillWatch();
  }
  function ask() {
    if (!canFull || d.fullscreenElement) return;
    full(de);
  }
  if (touchy && !inFrame && !installed()) {
    if (canFull && !ios) {
      // the first tap, touch or key on any page asks; a tap after full screen was left by mistake asks again
      var go = function (e) { if (e.type === 'keydown' && (e.key === 'Escape' || e.key === 'Back')) return; ask(); };
      ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (t) { addEventListener(t, go, true); });
      d.addEventListener('fullscreenchange', function () { pillShow(!d.fullscreenElement); });
    }
    var mk = function () {
      if (!d.body || (me && me.dataset.prompt === 'none')) return;
      if (ios) {   // Safari has no full-screen API: Add to Home Screen is the way, said once, never in the way
        var seen = 0; try { seen = localStorage.getItem('arcFitHint'); } catch (x) {}
        if (seen || d.getElementById('fsHint')) return;
        var h = d.createElement('div'); h.id = 'fsHint';
        h.textContent = 'For full screen: tap Share, then Add to Home Screen';
        h.setAttribute('style', 'position:fixed;z-index:2147483000;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));max-width:min(92vw,330px);padding:10px 14px;border-radius:12px;background:#120d2aee;border:1px solid #8b7bd8;color:#fff;font:700 13px/1.25 system-ui,sans-serif;text-align:center;pointer-events:none');
        d.body.appendChild(h); try { localStorage.setItem('arcFitHint', '1'); } catch (x) {}
        setTimeout(function () { h.remove(); }, 12000);
        return;
      }
      if (!canFull || d.getElementById('fsPrompt')) return;
      pill = d.createElement('div'); pill.id = 'fsPrompt'; pill.textContent = 'TAP FOR FULL SCREEN';
      pill.setAttribute('style', 'position:fixed;z-index:2147482999;left:50%;transform:translateX(-50%);top:calc(max(8px,env(safe-area-inset-top)) + 52px);box-sizing:border-box;width:187px;height:34px;overflow:hidden;color:transparent;text-shadow:none;background:url("' + new URL('ui/fullscreen.webp', mySrc).href + '") center/contain no-repeat;font:800 12px/34px system-ui,sans-serif;white-space:nowrap;pointer-events:none;transition:opacity .6s');
      d.body.appendChild(pill);
      // the lobby's early-build sign stands in the same place for its first seconds: the pill waits until it is gone, so the two never lie on each other
      var signUp = function () { try { var q = parent.document.getElementById('arcSplash') || d.getElementById('arcSplash'); return !!q && !q.hidden; } catch (e) { return false; } };
      var tries = 0, born = Date.now(); (function later() { if ((signUp() && tries++ < 20) || (d.querySelector('iframe') && Date.now() - born < 1500)) { pill.style.display = 'none'; setTimeout(later, 300); } else pillShow(!d.fullscreenElement); })();      // a page that plays its game in a frame waits 1.5 s for the frame's content
    };
    if (d.body) mk(); else addEventListener('DOMContentLoaded', mk);
  }

  // the shell itself (only a browser with a full-screen API; automated runs ask for it with ?shell)
  if (me && me.dataset.shell !== undefined && touchy && !inFrame && canFull && !ios && !installed() && (!navigator.webdriver || /[?&]shell\b/.test(location.search))) {
    window.__arcShell = true;
    var mkShell = function () {
      var st = d.createElement('style');
      st.textContent = 'html,body{overflow:hidden;background:#05030f}body>*:not(#arcShell):not(#fsPrompt){display:none!important}' +
        '#arcShell{position:fixed;left:0;top:0;width:100%;height:100vh;height:100dvh;border:0;display:block;background:#05030f}';
      de.appendChild(st);
      var f = d.createElement('iframe'); f.id = 'arcShell'; f.title = 'The arcade';
      f.allow = 'fullscreen; gamepad; autoplay; clipboard-read; clipboard-write; microphone; camera; web-share; accelerometer; gyroscope; screen-wake-lock';
      f.allowFullscreen = true; f.src = location.href;
      f.addEventListener('load', function () { try { d.title = f.contentDocument.title; f.focus(); } catch (e) {} });
      d.body.appendChild(f);
    };
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', mkShell); else mkShell();
    return;
  }

  if ((inFrame && !(shellWin && window.parent === shellWin)) || (me && me.dataset.back === 'none')) return;
  // on a touch screen the Back button does not stay over the game (RJ 12-17): after a moment it is a small tab at the top edge, a tap brings it back
  function tuck(b) {
    if (!touchy || (me && me.dataset.page !== undefined)) return;
    var t = d.createElement('div'), n = 0; t.id = 'fsTab'; t.setAttribute('role', 'button'); t.setAttribute('aria-label', 'Show the back button');
    t.setAttribute('style', 'display:none;position:fixed;z-index:2147483000;left:0;top:0;width:44px;height:44px;background:url("' + new URL('ui/tab.svg', mySrc).href + '") center/28px no-repeat;opacity:.5;touch-action:manipulation;-webkit-tap-highlight-color:transparent');
    var seenV = 0, put = function (force) { if (t.style.display === 'none' || (!force && seenV === ver)) return; seenV = ver; var p = api.spot(d, 0, 0, t); t.style.left = p[0] + 'px'; t.style.top = p[1] + 'px'; };
    setInterval(put, 700);
    var show = function () { t.style.display = 'none'; b.style.display = ''; clearTimeout(n); n = setTimeout(function () { if (getComputedStyle(b).display === 'none') return; b.style.display = 'none'; t.style.display = 'block'; put(true); }, 3500); };
    ['pointerup', 'touchend'].forEach(function (k) { addEventListener(k, function (e) { if (e.target === t) { e.preventDefault(); setTimeout(show, 60); } }, {capture: true, passive: false}); });   // on the window, first: games stop these events
    d.body.appendChild(t); show();
  }
  function back() {
    if (d.body.querySelector('#fsBack')) return;
    var b = d.createElement('button');
    b.id = 'fsBack'; b.type = 'button'; b.setAttribute('aria-label', 'Back'); b.textContent = '\u2190 BACK';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var home = new URL((me && me.dataset.home) || './', mySrc).href;
      try { if (history.length > 1 && d.referrer && new URL(d.referrer).origin === location.origin) { history.back(); return; } } catch (x) {}
      location.href = home;
    });
    d.body.appendChild(b); tuck(b);
    // the chip stands in the top-left corner unless a game's own words are there (a stat, a hint line): then the first free place from api.spot
    // asked only while the chip is on screen (a game may hide it with its own style); it appearing, a resize or a turn of the phone asks at once; while the answer stays the same and the page keeps changing, at most once in 3 s
    var seenV = 0, lastAt = 0, same = false;
    var settle = function (force) {
      if (!b.isConnected || d.hidden || !b.getClientRects().length) return;
      if (force !== true) { if (seenV === ver) return; if (same && Date.now() - lastAt < 3000) return; }
      seenV = ver; lastAt = Date.now();
      b.style.left = ''; b.style.top = '';
      var r = b.getBoundingClientRect(), p = api.spot(d, 0, 0, b, r.width, [r.left, r.top]);
      same = !(Math.abs(p[0] - r.left) > 1 || Math.abs(p[1] - r.top) > 1);
      if (!same) { b.style.left = p[0] + 'px'; b.style.top = p[1] + 'px'; same = true; }
    };
    var now = function () { same = false; settle(true); };
    if (window.ResizeObserver) { try { new ResizeObserver(function () { now(); }).observe(b); } catch (e) {} }   // fires when the chip appears (size 0 -> real)
    [300, 900, 2200].forEach(function (ms) { setTimeout(now, ms); });
    setInterval(settle, 1500); addEventListener('resize', function () { ver++; setTimeout(now, 120); }); addEventListener('orientationchange', function () { ver++; setTimeout(now, 200); });
    ['-hover', '-down'].forEach(function (s) { new Image().src = art(s); });
    if (me && me.dataset.page !== undefined) de.classList.add('fsPage');
  }
  if (d.body) back(); else addEventListener('DOMContentLoaded', back);
  api.back = back;
})();
