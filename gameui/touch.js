// Shared phone placement for the games (rules: UI_PLACEMENT.md). One tag per game, selectors only:
//   <script src="../gameui/touch.js"
//     data-top="#pause"      push down, clear of the notch / Dynamic Island
//     data-bottom="#fire"    push up, clear of the home bar
//     data-left="#stick"     push in from the left, clear of the notch when held sideways
//     data-right="#fire"     push in from the right, the same
//     data-thumb="#pause"    at least 44 x 44
//     data-idle="#fire"      translucent until it is being pressed
//   ></script>
// The push uses the CSS `translate` property, so it adds to whatever position and transform the game already gives the control.
// List a control only if the game does not already add env(safe-area-inset-*) to it. Needs viewport-fit=cover, like env() itself.
// Touch screens only: a mouse-and-keyboard screen is left exactly as it was.
(function () {
  'use strict';
  var d = document, a = (d.currentScript || {}).dataset || {}, css = '';
  function rule(sel, body) { if (sel) css += sel + '{' + body + '}'; }
  rule(a.top, '--gu-y:env(safe-area-inset-top,0px);');
  rule(a.bottom, '--gu-y:calc(-1 * env(safe-area-inset-bottom,0px));');
  rule(a.left, '--gu-x:env(safe-area-inset-left,0px);');
  rule(a.right, '--gu-x:calc(-1 * env(safe-area-inset-right,0px));');
  rule([a.top, a.bottom, a.left, a.right].filter(Boolean).join(','), 'translate:var(--gu-x,0px) var(--gu-y,0px);');
  rule(a.thumb, 'min-width:44px !important;min-height:44px !important;');
  if (a.idle) {
    css += a.idle.split(',').map(function (s) { return s.trim(); }).map(function (s) { return s + ':not(:active):not(.on):not(.held):not(.gu-on)'; }).join(',') + '{opacity:.6;}';
    var up = function () { d.querySelectorAll('.gu-on').forEach(function (e) { e.classList.remove('gu-on'); }); };
    addEventListener('pointerdown', function (e) { var t = e.target.closest && e.target.closest(a.idle); if (t) t.classList.add('gu-on'); }, true);
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  }
  if (!css) return;
  var st = d.createElement('style'); st.id = 'gameui-touch';
  st.textContent = '@media (pointer:coarse){' + css + '}';
  (d.head || d.documentElement).appendChild(st);
})();
