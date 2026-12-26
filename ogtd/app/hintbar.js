// The bottom line "Tap the grass to build a tower" is for the empty first screen. It goes as soon as anything else says it (a tower, a sheet, a window)
// and while the leak hint ("It got through - build on the ring") is up. Tested in tests/labels.test.mjs.
// The Send button, two lines: "SEND NOW" with a coin and the gold it pays, and under it (from wave 3, when calling early has a price) the price in red BEFORE the tap. The coin is the sheet's coin picture (View.styleCoins). No bonus: plain "Send".
export const callButtonHtml = (bonus, pen) => (bonus > 0 ? `<b>Send now <i class="coin"></i>+${bonus}</b>` + (pen ? `<span class="price">enemies +${Math.round(pen * 100)} %</span>` : '<span class="calm">no risk yet</span>') : 'Send');
export const bottomHintHidden = (g, ui) => g.towers.length > 0 || !!ui.sel || !!ui.modal || !!ui.armed || g.phase === 'lost' || !!ui.leakHint;

// The wave sign in the top panel: at most 5 words in big type and one picture of the foe; everything else is behind a tap (see main.js hud()).
export function waveSign(adv, n) {
  const kinds = adv.kinds || [], lead = kinds.find((k) => k.id !== 'grunt') || kinds[0];
  let tail, pic;
  const boss = kinds.find((k) => k.boss);
  if (boss) { tail = boss.name; pic = boss.id; }
  else if (adv.twist) { tail = adv.twist.name; pic = adv.twist.pic; }
  else if (adv.thief) { tail = adv.thief.name; pic = 'thief'; }
  else if (lead && lead.elite) { tail = lead.name; pic = lead.id; }
  else { tail = kinds.slice(0, 2).map((k) => k.name).join(', '); pic = lead ? lead.id : 'grunt'; }
  let words = `Wave ${n}: ${tail}`.split(/\s+/);
  if (words.length > 5 && !boss && !adv.twist && !adv.thief) words = `Wave ${n}: ${kinds[0].name}`.split(/\s+/);
  words = words.slice(0, 5);
  // the two lines of the countdown plate: "Wave 8" over the names (two names that are too long for the line become the first name and "+1")
  const names = boss || adv.twist || adv.thief || (lead && lead.elite) ? [tail] : kinds.slice(0, 2).map((k) => k.name);
  let line2 = names.join(', ');
  if (names.length > 1 && line2.length > 14) line2 = `${names[0]} +${names.length - 1}`;
  return { big: words.join(' '), pic, words: words.length, line1: `Wave ${n}`, line2, alt: names.length > 1 ? `${names[0]} +${names.length - 1}` : null, hint: boss && adv.beat ? { el: adv.beat } : null };      // before a boss wave line 2 says which element helps
}

// Gauges that have a tower or a foe behind them fade (to about 35%) so nothing disappears under them. rects: [{l,t,r,b}] of the gauges, pts: [[x,y]] on screen,
// margin in px. Returns the indexes of the rects to fade.
export function behindRects(rects, pts, margin = 10) {
  const out = [];
  rects.forEach((q, i) => { if (pts.some(([x, y]) => x > q.l - margin && x < q.r + margin && y > q.t - margin && y < q.b + margin)) out.push(i); });
  return out;
}
