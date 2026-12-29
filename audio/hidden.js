// Silence in a background tab, for any game: put <script src="../audio/hidden.js"></script> in <head> BEFORE the game's own scripts.
// Every AudioContext the page makes is suspended when the tab is hidden and resumed on return, but only if this file suspended it
// (a game's own pause, or a context the player muted, is left alone). Games using audio/sound.js already do this and do not need it.
(() => {
  // media elements (new Audio(url) music, <audio>, <video>): paused on hide, resumed on return if this file paused them
  const media = window.__hiddenMedia = new Set(), play0 = HTMLMediaElement.prototype.play;
  // 12-25 (review 100): remember a pause the GAME asked for, so coming back to the tab does not start it again
  const pause0 = HTMLMediaElement.prototype.pause; let ours = false;
  HTMLMediaElement.prototype.pause = function (...a) { if (!ours) this.__gamePaused = true; return pause0.apply(this, a); };
  HTMLMediaElement.prototype.play = function (...a) {
    media.add(this); this.__gamePaused = false;
    if (!this.__hEnd && this.addEventListener) { this.__hEnd = true; this.addEventListener('ended', () => { if (!this.__hiddenByTab) media.delete(this); }); }   // 12-28: a finished clip is forgotten (a game that makes one Audio per shot kept every one of them for good)
    return play0.apply(this, a);
  };
  const Base = window.AudioContext || window.webkitAudioContext;
  if (!Base || Base.__hiddenSafe) return;
  const all = new Set();
  class SafeContext extends Base { constructor(...a) { super(...a); all.add(this); } }
  SafeContext.__hiddenSafe = true;
  window.AudioContext = SafeContext; if (window.webkitAudioContext) window.webkitAudioContext = SafeContext;
  document.addEventListener('visibilitychange', () => {
    for (const m of media) {
      if (document.hidden) { if (!m.paused) { m.__hiddenByTab = true; ours = true; try { m.pause(); } finally { ours = false; } } }
      else if (m.__hiddenByTab) { m.__hiddenByTab = false; if (!m.__gamePaused) m.play().catch(() => {}); }
    }
    for (const c of all) {
      if (document.hidden) { if (c.state === 'running') { c.__hiddenByTab = true; c.suspend().catch(() => {}); } }
      else if (c.__hiddenByTab) { c.__hiddenByTab = false; c.resume().catch(() => {}); }
    }
  });
})();
