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
  window.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'SCRIPT' && t.src) failed(t.src); }, true);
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
  api.spot = function (doc, dx, dy, skip, bw, pref) {
    bw = bw || 44;
    var W = innerWidth, H = innerHeight, busy = [], w = doc.defaultView;
    var els = doc.querySelectorAll('button,a[href],input,select,textarea,summary,[role=button],[onclick],.btn,[class*=btn],[class*=button],[id*=btn]');
    for (var i = 0; i < els.length; i++) {
      var e = els[i], b = e.getBoundingClientRect();
      if (e === skip || e.id === 'fsBack' || e.id === 'fsPrompt' || !b.width || !b.height || (b.width > W * 0.9 && b.height > H * 0.6)) continue;
      var c = w.getComputedStyle(e);
      if (c.visibility === 'hidden' || c.display === 'none' || c.pointerEvents === 'none' || +c.opacity === 0) continue;
      var on = doc.elementFromPoint(Math.min(Math.max(b.left + b.width / 2, 0), w.innerWidth - 1), Math.min(Math.max(b.top + b.height / 2, 0), w.innerHeight - 1));
      if (on && on !== e && !e.contains(on) && on !== skip) continue;   // under a menu or a card: it cannot be pressed now
      busy.push([b.left + dx - 6, b.top + dy - 6, b.right + dx + 6, b.bottom + dy + 6]);
    }
    // the page's own words count too (a HUD stat, a hint line): a chip never stands on text
    var tw = doc.createTreeWalker(doc.body || doc.documentElement, 4), tn, seen = 0;
    while ((tn = tw.nextNode()) && seen++ < 4000) {
      if (!tn.nodeValue || !tn.nodeValue.trim()) continue;
      var pe = tn.parentElement; if (!pe || pe === skip || (pe.closest && pe.closest('#fsBack,#fsTab,#fsPrompt,script,style,noscript'))) continue;
      var pc = w.getComputedStyle(pe); if (pc.visibility === 'hidden' || pc.display === 'none' || +pc.opacity === 0) continue;
      var rg = doc.createRange(); rg.selectNodeContents(tn);
      var rs = rg.getClientRects();
      for (var q = 0; q < rs.length; q++) { var t = rs[q]; if (t.width < 2 || t.height < 2 || t.right < 0 || t.bottom < 0 || t.left > W || t.top > H) continue; busy.push([t.left + dx - 4, t.top + dy - 4, t.right + dx + 4, t.bottom + dy + 4]); }
    }
    var cs = getComputedStyle(document.documentElement), top = parseFloat(cs.getPropertyValue('--fs-sat')) || 0;
    var at = [[W / 2 - bw / 2, top], [W * 0.3 - bw / 2, top], [W * 0.7 - bw / 2, top], [0, H * 0.3], [W - bw, H * 0.3], [0, H * 0.45], [W - bw, H * 0.45], [0, top], [W - bw, top], [0, H * 0.18], [W - bw, H * 0.18]];
    for (var gy = 0; gy < H - 44; gy += 46) { at.push([0, gy], [W - bw, gy]); } for (var gx = 0; gx < W - bw; gx += 46) at.push([gx, top], [gx, H - 44]);
    if (pref) at.unshift(pref);
    for (var k = 0; k < at.length; k++) {
      var x = at[k][0], y = at[k][1], free = true;
      for (var j = 0; j < busy.length && free; j++) { var r = busy[j]; if (x < r[2] && x + bw > r[0] && y < r[3] && y + 44 > r[1]) free = false; }
      if (free) return [Math.round(x), Math.round(y)];
    }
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
  function pillShow(on) {
    if (!pill) return;
    pill.style.display = on ? 'block' : 'none';
    if (on) { pill.style.opacity = '1'; clearTimeout(pillShow.t); pillShow.t = setTimeout(function () { pill.style.display = 'none'; }, 4000); }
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
      d.body.appendChild(pill); pillShow(!d.fullscreenElement);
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
    var put = function () { if (t.style.display === 'none') return; var p = api.spot(d, 0, 0, t); t.style.left = p[0] + 'px'; t.style.top = p[1] + 'px'; };
    setInterval(put, 700);
    var show = function () { t.style.display = 'none'; b.style.display = ''; clearTimeout(n); n = setTimeout(function () { if (getComputedStyle(b).display === 'none') return; b.style.display = 'none'; t.style.display = 'block'; put(); }, 3500); };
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
    var settle = function () {
      if (!b.isConnected || b.style.display === 'none' || d.hidden) return;
      b.style.left = ''; b.style.top = '';
      var r = b.getBoundingClientRect(), p = api.spot(d, 0, 0, b, r.width, [r.left, r.top]);
      if (Math.abs(p[0] - r.left) > 1 || Math.abs(p[1] - r.top) > 1) { b.style.left = p[0] + 'px'; b.style.top = p[1] + 'px'; }
    };
    [300, 900, 2200].forEach(function (ms) { setTimeout(settle, ms); });
    setInterval(settle, 1500); addEventListener('resize', function () { setTimeout(settle, 120); });
    ['-hover', '-down'].forEach(function (s) { new Image().src = art(s); });
    if (me && me.dataset.page !== undefined) de.classList.add('fsPage');
  }
  if (d.body) back(); else addEventListener('DOMContentLoaded', back);
  api.back = back;
})();
