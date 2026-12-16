// Every picture in the game is drawn here with canvas paths: bodies, limbs, props, the office. No image files.
import { SPRITE_W, SPRITE_H } from './core.js';
import { CAST } from './cast.js';

const INK = '#1a100e';
const TAU = Math.PI * 2;

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function shade(hex, f) {
  const n = parseInt(hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&').slice(1) : hex.slice(1), 16);
  const k = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return `rgb(${k(n >> 16)},${k((n >> 8) & 255)},${k(n & 255)})`;
}

function path(g, fill, fn, lw = 6) {
  g.beginPath(); fn(); 
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
}
const oval = (g, x, y, rx, ry, fill, lw = 6, rot = 0) => path(g, fill, () => g.ellipse(x, y, rx, ry, rot, 0, TAU), lw);

function limb(g, pts, w, fill) {
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.strokeStyle = INK; g.lineWidth = w + 11; g.stroke();
  g.strokeStyle = fill; g.lineWidth = w; g.stroke();
}

function hair(g, d, x, y) {
  const c = d.hair;
  switch (d.style) {
    case 'bald':
      path(g, c, () => { g.moveTo(x - 78, y - 6); g.quadraticCurveTo(x - 96, y - 40, x - 68, y - 48); g.lineTo(x - 66, y + 6); g.closePath(); }, 5);
      path(g, c, () => { g.moveTo(x + 78, y - 6); g.quadraticCurveTo(x + 96, y - 40, x + 68, y - 48); g.lineTo(x + 66, y + 6); g.closePath(); }, 5);
      oval(g, x - 26, y - 62, 16, 7, 'rgba(255,255,255,.55)', 0, -0.4);
      break;
    case 'comb':
      path(g, c, () => { g.moveTo(x - 78, y - 14); g.quadraticCurveTo(x - 84, y - 62, x - 40, y - 74); g.lineTo(x - 46, y - 46); g.closePath(); }, 5);
      g.lineWidth = 5; g.strokeStyle = c; g.lineCap = 'round';
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x - 52, y - 64 + i * 4); g.quadraticCurveTo(x + 6, y - 104 + i * 9, x + 66 - i * 4, y - 42 + i * 3); g.stroke(); }
      break;
    case 'bun':
      oval(g, x, y - 100, 36, 32, c);
      path(g, c, () => { g.arc(x, y - 6, 82, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(x, y - 40, x - 82, y - 12); g.closePath(); });
      break;
    case 'bob':
      path(g, c, () => { g.moveTo(x - 92, y + 52); g.quadraticCurveTo(x - 108, y - 100, x, y - 96); g.quadraticCurveTo(x + 108, y - 100, x + 92, y + 52); g.lineTo(x + 66, y + 48); g.quadraticCurveTo(x + 78, y - 30, x + 40, y - 40); g.quadraticCurveTo(x, y - 22, x - 40, y - 40); g.quadraticCurveTo(x - 78, y - 30, x - 66, y + 48); g.closePath(); });
      break;
    case 'spiky':
      path(g, c, () => { g.moveTo(x - 80, y - 14); for (let i = 0; i < 7; i++) { g.lineTo(x - 72 + i * 24, y - 100 - (i % 2) * 22); g.lineTo(x - 55 + i * 24, y - 58); } g.lineTo(x + 80, y - 14); g.quadraticCurveTo(x, y - 62, x - 80, y - 14); });
      break;
    case 'buzz':
      path(g, c, () => { g.arc(x, y - 8, 80, Math.PI * 1.08, Math.PI * 1.92); g.quadraticCurveTo(x, y - 62, x - 77, y - 28); g.closePath(); }, 5);
      break;
    case 'fade':
      path(g, c, () => { g.moveTo(x - 74, y - 30); g.lineTo(x - 66, y - 108); g.lineTo(x + 66, y - 108); g.lineTo(x + 74, y - 30); g.quadraticCurveTo(x, y - 64, x - 74, y - 30); });
      break;
    case 'mop':
      path(g, c, () => { g.moveTo(x - 90, y + 10); g.quadraticCurveTo(x - 110, y - 112, x, y - 100); g.quadraticCurveTo(x + 110, y - 112, x + 90, y + 10); for (let i = 0; i < 6; i++) g.lineTo(x + 70 - i * 28, y - (i % 2 ? 48 : 20)); g.closePath(); });
      break;
    default: // swoop
      path(g, c, () => { g.moveTo(x - 84, y - 6); g.bezierCurveTo(x - 110, y - 118, x + 20, y - 150, x + 112, y - 78); g.bezierCurveTo(x + 128, y - 58, x + 96, y - 42, x + 84, y - 14); g.bezierCurveTo(x + 40, y - 64, x - 40, y - 54, x - 84, y - 6); });
  }
}

function face(g, d, x, y, mood) {
  const hurt = mood === 'hurt';
  // eyes
  for (const s of [-1, 1]) {
    const ex = x + s * 32, ey = y - 12;
    if (hurt && s > 0) {
      g.strokeStyle = INK; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ex - 16, ey - 14); g.lineTo(ex + 16, ey + 14); g.moveTo(ex + 16, ey - 14); g.lineTo(ex - 16, ey + 14); g.stroke();
    } else {
      oval(g, ex, ey, 24, 27, '#fff', 5);
      oval(g, ex + s * 3, ey + 4, hurt ? 6 : 10, hurt ? 6 : 11, INK, 0);
    }
    g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath();
    const scared = d.mouth === 'o' || hurt;
    g.moveTo(ex - s * 24, ey - (scared ? 46 : 30)); g.lineTo(ex + s * 22, ey - (scared ? 36 : 48)); g.stroke();
  }
  // nose
  path(g, shade(d.skin, -0.12), () => { g.moveTo(x - 4, y + 2); g.quadraticCurveTo(x + 28, y + 34, x - 6, y + 34); }, 5);
  if (d.acc.includes('moustache')) path(g, d.hair, () => { g.moveTo(x, y + 40); g.quadraticCurveTo(x - 62, y + 26, x - 68, y + 66); g.quadraticCurveTo(x - 30, y + 48, x, y + 54); g.quadraticCurveTo(x + 30, y + 48, x + 68, y + 66); g.quadraticCurveTo(x + 62, y + 26, x, y + 40); }, 5);
  // mouth
  const my = y + (d.acc.includes('moustache') ? 66 : 54);
  const m = hurt ? 'shout' : d.mouth;
  if (m === 'shout') {
    oval(g, x, my + 4, 36, 26, '#5b0f12', 6);
    path(g, '#fff', () => { g.rect(x - 24, my - 19, 48, 12); }, 3);
    oval(g, x, my + 20, 20, 8, '#e0606a', 0);
  } else if (m === 'grin') {
    path(g, '#fff', () => { g.moveTo(x - 48, my - 6); g.quadraticCurveTo(x, my + 56, x + 48, my - 6); g.quadraticCurveTo(x, my + 8, x - 48, my - 6); }, 5);
    g.lineWidth = 3; g.strokeStyle = INK;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * 16, my); g.lineTo(x + i * 16, my + 19 - Math.abs(i) * 4); g.stroke(); }
  } else if (m === 'o') {
    oval(g, x, my + 4, 18, 22, '#5b0f12', 5);
  } else if (m === 'flat') {
    g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(x - 34, my + 6); g.lineTo(x + 34, my + 2); g.stroke();
  } else {
    g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(x - 36, my + 10); g.quadraticCurveTo(x + 8, my + 30, x + 42, my - 12); g.stroke();
  }
}

function faceGear(g, d, x, y) {
  const a = d.acc;
  if (a.includes('glasses')) {
    g.strokeStyle = INK; g.lineWidth = 6;
    for (const s of [-1, 1]) { g.beginPath(); g.rect(x + s * 33 - 31, y - 42, 62, 56); g.stroke(); }
    g.beginPath(); g.moveTo(x - 3, y - 18); g.lineTo(x + 3, y - 18); g.stroke();
  }
  if (a.includes('shades')) {
    path(g, '#0c0c0c', () => { g.moveTo(x - 72, y - 40); g.lineTo(x + 72, y - 40); g.lineTo(x + 62, y + 8); g.lineTo(x + 12, y + 8); g.lineTo(x, y - 18); g.lineTo(x - 12, y + 8); g.lineTo(x - 62, y + 8); g.closePath(); }, 5);
    path(g, 'rgba(255,255,255,.55)', () => { g.moveTo(x - 54, y - 30); g.lineTo(x - 34, y - 30); g.lineTo(x - 52, y - 2); g.closePath(); }, 0);
  }
  if (a.includes('monocle')) {
    g.strokeStyle = '#d4af37'; g.lineWidth = 7; g.beginPath(); g.arc(x + 32, y - 12, 34, 0, TAU); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(x + 62, y + 4); g.quadraticCurveTo(x + 100, y + 90, x + 56, y + 130); g.stroke();
  }
  if (a.includes('earrings')) for (const s of [-1, 1]) oval(g, x + s * 84, y + 36, 12, 16, '#f4d35e', 4);
  if (a.includes('headset')) {
    g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.arc(x, y - 6, 90, Math.PI * 1.04, Math.PI * 1.96); g.stroke();
    oval(g, x - 87, y + 2, 20, 30, '#333', 5);
    g.lineWidth = 8; g.beginPath(); g.moveTo(x - 84, y + 26); g.quadraticCurveTo(x - 84, y + 92, x - 28, y + 82); g.stroke();
    oval(g, x - 24, y + 82, 14, 11, '#e0112b', 4);
  }
  if (a.includes('cap')) {
    path(g, '#7cf25a', () => { g.arc(x, y - 56, 74, Math.PI, TAU); g.closePath(); });
    path(g, '#4fb233', () => { g.rect(x + 20, y - 66, 110, 18); });
    g.fillStyle = INK; g.font = '900 44px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.fillText('$', x - 6, y - 76);
  }
  if (a.includes('crown')) {
    path(g, '#f7c948', () => { g.moveTo(x - 66, y - 70); g.lineTo(x - 80, y - 146); g.lineTo(x - 36, y - 108); g.lineTo(x, y - 152); g.lineTo(x + 36, y - 108); g.lineTo(x + 80, y - 146); g.lineTo(x + 66, y - 70); g.closePath(); });
    oval(g, x, y - 96, 13, 14, '#e0112b', 4);
  }
}

function person(g, d, mood) {
  const cx = 150, hy = 122;
  if (d.acc.includes('parachute')) {
    path(g, '#f7c948', () => { g.rect(36, 186, 228, 136); });
    g.fillStyle = INK; g.font = '900 26px Impact, "Arial Black", sans-serif'; g.textAlign = 'center';
    g.fillText('$', 58, 266); g.fillText('$', 242, 266);
  }
  // legs
  limb(g, [[124, 318], [106, 356], [100, 392]], 40, d.pants);
  limb(g, [[176, 318], [196, 354], [204, 392]], 40, d.pants);
  oval(g, 88, 400, 42, 19, '#231a18', 5, -0.1);
  oval(g, 216, 400, 42, 19, '#231a18', 5, 0.1);
  // arms, flung up in panic
  const sleeve = d.acc.includes('vest') ? d.shirt : d.top;
  limb(g, [[104, 228], [50, 232], [36, 172]], 34, sleeve);
  limb(g, [[196, 228], [252, 236], [266, 176]], 34, sleeve);
  oval(g, 34, 150, 29, 31, d.skin, 5);
  oval(g, 268, 152, 29, 31, d.skin, 5);
  // torso
  path(g, d.top, () => { g.moveTo(96, 204); g.quadraticCurveTo(150, 186, 204, 204); g.quadraticCurveTo(226, 280, 208, 336); g.quadraticCurveTo(150, 352, 92, 336); g.quadraticCurveTo(74, 280, 96, 204); });
  path(g, d.shirt, () => { g.moveTo(118, 199); g.lineTo(150, d.acc.includes('vest') ? 262 : 280); g.lineTo(182, 199); g.quadraticCurveTo(150, 192, 118, 199); }, 4);
  if (d.tie) path(g, d.tie, () => { g.moveTo(138, 204); g.lineTo(162, 204); g.lineTo(158, 224); g.lineTo(172, 298); g.lineTo(150, 322); g.lineTo(128, 298); g.lineTo(142, 224); g.closePath(); }, 4);
  if (d.acc.includes('vest')) { g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(150, 262); g.lineTo(150, 340); g.stroke(); }
  path(g, '#fdfaf0', () => { g.rect(167, 272, 36, 24); }, 3);
  g.fillStyle = '#e0112b'; g.fillRect(171, 276, 28, 6);
  g.fillStyle = INK; g.fillRect(171, 287, 22, 4);
  if (d.acc.includes('chain')) { g.strokeStyle = '#f7c948'; g.lineWidth = 9; g.setLineDash([12, 4]); g.beginPath(); g.arc(150, 198, 58, 0.25, Math.PI - 0.25); g.stroke(); g.setLineDash([]); oval(g, 150, 264, 25, 25, '#f7c948', 4); g.fillStyle = INK; g.font = '900 32px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.fillText('$', 150, 276); }
  if (d.acc.includes('lanyard')) {
    g.strokeStyle = '#e0112b'; g.lineWidth = 8; g.beginPath(); g.moveTo(112, 202); g.lineTo(146, 276); g.lineTo(188, 202); g.stroke();
    path(g, '#fff', () => { g.rect(104, 270, 88, 58); }, 4);
    g.fillStyle = INK; g.font = '900 24px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.fillText('INTERN', 148, 309);
  }
  if (d.acc.includes('parachute')) { g.strokeStyle = '#7a5b00'; g.lineWidth = 12; g.beginPath(); g.moveTo(108, 206); g.lineTo(112, 330); g.moveTo(192, 206); g.lineTo(188, 330); g.stroke(); }
  // props in the hands
  if (d.acc.includes('clipboard')) {
    g.save(); g.translate(262, 148); g.rotate(0.2);
    path(g, '#9c6b3c', () => g.rect(-48, -66, 96, 132), 5);
    path(g, '#fff', () => g.rect(-38, -48, 76, 104), 3);
    g.fillStyle = '#888'; for (let i = 0; i < 6; i++) g.fillRect(-28, -32 + i * 15, 56 - (i % 3) * 12, 5);
    path(g, '#bbb', () => g.rect(-22, -74, 44, 22), 4);
    g.restore();
  }
  if (d.acc.includes('phone')) {
    g.save(); g.translate(38, 122); g.rotate(-0.3);
    path(g, '#20242c', () => g.rect(-30, -58, 60, 112), 5);
    path(g, '#7fd3ff', () => g.rect(-21, -46, 42, 84), 0);
    g.fillStyle = '#e0112b'; g.font = '900 28px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.fillText('99+', 0, 6);
    g.restore();
  }
  if (d.acc.includes('pizza')) {
    g.save(); g.translate(268, 132); g.rotate(0.35);
    path(g, '#f6c453', () => { g.moveTo(-58, -70); g.lineTo(58, -70); g.lineTo(0, 64); g.closePath(); }, 5);
    path(g, '#c97b2b', () => { g.rect(-64, -88, 128, 24); }, 4);
    oval(g, -16, -36, 16, 16, '#c22b1f', 3); oval(g, 22, -30, 14, 14, '#c22b1f', 3); oval(g, 0, 8, 14, 14, '#c22b1f', 3);
    g.restore();
  }
  if (d.acc.includes('coffees')) {
    path(g, '#8a7a5c', () => g.rect(214, 120, 84, 22), 4);
    for (let i = 0; i < 2; i++) { path(g, '#fff', () => { g.moveTo(222 + i * 38, 56); g.lineTo(256 + i * 38, 56); g.lineTo(251 + i * 38, 122); g.lineTo(227 + i * 38, 122); g.closePath(); }, 4); path(g, '#6f4a2a', () => g.rect(224 + i * 38, 78, 30, 24), 0); }
  }
  // head
  if (d.style === 'bob') hair(g, d, cx, hy);
  oval(g, cx - 82, hy + 4, 20, 26, d.skin, 5);
  oval(g, cx + 82, hy + 4, 20, 26, d.skin, 5);
  oval(g, cx, hy, 84, 92, d.skin);
  oval(g, cx + 48, hy + 38, 20, 12, 'rgba(230,80,70,.22)', 0);
  oval(g, cx - 48, hy + 38, 20, 12, 'rgba(230,80,70,.22)', 0);
  if (d.style !== 'bob') hair(g, d, cx, hy);
  else path(g, d.hair, () => { g.moveTo(cx - 82, hy - 30); g.quadraticCurveTo(cx - 70, hy - 104, cx, hy - 96); g.quadraticCurveTo(cx + 70, hy - 104, cx + 82, hy - 30); g.quadraticCurveTo(cx + 30, hy - 58, cx, hy - 44); g.quadraticCurveTo(cx - 30, hy - 58, cx - 82, hy - 30); });
  face(g, d, cx, hy, mood);
  faceGear(g, d, cx, hy);
}

function dog(g, mood) {
  const tan = '#d99a43', dark = '#a8691f';
  g.save();
  limb(g, [[104, 320], [92, 388]], 40, tan); limb(g, [[196, 320], [210, 388]], 40, tan);
  limb(g, [[96, 252], [44, 222], [34, 172]], 36, tan); limb(g, [[204, 252], [258, 222], [268, 172]], 36, tan);
  limb(g, [[210, 318], [272, 330], [288, 282]], 24, dark);
  path(g, tan, () => { g.ellipse(150, 282, 82, 96, 0, 0, TAU); });
  oval(g, 150, 298, 50, 68, '#f3ddb0', 0);
  path(g, '#e0112b', () => { g.moveTo(132, 222); g.lineTo(168, 222); g.lineTo(160, 244); g.lineTo(176, 318); g.lineTo(150, 346); g.lineTo(124, 318); g.lineTo(140, 244); g.closePath(); }, 4);
  oval(g, 150, 134, 92, 92, tan);
  path(g, dark, () => { g.moveTo(74, 82); g.quadraticCurveTo(0, 60, 26, 196); g.quadraticCurveTo(70, 190, 88, 118); g.closePath(); });
  path(g, dark, () => { g.moveTo(226, 82); g.quadraticCurveTo(300, 60, 274, 196); g.quadraticCurveTo(230, 190, 212, 118); g.closePath(); });
  oval(g, 150, 178, 58, 48, '#f3ddb0', 5);
  oval(g, 150, 152, 24, 17, INK, 0);
  for (const s of [-1, 1]) {
    oval(g, 150 + s * 38, 104, 25, 28, '#fff', 5);
    oval(g, 150 + s * 36, 108, 15, 17, INK, 0);
    oval(g, 150 + s * 31, 100, 6, 6, '#fff', 0);
  }
  g.strokeStyle = INK; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(118, 186); g.quadraticCurveTo(150, 210, 182, 186); g.stroke();
  path(g, '#f07f93', () => { g.moveTo(134, 198); g.quadraticCurveTo(150, 260, 170, 196); g.quadraticCurveTo(150, 206, 134, 198); }, 4);
  g.restore();
}

export function drawBody(kind, mood = 'ok') {
  const c = makeCanvas(SPRITE_W, SPRITE_H), g = c.getContext('2d');
  const d = CAST[kind];
  g.translate(SPRITE_W * 0.06, SPRITE_H * 0.075); g.scale(0.88, 0.88);
  if (d.dog) dog(g, mood); else person(g, d, mood);
  return c;
}

// a severed arm or leg of this person, stump up
export function drawLimb(kind, which) {
  const d = CAST[kind], c = makeCanvas(110, 230), g = c.getContext('2d');
  const isDog = !!d.dog;
  const cloth = isDog ? '#d99a43' : which === 'leg' ? d.pants : (d.acc.includes('vest') ? d.shirt : d.top);
  limb(g, which === 'leg' ? [[55, 34], [48, 110], [55, 180]] : [[55, 34], [44, 112], [58, 172]], 42, cloth);
  if (which === 'leg') oval(g, 70, 198, 40, 20, isDog ? '#a8691f' : '#231a18', 5);
  else oval(g, 58, 194, 29, 31, isDog ? '#a8691f' : d.skin, 5);
  oval(g, 55, 32, 27, 17, '#8d0710', 5);
  oval(g, 55, 32, 11, 8, '#f6efe0', 3);
  return c;
}

export function drawStapler() {
  const c = makeCanvas(240, 140), g = c.getContext('2d');
  path(g, '#2b2b2f', () => { g.moveTo(14, 112); g.lineTo(226, 112); g.lineTo(226, 130); g.lineTo(14, 130); g.closePath(); }, 5);
  path(g, '#e0112b', () => { g.moveTo(20, 74); g.quadraticCurveTo(24, 16, 92, 14); g.lineTo(214, 26); g.quadraticCurveTo(234, 32, 228, 74); g.lineTo(214, 88); g.lineTo(32, 98); g.closePath(); }, 6);
  path(g, 'rgba(255,255,255,.4)', () => { g.moveTo(52, 34); g.lineTo(170, 34); g.lineTo(170, 46); g.lineTo(46, 50); g.closePath(); }, 0);
  oval(g, 36, 100, 20, 20, '#b9bec6', 5);
  g.strokeStyle = '#e9edf2'; g.lineWidth = 7; g.beginPath(); g.moveTo(196, 92); g.lineTo(196, 108); g.moveTo(212, 92); g.lineTo(212, 108); g.stroke();
  return c;
}

// the office behind everything, drawn once per screen size
export function drawOffice(w, h) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#3c4a3f'); sky.addColorStop(1, '#232a22');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const u = h / 1000;
  // ceiling tiles and strip lights
  g.fillStyle = '#4b574a'; g.fillRect(0, 0, w, 130 * u);
  g.strokeStyle = '#2f382e'; g.lineWidth = 3 * u;
  for (let x = 0; x < w; x += 170 * u) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 130 * u); g.stroke(); }
  g.beginPath(); g.moveTo(0, 65 * u); g.lineTo(w, 65 * u); g.stroke();
  for (let x = 90 * u; x < w; x += 510 * u) {
    g.fillStyle = 'rgba(233,246,200,.13)';
    g.beginPath(); g.moveTo(x, 110 * u); g.lineTo(x + 280 * u, 110 * u); g.lineTo(x + 430 * u, 700 * u); g.lineTo(x - 150 * u, 700 * u); g.fill();
    g.fillStyle = '#e9f6c8'; g.fillRect(x, 84 * u, 280 * u, 26 * u);
  }
  // posters
  const posters = ['SYNERGY', 'HANG IN THERE', 'WE ARE A FAMILY', 'DO MORE WITH LESS', 'SMILE'];
  let i = 0;
  for (let x = 70 * u; x < w - 100 * u; x += 430 * u, i++) {
    const pw = 270 * u, ph = 330 * u, py = 215 * u;
    g.fillStyle = '#121512'; g.fillRect(x, py, pw, ph);
    g.strokeStyle = '#6d6a54'; g.lineWidth = 8 * u; g.strokeRect(x, py, pw, ph);
    g.fillStyle = ['#506b73', '#7b6a43', '#70504d', '#5d6b49', '#655672'][i % 5]; g.fillRect(x + 26 * u, py + 26 * u, pw - 52 * u, ph * 0.58);
    g.fillStyle = '#c9c3a3'; g.textAlign = 'center';
    const t = posters[i % posters.length];
    g.font = `900 ${Math.min(38 * u, (pw - 30 * u) / t.length * 1.9)}px Impact, "Arial Black", sans-serif`;
    g.fillText(t, x + pw / 2, py + ph - 52 * u);
  }
  // cubicles
  for (let x = -60 * u; x < w; x += 390 * u) {
    g.fillStyle = '#596155'; g.fillRect(x, 700 * u, 360 * u, 300 * u);
    g.fillStyle = '#6d7566'; g.fillRect(x, 700 * u, 360 * u, 22 * u);
    g.fillStyle = '#171b17'; g.fillRect(x + 110 * u, 610 * u, 150 * u, 100 * u);
    g.fillStyle = '#9fd28d'; g.globalAlpha = 0.55; g.fillRect(x + 122 * u, 622 * u, 126 * u, 76 * u); g.globalAlpha = 1;
    g.fillStyle = '#e9dc6a'; g.save(); g.translate(x + 300 * u, 780 * u); g.rotate(0.1); g.fillRect(-36 * u, -36 * u, 72 * u, 72 * u); g.restore();
  }
  const v = g.createRadialGradient(w / 2, h * 0.45, h * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  return c;
}

export { shade };
