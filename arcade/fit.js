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

  // el goes full screen (hides the address bar); a phone held sideways is asked to stay so. Any refusal is fine.
  function full(el) {
    el = el || de;
    if (d.fullscreenElement || !el.requestFullscreen) return;
    var r;
    try { r = el.requestFullscreen({navigationUI: 'hide'}); } catch (e) { return; }
    var sideways = innerWidth > innerHeight;
    if (r && r.then) r.then(function () {
      if (sideways && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
    }).catch(function () {});
  }
  var api = window.arcFit = {full: full, size: size};

  // the first tap on a touch screen; a page inside the arcade's frame is taken full screen by the arcade instead
  if (touchy && !inFrame && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) {
    var once = function () { removeEventListener('pointerup', once, true); removeEventListener('touchend', once, true); full(de); };
    addEventListener('pointerup', once, true); addEventListener('touchend', once, true);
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
