// LADDER block (SHELL): a rival ladder with saved progress, taken from Pop Stack (puzzle/panel/main.js ladder code, origin/main b43952e7): structure only, the numbers are the game's.
// rungs: [{ name, note, ...whatever the game needs per rung (level, rivals, ...) }]. Save: one localStorage key `kit-<id>-ladder` = { v:1, r: highest unlocked rung, c: [beaten per rung] }; bad data falls back to rung 0.
export function makeLadder({ id, rungs, storage = globalThis.localStorage }) {
  const key = 'kit-' + id + '-ladder', n = rungs.length;
  const load = () => { try { const o = JSON.parse(storage.getItem(key)); if (o && Number.isInteger(o.r) && Array.isArray(o.c)) return { v: 1, r: Math.max(0, Math.min(n - 1, o.r)), c: rungs.map((_, i) => !!o.c[i]) }; } catch (e) {} return { v: 1, r: 0, c: rungs.map(() => false) }; };
  const L = { rungs, S: load(), cur: 0, pendingNext: null };
  L.cur = L.S.r;
  const save = () => { try { storage.setItem(key, JSON.stringify(L.S)); } catch (e) {} };
  Object.assign(L, {
    locked: (i) => i > L.S.r, beaten: () => L.S.c.filter(Boolean).length,
    select(i) { if (i > L.S.r) return false; L.cur = i; L.pendingNext = null; return true; },
    playLabel: () => 'PLAY: ' + rungs[L.cur].name,
    nextLine: () => (L.S.c[L.cur] ? 'AGAIN: ' : 'NEXT: ') + rungs[L.cur].name + (rungs[L.cur].note ? ', ' + rungs[L.cur].note.toUpperCase() : ''),
    /** apply a finished match: returns { line, btn, next, champion }; the button starts rung `next` (pending until the next start) */
    result({ won, me = 0, them = 0 }) {
      const R = rungs[L.cur], last = L.cur === n - 1; let line, btn, next = L.cur, champion = false;
      if (won) { L.S.c[L.cur] = true; if (L.cur === L.S.r && !last) L.S.r = L.cur + 1; save();
        if (!last) { next = L.cur + 1; const N = rungs[next]; line = 'NEXT: ' + N.name + (N.note ? ', ' + N.note.toUpperCase() : ''); btn = 'NEXT: ' + N.name; } else { champion = true; line = 'CHAMPION! ALL ' + n + ' RIVALS BEATEN'; btn = 'PLAY ' + R.name + ' AGAIN'; } }
      else { const close = them > 0 && me / them >= 0.75; line = R.name + ' WON' + (me || them ? ' ' + them + ' TO ' + me : '') + (close ? '. SO CLOSE!' : '. TRY AGAIN, YOU CAN DO IT'); btn = 'REMATCH ' + R.name; }
      L.pendingNext = next; return { line, btn, next, champion };
    },
    /** call at the start of a match and when going back to the menu: the pending rung becomes the current one */
    advance() { if (L.pendingNext !== null) { L.cur = L.pendingNext; L.pendingNext = null; } },
    reset() { L.S = { v: 1, r: 0, c: rungs.map(() => false) }; L.cur = 0; L.pendingNext = null; save(); },
  });
  Object.defineProperty(L, 'rung', { get: () => rungs[L.cur] });   // a real getter (Object.assign would have frozen it at rung 0)
  return L;
}
