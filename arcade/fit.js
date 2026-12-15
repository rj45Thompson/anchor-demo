// One small script for every page a link can land on (the arcade, a cabinet's own page, Boss Ripper): fill the screen,
// not the part of it under the browser's address bar.
//  - --fs-w / --fs-h follow visualViewport (so a page can size to what is really visible, not to 100vh)
//  - the first tap asks for full screen (address bar gone) and, if the phone is held sideways, to stay sideways; refused = nothing happens
//  - a page opened by itself (not inside the arcade's frame) gets ONE small Back button: 45% opaque, whole when pressed
// <script src="../arcade/fit.js" data-back="none"> leaves the Back button to the page (Boss Ripper has its own menus).
(function () {
  'use strict';
  if (window.arcFit) return;
  var d = document, de = d.documentElement, me = d.currentScript, inFrame = window.parent !== window;
  var touchy = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  var css = d.createElement('style');
  css.textContent = ':root{--fs-w:100vw;--fs-h:100vh;--fs-h:100dvh}' +
    '#fsBack{position:fixed;z-index:2147483000;top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));min-width:44px;height:44px;padding:0 14px;' +
    'font:800 13px/1 system-ui,sans-serif;letter-spacing:.06em;color:#fff;background:#120d2a;border:2px solid #8b7bd8;border-radius:12px;opacity:.45;cursor:pointer;' +
    'touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:opacity .12s}' +
    '#fsBack:hover,#fsBack:active,#fsBack:focus-visible{opacity:1}';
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
    lk.href = (me && me.dataset.manifest) ? new URL(me.dataset.manifest, me.src).href : new URL('manifest.webmanifest', me ? me.src : location.href).href;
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
  var api = window.arcFit = {full: full, size: size};

  // a touch screen, a page of its own (the arcade takes a game in its frame full screen itself), not already an installed app
  var pill = null;
  function pillShow(on) {
    if (!pill) return;
    pill.style.display = on ? 'block' : 'none';
    if (on) { pill.style.opacity = '1'; clearTimeout(pillShow.t); pillShow.t = setTimeout(function () { pill.style.opacity = '.55'; }, 6000); }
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
      if (!d.body) return;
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
      pill.setAttribute('style', 'position:fixed;z-index:2147482999;left:50%;transform:translateX(-50%);top:calc(max(8px,env(safe-area-inset-top)) + 52px);padding:9px 16px;border-radius:999px;background:#120d2ae6;border:2px solid #8b7bd8;color:#fff;font:800 12px/1 system-ui,sans-serif;letter-spacing:.08em;white-space:nowrap;pointer-events:none;transition:opacity .6s;box-shadow:0 0 14px #000a');
      d.body.appendChild(pill); pillShow(!d.fullscreenElement);
    };
    if (d.body) mk(); else addEventListener('DOMContentLoaded', mk);
  }

  if (inFrame || (me && me.dataset.back === 'none')) return;
  function back() {
    if (d.body.querySelector('#fsBack')) return;
    var b = d.createElement('button');
    b.id = 'fsBack'; b.type = 'button'; b.setAttribute('aria-label', 'Back'); b.textContent = '\u2190 BACK';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var home = new URL((me && me.dataset.home) || './', me ? me.src : location.href).href;
      try { if (history.length > 1 && d.referrer && new URL(d.referrer).origin === location.origin) { history.back(); return; } } catch (x) {}
      location.href = home;
    });
    d.body.appendChild(b);
  }
  if (d.body) back(); else addEventListener('DOMContentLoaded', back);
  api.back = back;
})();
