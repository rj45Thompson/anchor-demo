// The picture on an upgrade card is a bonus: if it cannot be made (the model never arrives, the loader rejects, drawing throws) the card keeps its name and words,
// stays tappable, and the game goes on. getUrl() returns a data URL, or null while the model is still coming. Pure, so node tests it (tests/cardpic.test.mjs).
export function fillCardPicture(getUrl, img, { tries = 60, delay = 120, later = setTimeout, alive = () => true } = {}) {
  let n = 0;
  const step = () => {
    try {
      const u = getUrl();
      if (u) { img.src = u; return 'shown'; }
    } catch (e) { try { console.warn('card picture', e && e.message); } catch {} return 'failed'; }
    if (n++ < tries && alive()) { later(step, delay); return 'waiting'; }
    return 'gave up';
  };
  return step();
}
export function safeIcon(view, pic) {      // for the early preload in start(): never lets a picture stop a game from starting
  try { return view.icon(pic); } catch (e) { try { console.warn('icon', pic, e && e.message); } catch {} return null; }
}
