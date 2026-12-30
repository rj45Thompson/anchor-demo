// Which arcade character the player wears in a game (shared by every game that lets you play as it; look only).
// The arcade keeps the chosen character in its save (localStorage 'brp-save', picks.avatar, written by arcade/profile.js). A visitor who has made no profile
// walks as a character of the arcade's choice: that one is in this tab only (sessionStorage 'arcade.wear'). Reading never writes and never throws.
export function savedHeroNumber(storage, tab) {
  try {
    const n = JSON.parse((storage || globalThis.localStorage).getItem('brp-save') || '{}').picks?.avatar;
    if (Number.isInteger(n)) return n;
  } catch (e) { /* unreadable or blocked: the tab may still know */ }
  try { const v = (tab || globalThis.sessionStorage).getItem('arcade.wear'); return /^\d+$/.test(v || '') ? +v : null; } catch (e) { return null; }
}
