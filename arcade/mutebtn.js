// One speaker button for games that have no mute of their own. Loaded only by pages that ask for it:
//   <script src="../arcade/mutebtn.js" data-mute="1" data-like="#cam" data-when="#menu,#res"></script>
// data-like : a button of the page whose plate picture / class the speaker button borrows (default: first .btn)
// data-when : comma list of selectors; the button shows only while one of them is visible (start screen, pause, end). Never during play.
// It toggles the shared Sound mute (localStorage au.muted, same setting for every game). Standalone: an error here cannot touch the rest of the page.
(function () {
  'use strict';
  var me = document.currentScript; if (!me || me.getAttribute('data-mute') !== '1') return;
  var sel = (me.getAttribute('data-when') || '#menu').split(','), likeSel = me.getAttribute('data-like') || '.btn', btn = null, SoundMod = null;
  function muted() { if (window.__auMute) return window.__auMute.muted(); try { return localStorage.getItem('au.muted') === '1' || localStorage.getItem('muted') === '1'; } catch (e) { return false; } }
  var ICON = function (off) { return '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>' + (off ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>') + '</svg>'; };
  function paint() { if (!btn) return; var off = muted(); btn.innerHTML = ICON(off); btn.setAttribute('aria-label', off ? 'Sound is off, tap to turn on' : 'Sound is on, tap to turn off'); btn.setAttribute('aria-pressed', off ? 'true' : 'false'); }
  function build() {
    var like = document.querySelector(likeSel); btn = document.createElement('button'); btn.type = 'button'; btn.id = 'arcMute';
    btn.className = (like && like.className ? like.className.replace(/\boven\b/, '') : 'btn');
    if (like && like.style.borderImageSource) { btn.style.borderImageSource = like.style.borderImageSource; btn.style.background = 'none'; }
    btn.style.cssText += ';position:fixed;'+(me.getAttribute('data-pos')==='bottom'?'bottom:max(10px,env(safe-area-inset-bottom))':'top:max(10px,env(safe-area-inset-top))')+';right:max(10px,env(safe-area-inset-right));z-index:50;min-width:56px;min-height:56px;width:56px;height:56px;padding:0;display:none;align-items:center;justify-content:center;touch-action:manipulation'+(me.getAttribute('data-radius')?';border-radius:'+me.getAttribute('data-radius'):'')+(me.getAttribute('data-css')?';'+me.getAttribute('data-css'):'');
    var plate = me.getAttribute('data-plate');   // 12-25: a wooden/plate picture instead of borrowing a page button: data-plate="../arcade/ui/plate.svg" data-size="44"
    var topPx = me.getAttribute('data-top'); if (topPx) btn.style.cssText += ';top:' + topPx;   // a page whose top-right corner is taken: e.g. the hall (data-top="112px", under the PARTY ROOM plate)
    if (plate) { var px = (+me.getAttribute('data-size') || 44) + 'px', pu = new URL(plate, me.src).href; btn.className = ''; btn.style.cssText += ';box-sizing:border-box;width:' + px + ';height:' + px + ';min-width:' + px + ';min-height:' + px + ';border:6px solid transparent;border-radius:0;background:none;border-image:url(' + pu + ') 12 fill;color:#f3e6c8;box-shadow:none'; }
    btn.onclick = function (e) { e.stopPropagation(); toggle(); };
    document.body.appendChild(btn); paint();
  }
  function toggle() {
    if (window.__auMute) { window.__auMute.set(!window.__auMute.muted()); paint(); return; }   // audio/mute.js on the page: one switch for everything (12-25 pilots)
    var go = function (S) { S.setMuted(!muted()); paint(); };
    if (SoundMod) return go(SoundMod);
    import(new URL('../audio/sound.js', me.src).href).then(function (m) { SoundMod = m.Sound; go(SoundMod); }).catch(function () { try { localStorage.setItem('au.muted', muted() ? '0' : '1'); } catch (e) { /* no storage */ } paint(); });
  }
  function visible(s) { var e = document.querySelector(s.trim()); if (!e || e.hidden) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }
  function tick() { if (!btn) return; var on = sel.some(visible); var d = on ? 'flex' : 'none'; if (btn.style.display !== d) { btn.style.display = d; if (on) paint(); } }
  function start() { try { build(); setInterval(tick, 250); tick(); addEventListener('storage', paint); addEventListener('au-mute', paint); } catch (e) { /* the page is more important than this button */ } }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
