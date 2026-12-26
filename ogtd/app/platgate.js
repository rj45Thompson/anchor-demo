// A wave plate ("Wave 7: Shield wall", the next-wave strip, the thief's sign) is held back while a build or tower sheet is open, and shown after the sheet closes if it is still fresh.
// Pure, so node tests it (tests/guide.test.mjs GD-26). The view feeds it: offer() when a plate wants to show, tick() every frame.
export function createPlateGate(maxAgeMs = 3500) {
  let held = null;
  return {
    offer(show, now, sheetOpen) { if (!sheetOpen) { held = null; show(); return 'shown'; } held = { show, t: now }; return 'held'; },
    tick(now, sheetOpen) {
      if (!held || sheetOpen) return null;
      const h = held; held = null;
      if (now - h.t <= maxAgeMs) { h.show(); return 'shown late'; }
      return 'dropped';
    },
    get pending() { return !!held; },
  };
}
