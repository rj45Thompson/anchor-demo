/* backkey.js - going back out (RJ 12-14 "test and polish menus going in and out"): a phone's Back button, or the browser's, closes
   whatever is open instead of leaving the game. One spare history entry is kept while something is open. No THREE: node tests it.
   isOpen(): something is open. close(): close it (one level). hist: the window's history. Returns {sync, pop}. */
export function createBackGuard({isOpen, close, hist, later = (fn) => setTimeout(fn, 0)}) {
  let armed = false;
  const sync = () => { if (!armed && isOpen()) { hist.pushState({guard: 1}, ''); armed = true; } };
  function pop() {
    if (!armed) return;           // not ours: the page's own history
    armed = false;
    if (!isOpen()) { hist.back(); return; }   // it was already closed by a button: this press means "leave"
    close(); later(sync);         // still something open (a screen under it): arm again
  }
  return {sync, pop};
}
