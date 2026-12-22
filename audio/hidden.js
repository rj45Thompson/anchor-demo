// Silence in a background tab, for any game: put <script src="../audio/hidden.js"></script> in <head> BEFORE the game's own scripts.
// Every AudioContext the page makes is suspended when the tab is hidden and resumed on return, but only if this file suspended it
// (a game's own pause, or a context the player muted, is left alone). Games using audio/sound.js already do this and do not need it.
(() => {
  const Base = window.AudioContext || window.webkitAudioContext;
  if (!Base || Base.__hiddenSafe) return;
  const all = new Set();
  class SafeContext extends Base { constructor(...a) { super(...a); all.add(this); } }
  SafeContext.__hiddenSafe = true;
  window.AudioContext = SafeContext; if (window.webkitAudioContext) window.webkitAudioContext = SafeContext;
  document.addEventListener('visibilitychange', () => {
    for (const c of all) {
      if (document.hidden) { if (c.state === 'running') { c.__hiddenByTab = true; c.suspend().catch(() => {}); } }
      else if (c.__hiddenByTab) { c.__hiddenByTab = false; c.resume().catch(() => {}); }
    }
  });
})();
