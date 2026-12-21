// Code-made voxel art for Pop Stack: cube blocks with faces, cube fighters. No external assets.
const PAL = [['#ff6b5b', '#c9443a', '#ff9d8f'], ['#4fd6a0', '#2f9c73', '#8ff0c8'], ['#4aa8ff', '#2f78c4', '#8ccaff'], ['#ffd24a', '#c9a02a', '#ffe58f'], ['#b077ff', '#7c4cc4', '#d0acff']];
function drawBlock(g, x, y, s, t, o) { // o: {sq: squash 0..1, flash, dim, mood}
  o = o || {}; const [f, d, l] = PAL[t], b = Math.max(2, s * .12), w = s - 2, h = s - 2, sq = o.sq || 0;
  const yy = y + sq * s * .12, hh = h - sq * s * .12;
  g.fillStyle = d; g.fillRect(x + 1, yy + 1, w, hh);
  g.fillStyle = o.flash ? '#fff' : f; g.fillRect(x + 1, yy + 1, w - b, hh - b);
  g.fillStyle = o.flash ? '#fff' : l; g.fillRect(x + 1, yy + 1, w - b, b); g.fillRect(x + 1, yy + 1, b, hh - b);
  if (o.dim) { g.fillStyle = 'rgba(20,16,42,.55)'; g.fillRect(x + 1, yy + 1, w, hh); return; }
  g.fillStyle = '#241a3d'; const ey = yy + hh * .38, ex = s * .26, es = Math.max(2, s * .11);
  if (o.mood === 'happy') { g.fillRect(x + ex, ey + es / 2, es * 1.6, es / 2); g.fillRect(x + s - ex - es * 1.6, ey + es / 2, es * 1.6, es / 2); }
  else { g.fillRect(x + ex, ey, es, es * 1.5); g.fillRect(x + s - ex - es, ey, es, es * 1.5); }
  g.fillRect(x + s * .4, ey + es * 2.6, s * .2, Math.max(2, es * .6));
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + ex - es * .3, ey + es * 1.7, es * .9, es * .5);
}
function drawRock(g, x, y, w, h, s) { g.fillStyle = '#4a4a5c'; g.fillRect(x + 1, y + 1, w - 2, h - 2); g.fillStyle = '#7a7a90'; g.fillRect(x + 1, y + 1, w - 2 - s * .1, h - 2 - s * .1);
  g.fillStyle = '#9a9ab0'; g.fillRect(x + 1, y + 1, w - 2 - s * .1, s * .08); g.fillStyle = '#5c5c70'; for (let i = 0; i < w / s; i++) g.fillRect(x + i * s + s * .3, y + h * .35, s * .4, s * .12); }
const FIGHTERS = [{ n: 'Bun', c: '#fff0f5', a: '#ffb3c7', ears: 1 }, { n: 'Kit', c: '#ffb86b', a: '#ff8a3d', ears: 2 }, { n: 'Bruno', c: '#c8946a', a: '#8b5e3c', ears: 3 }, { n: 'Hop', c: '#7be09a', a: '#3fb36b', ears: 0 }];
function drawFighter(g, x, y, s, k, mood, tm) { // s = pixel size of one voxel; (x,y) = bottom-center
  const F = FIGHTERS[k % 4], bob = mood === 'cheer' ? Math.abs(Math.sin(tm * .02)) * s * 1.2 : mood === 'hurt' ? Math.sin(tm * .08) * s * .5 : mood === 'dead' ? 0 : Math.sin(tm * .004) * s * .2;
  const v = (px, py, w, h, c) => { g.fillStyle = c; g.fillRect(x + px * s, y - bob - py * s, w * s, -h * s); };
  if (mood === 'dead') { v(-3, 0, 6, 2, F.c); v(-4, 1, 2, 1, F.a); v(2, 1, 2, 1, F.a); g.fillStyle = '#241a3d'; g.fillRect(x - s, y - s * 1.6, s * .6, s * .3); g.fillRect(x + s * .4, y - s * 1.6, s * .6, s * .3); return; }
  v(-2, 0, 1.6, 1.5, F.a); v(.4, 0, 1.6, 1.5, F.a);            // feet
  v(-2, 1.5, 4, 2.5, F.a);                                     // body
  v(-3.2, 1.8, 1.2, 2, F.c); v(2, 1.8 + (mood === 'cheer' ? 1.6 : 0), 1.2, 2, F.c); // arms
  v(-2.5, 4, 5, 4, F.c); v(-2.5, 4, 5, .6, 'rgba(0,0,0,.12)'); // head
  if (F.ears === 1) { v(-2, 8, 1, 2.5, F.c); v(1, 8, 1, 2.5, F.c); v(-1.8, 8, .6, 2, F.a); }
  if (F.ears === 2) { v(-2.5, 8, 1.3, 1.3, F.c); v(1.2, 8, 1.3, 1.3, F.c); }
  if (F.ears === 3) { v(-2.8, 7.4, 1.4, 1.4, F.c); v(1.4, 7.4, 1.4, 1.4, F.c); }
  if (F.ears === 0) { v(-2.2, 7.6, 1.4, 1, '#fff'); v(.8, 7.6, 1.4, 1, '#fff'); }
  const e = '#241a3d'; if (mood === 'hurt') { v(-1.6, 6.2, 1, .4, e); v(.6, 6.2, 1, .4, e); } else { v(-1.6, 5.8, .8, 1.2, e); v(.8, 5.8, .8, 1.2, e); }
  v(-.6, 4.6, 1.2, mood === 'cheer' ? .9 : .4, e); v(-2.3, 4.9, .7, .5, 'rgba(255,90,120,.5)'); v(1.6, 4.9, .7, .5, 'rgba(255,90,120,.5)');
}
