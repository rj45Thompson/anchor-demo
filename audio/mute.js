// One Sound on/off for every game (plan: games-polish/SHARED_MUTE_PLAN.md, pilots 12-25). Classic script: put
//   <script src="../audio/mute.js" data-game="2048" data-own="classics.muted=1"></script>
// FIRST in <head>, before any script that makes an AudioContext. The setting is the one audio/sound.js already reads (localStorage
// au.muted, the old shared 'muted' too). Nothing here throws: blocked storage falls back to a value kept in memory for this page.
//  - every AudioContext's output goes through a gain that is 0 while muted (no change in a game's own sound code; the clock keeps running);
//  - media elements (new Audio(), <audio>, <video>) are muted while muted; speechSynthesis.speak does nothing while muted;
//  - live: a 'storage' event (other tabs, frames) and the window event 'au-mute'; window.__auMute = { muted(), set(bool), on(fn) };
//  - migration, once per game id: a game's OLD own mute (data-own="key=valueWhenMuted") counts only if that game was the LAST one played
//    (au.last). Nobody who had sound on is switched to mute by it; it never un-mutes anyone.
(function () {
  'use strict';
  if (window.__auMute) return;
  var me = document.currentScript, game = me && me.getAttribute('data-game') || '', own = me && me.getAttribute('data-own') || '';
  var mem = false, ok = true, fns = [], outs = [];
  function get(k) { try { return localStorage.getItem(k); } catch (e) { ok = false; return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { ok = false; return false; } }
  function muted() { if (!ok) return mem; return get('au.muted') === '1' || get('muted') === '1' || (!ok && mem); }
  function apply() {
    var m = muted(), g = m ? 0 : 1, i;
    for (i = 0; i < outs.length; i++) { try { outs[i].gain.value = g; } catch (e) { /* context closed */ } }
    for (i = 0; i < media.length; i++) { try { media[i].muted = m ? true : !!media[i].__auWas; } catch (e) { /* element gone */ } }
    if (m && window.speechSynthesis) { try { speechSynthesis.cancel(); } catch (e) { /* none */ } }
    for (i = 0; i < fns.length; i++) { try { fns[i](m); } catch (e) { /* a listener's problem */ } }
    try { window.dispatchEvent(new CustomEvent('au-mute', { detail: m })); } catch (e) { /* old browser */ }
  }
  var media = [], playOrig = window.HTMLMediaElement && HTMLMediaElement.prototype.play;
  function drop() { var i = media.indexOf(this); if (i >= 0) media.splice(i, 1); }   // a finished or paused element is forgotten (500 shots must not pile up); play() tracks it again
  if (playOrig) HTMLMediaElement.prototype.play = function () {
    try {
      if (this.__auWas === undefined) this.__auWas = this.muted;
      if (media.indexOf(this) < 0) media.push(this);
      if (!this.__auL) { this.__auL = true; this.addEventListener('ended', drop); this.addEventListener('pause', drop); }
      this.muted = muted() ? true : this.__auWas;
    } catch (e) { /* keep playing */ }
    return playOrig.apply(this, arguments);
  };
  var proto = window.BaseAudioContext && BaseAudioContext.prototype, desc = proto && Object.getOwnPropertyDescriptor(proto, 'destination');
  if (desc && desc.get) {
    try {
      Object.defineProperty(proto, 'destination', { configurable: true, get: function () {
        if (window.OfflineAudioContext && this instanceof OfflineAudioContext) return desc.get.call(this);   // a pre-rendered buffer must never be silenced
        if (!this.__auOut) { var out = this.createGain(); out.connect(desc.get.call(this)); out.gain.value = muted() ? 0 : 1; this.__auOut = out; outs.push(out); }
        return this.__auOut;
      } });
    } catch (e) { /* the page keeps its own destination */ }
  }
  if (window.speechSynthesis && speechSynthesis.speak) { var sp = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = function (u) { if (!muted()) return sp(u); }; }
  window.__auMute = {
    muted: muted,
    set: function (m) { m = !!m; mem = m; put('au.muted', m ? '1' : '0'); if (!m) put('muted', '0'); apply(); },
    on: function (f) { fns.push(f); try { f(muted()); } catch (e) { /* ignore */ } },
    tracked: function () { return media.length; },
    gain: function () { return outs.length ? outs[0].gain.value : -1; }
  };
  if (game) {
    try {
      var last = get('au.last');
      if (get('au.mig.' + game) !== '1') {
        put('au.mig.' + game, '1');
        var kv = own.split('=');
        if (kv.length === 2 && last === game && get(kv[0]) === kv[1]) put('au.muted', '1');
      }
      put('au.last', game);
    } catch (e) { /* migration is a courtesy */ }
  }
  window.addEventListener('storage', apply);
  // A game that flips the setting itself (audio/sound.js Sound.setMuted, a page's own toggle) writes au.muted / muted: follow that write in this same page
  // at once (a 'storage' event never fires in the page that wrote), or a mute carried in from another game would stay on after the player taps Sound on.
  try {
    var setItem0 = Storage.prototype.setItem, again = false;
    Storage.prototype.setItem = function (k, v) {
      var r = setItem0.apply(this, arguments);
      if ((k === 'au.muted' || k === 'muted') && !again && this === window.localStorage) { again = true; try { apply(); } catch (e) { /* ignore */ } again = false; }
      return r;
    };
  } catch (e) { /* storage is blocked or read-only: the page keeps working */ }
})();
