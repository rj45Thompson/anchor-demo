// The first page of Beach Keeper: four signs (ladder, storm, shoot-out, today), a board that says what waits there, EASY or NORMAL, the gloves you have won. Pictures are drawn here, block by block.
import { STAGES, CAST, GOALS, GLOVES, STORM_STARS, EACH, ladder, todays, dayOf, open, total, nextStage } from './modes.js';
const $ = (id) => document.getElementById(id);
// one letter = one colour, one row = one line of blocks
const INK = { o: '#ffd23a', d: '#b9780f', w: '#fff6e0', r: '#ff4a3a', R: '#b3222a', b: '#38b6ff', B: '#1f6fc4', g: '#8fa3b8', G: '#5d7087', k: '#2b1a2e', t: '#e9a874', n: '#7a4a22', e: '#5b4038', y: '#ffe98a', l: '#8ed12c' };
const ART = {
  star: ['....oo....', '....oo....', '...oyoo...', 'oooyyooooo', '.oyyyyooo.', '..oyyooo..', '..oooooo..', '.oooddooo.', '.ood..doo.', '.d......d.'],
  hollow: ['....ee....', '....ee....', '...eeee...', 'eeeeeeeeee', '.eeeeeeee.', '..eeeeee..', '..eeeeee..', '.eeeeeeee.', '.eee..eee.', '.e......e.'],
  heart: ['.rr..rr.', 'rwrrrrrr', 'rrrrrrrr', 'rrrrrrrR', '.rrrrrR.', '..rrrR..', '...rR...'],
  broken: ['.ee..ee.', 'eeeeeeee', 'eeeeeeee', 'eeeeeeee', '.eeeeee.', '..eeee..', '...ee...'],
  lock: ['..gggg..', '.gg..gg.', '.gg..gg.', 'oooooooo', 'oookkooo', 'oookkooo', 'dddddddd'],
  ladder: ['..........oo', '..........oo', '.......wwwww', '.......wwwww', '.......nnnnn', '....wwwwwwww', '....wwwwwwww', '....nnnnnnnn', '.wwwwwwwwwww', '.wwwwwwwwwww', '.nnnnnnnnnnn', '.nnnnnnnnnnn'],
  storm: ['....gggg....', '..gggggggg..', '.gggwwggggg.', 'gggggggggggg', 'GGGGGGGGGGGG', '.....ooo....', '.b..ooo..b..', '...ooooo....', '.b...oo...b.', '....oo..b...', '.b..o.....b.', '......b.....'],
  shootout: ['.tt......bb.', '.tt......bb.', 'rrrr....BBBB', 'rrrrt..tBBBB', 'rrrr.tt.BBBB', '.rr..oo..BB.', '.rr..oo..BB.', '.nn......kk.', '.nn......kk.', '.n.n....k.k.', '.n.n....k.k.', '............'],
  today: ['.rr..rr..rr.', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr', 'wwwwwwwwwwww', 'wwwwwoowwwww', 'wwowwoowwoww', 'wwwooooooWww', 'wooooooooooW', 'wwwoooooowww', 'wwowwoowwoww', 'wwwwwoowwwww', 'wwwwwwwwwwww'].map((s) => s.replace(/W/g, 'w')),
  dot: ['.xx.', 'xxxx', 'xxxx', '.xx.'],
  glove: ['...s.s.s....', '..ss.s.s.s..', '..ss.s.s.s..', '..ss.s.s.s..', '..ssssssss..', 's.ssssssss..', 'ss.sssssss..', '.sssssssss..', '..ssssssss..', '...ssssss...', '...cccccc...', '...cccccc...'],
};
export function icon(g, name, x, y, size, ink = {}) { const a = ART[name], n = Math.max(a.length, a[0].length), c = size / n, ox = x - a[0].length * c / 2, oy = y - a.length * c / 2; a.forEach((row, j) => [...row].forEach((ch, i) => { const col = ink[ch] || INK[ch]; if (!col) return; g.fillStyle = col; g.fillRect(ox + i * c, oy + j * c, c + 0.4, c + 0.4); })); }
const hex = (n) => '#' + n.toString(16).padStart(6, '0'), gloveInk = (i) => ({ s: i ? hex(GLOVES[i].skin) : INK.t, c: i ? hex(GLOVES[i].band) : INK.b });
const TITLE = { ladder: 'LADDER', storm: 'STORM', shootout: 'SHOOT-OUT', today: 'TODAY' };

/** createMenu({ hud, save: P, keep(), pic(who) -> canvas, onLook(who[]), play }) -> { mode, stage, show(on), refresh() } */
export function createMenu({ hud, P, keep, pic, onLook, onPick, onGlove, play }) {
  const M = { mode: 'ladder', stage: nextStage(P), day: dayOf() }, box = $('menu'), board = $('board'), g = board.getContext('2d'), cv = (b, w, h, draw) => { const c = document.createElement('canvas'); c.width = w * 3; c.height = h * 3; c.style.cssText = `width:${w}px;height:${h}px;display:block`; const x = c.getContext('2d'); x.scale(3, 3); draw(x); b.replaceChildren(c); };
  const t = (s, x, y, z, col = 'white', al = 'left', max = 0, to = g) => { if (max) z = Math.min(z, max / hud.width(s.toUpperCase(), 1)); hud.text(s, x, y, z, col, al, to); };
  for (const m of Object.keys(TITLE)) { const b = document.createElement('button'); b.id = 'm-' + m; b.className = 'sign'; b.setAttribute('aria-label', TITLE[m]); b.onclick = () => { play('ui'); M.mode = m; M.refresh(); }; $('modes').append(b); }
  STAGES.forEach((s, i) => { const b = document.createElement('button'); b.id = 's-' + (i + 1); b.className = 'stage'; b.onclick = () => { if (!open(P, i)) { play('toss'); return; } play('ui'); M.stage = i; M.refresh(); }; $('stages').append(b); });
  $('easy').onclick = () => { play('ui'); P.easy = !P.easy; keep(); M.refresh(); };
  $('gloves').onclick = () => { play('ui'); const n = total(P); do P.glove = (P.glove + 1) % GLOVES.length; while (GLOVES[P.glove].at > n); keep(); onGlove(P.glove); M.refresh(); };
  const faces = (who, x, y, s, gap) => { const list = who.filter(Boolean); list.forEach((w, i) => { const cx = x + (i - (list.length - 1) / 2) * gap; g.drawImage(pic(w), cx - s / 2, y, s, s); t(CAST[w].name, cx, y + s + 8, 13, 'gold', 'center', gap - 6); t(CAST[w].says, cx, y + s + 23, 10.5, 'white', 'center', gap - 6); }); };
  function paint() {
    const por = innerHeight > innerWidth, W = por ? 350 : 540, H = por ? 356 : 252; board.width = W * 3; board.height = H * 3; board.style.width = W + 'px'; board.style.height = H + 'px'; g.setTransform(3, 0, 0, 3, 0, 0); g.clearRect(0, 0, W, H); const X = por ? W / 2 : 398, n = total(P);
    const line = (i, on, s, y0 = por ? 280 : 172, x0 = por ? 74 : 270) => { icon(g, on ? 'star' : 'hollow', x0, y0 + i * 22, 17); t(s, x0 + 17, y0 + i * 22 + 1, 15, on ? 'gold' : 'white', 'left', por ? 235 : 235); };
    if (M.mode === 'ladder') { const s = STAGES[M.stage], R = ladder(M.stage, { easy: P.easy, help: Math.min(2, P.lost[M.stage] >> 1) }), m = P.stars[M.stage]; t(`${M.stage + 1}. ${s.name}`, X, por ? 150 : 34, 20, 'aqua', 'center', por ? 310 : 250); faces(s.who, X, por ? 164 : 48, por ? 72 : 78, por ? 104 : 84); [`CATCH ${R.win} OF ${s.balls}`, `CATCH ${R.two} OF ${s.balls}`, GOALS[s.goal[0]](s.goal[1])].forEach((q, i) => line(i, m >> i & 1, q)); if (!por) t(`${n} OF 33 STARS`, 134, 226, 15, 'gold', 'center'); }
    else if (M.mode === 'storm') { t('HOW LONG CAN YOU HOLD?', W / 2, 40, 22, 'aqua', 'center', W - 60); [`${P.easy ? 5 : 3} HEARTS. A LOST BALL COSTS ONE.`, 'THROW A BURNING BALL BACK', 'AND A HEART COMES BACK.', 'EVERY WAVE SOMEBODY NEW.'].forEach((s, i) => t(s, W / 2, 76 + i * 23, 16, 'white', 'center', W - 60)); STORM_STARS.forEach((s, i) => { const x = W / 2 + (i - 1) * 92; icon(g, P.stormStars >> i & 1 ? 'star' : 'hollow', x, por ? 215 : 186, 34); t(s + ' SEC', x, por ? 246 : 212, 15, 'gold', 'center'); }); t(P.storm ? `YOUR BEST: ${P.storm} SECONDS` : 'NO TIME YET', W / 2, por ? 300 : 234, 16, 'gold', 'center'); }
    else if (M.mode === 'shootout') { t('ONE THROWS, ONE KEEPS', W / 2, 40, 22, 'aqua', 'center', W - 60); icon(g, 'shootout', W / 2, por ? 108 : 92, por ? 92 : 74); [`${EACH} BALLS EACH, THEN CHANGE OVER.`, 'THROW: DRAG A THROWER, LET GO.', 'KEEP: YOUR FINGERS ARE THE HANDS.', 'TWO PEOPLE ON ONE PHONE, OR YOU', 'AGAINST THE BEACH.'].forEach((s, i) => t(s, W / 2, (por ? 180 : 142) + i * (por ? 25 : 20), 16, 'white', 'center', W - 50)); if (P.wins && por) t(`BEACH BEATEN: ${P.wins}`, W / 2, 322, 16, 'gold', 'center'); }
    else { const D = todays(M.day, P.easy), got = P.day === M.day; t(got ? 'DONE FOR TODAY!' : 'ONE WISH A DAY', W / 2, 36, 22, 'aqua', 'center', W - 60); faces(D.who, por ? X : 160, por ? 54 : 58, por ? 80 : 84, por ? 104 : 92); const x = por ? W / 2 : 405; icon(g, got ? 'star' : 'hollow', x, por ? 200 : 88, 40); t(GOALS[D.wish[0]](D.wish[1]), x, por ? 242 : 128, 19, 'gold', 'center', por ? 300 : 230); t(`IN ${D.balls} BALLS`, x, por ? 266 : 152, 15, 'white', 'center'); t(P.streak && (got || P.day) ? `${P.streak} ${P.streak > 1 ? 'DAYS' : 'DAY'} IN A ROW` : 'START A ROW OF DAYS', x, por ? 306 : 196, 17, 'aqua', 'center', por ? 300 : 230); }
  }
  M.refresh = () => {
    const por = innerHeight > innerWidth, z = por ? Math.min(innerWidth / 372, innerHeight / 720, 1.7) : Math.min(innerWidth / 836, innerHeight / 378, 2); box.style.zoom = z; box.className = por ? 'por' : 'land'; box.dataset.mode = M.mode;
    for (const m of Object.keys(TITLE)) { const b = $('m-' + m), hot = m === M.mode, w = por ? 84 : 118, h = por ? 82 : 86; b.classList.toggle('hot', hot); cv(b, w, h, (x) => { icon(x, m, w / 2, por ? 33 : 34, por ? 42 : 44); hud.text(TITLE[m], w / 2, h - 17, Math.min(15, (w - 12) / hud.width(TITLE[m], 1)), hot ? 'gold' : 'white', 'center', x); }); }
    $('stages').hidden = M.mode !== 'ladder'; STAGES.forEach((s, i) => { const b = $('s-' + (i + 1)), can = open(P, i), w = por ? 60 : 46, h = por ? 52 : 62; b.className = 'stage' + (i === M.stage ? ' hot' : '') + (can ? '' : ' shut'); b.setAttribute('aria-label', `STAGE ${i + 1}${can ? '' : ', LOCKED'}`); cv(b, w, h, (x) => { if (can) { hud.text(String(i + 1), w / 2, h * 0.36, 24, i === M.stage ? 'gold' : 'white', 'center', x); for (let k = 0; k < 3; k++) icon(x, P.stars[i] >> k & 1 ? 'star' : 'hollow', w / 2 + (k - 1) * 14, h * 0.76, 12); } else icon(x, 'lock', w / 2, h / 2, 24); }); });
    cv($('easy'), 118, 40, (x) => { hud.text(P.easy ? 'EASY' : 'NORMAL', 59, 20, 20, P.easy ? 'aqua' : 'coral', 'center', x); }); $('easy').setAttribute('aria-label', P.easy ? 'EASY, CHANGE TO NORMAL' : 'NORMAL, CHANGE TO EASY');
    cv($('gloves'), 118, 40, (x) => { icon(x, 'glove', 22, 19, 28, gloveInk(P.glove)); hud.text(GLOVES[P.glove].name, 76, 20, Math.min(15, 70 / hud.width(GLOVES[P.glove].name, 1)), 'white', 'center', x); }); $('gloves').setAttribute('aria-label', 'GLOVES: ' + GLOVES[P.glove].name);
    const next = GLOVES.find((q) => q.at > total(P)); cv($('title'), por ? 350 : 250, por ? 58 : 44, (x) => { hud.text('BEACH KEEPER', por ? 175 : 125, por ? 24 : 20, por ? 38 : 29, 'gold', 'center', x); if (por) hud.text(next ? `${total(P)} STARS. ${next.at - total(P)} MORE FOR NEW GLOVES` : `ALL GLOVES WON. ${total(P)} STARS`, 175, 50, 12.5, 'white', 'center', x); });
    paint(); onLook(M.mode === 'ladder' ? STAGES[M.stage].who : M.mode === 'today' ? todays(M.day).who : M.mode === 'storm' ? ['ray', 'lola', 'curly'] : ['bo', 'cap', 'pip'], M.mode); onPick(M.mode);
  };
  M.show = (on) => { box.hidden = !on; if (on) { M.day = dayOf(); M.refresh(); } };
  addEventListener('resize', () => { if (!box.hidden && !$('card').hidden) M.refresh(); });
  return M;
}
