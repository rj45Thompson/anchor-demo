// The gunner's instrument panel: round dials drawn on a canvas over the stamped-metal plate.
import {GUN, D2R, mmss, TARGET_AT} from './rules.js';

const W = 560, FULL = 236, AMBER = '#ffb03a', PAPER = '#e9dfc3', DIM = '#8d8264', RED = '#e0432a';
const plate = new Image(); plate.src = new URL('../art/panel.png', import.meta.url);

function face(g, x, y, r, title) {
  g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.fillStyle = '#0c0d09'; g.fill();
  g.lineWidth = 2.5; g.strokeStyle = '#8a7640'; g.stroke();
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 2, x, y, r);
  gr.addColorStop(0, '#24261b'); gr.addColorStop(1, '#0d0e0a');
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = gr; g.fill();
  g.font = "10px 'Special Elite', monospace"; g.fillStyle = DIM; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(title, x, y + r * 0.42);
}
function ticks(g, x, y, r, from, sweep, n, labels) {
  g.strokeStyle = PAPER; g.fillStyle = PAPER; g.font = "10px 'Special Elite', monospace";
  for (let i = 0; i <= n; i++) {
    const a = from + sweep * i / n, l = labels && labels[i];
    g.lineWidth = l != null ? 2 : 1;
    g.beginPath(); g.moveTo(x + Math.cos(a) * (r - (l != null ? 8 : 5)), y + Math.sin(a) * (r - (l != null ? 8 : 5))); g.lineTo(x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1)); g.stroke();
    if (l != null && l !== '') g.fillText(String(l), x + Math.cos(a) * (r - 17), y + Math.sin(a) * (r - 17));
  }
}
function needle(g, x, y, len, a, color = AMBER, w = 2.4) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.moveTo(len, 0); g.lineTo(0, w * 1.4); g.lineTo(-len * 0.22, 0); g.lineTo(0, -w * 1.4); g.closePath();
  g.fillStyle = color; g.fill();
  g.restore();
  g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = '#8a7640'; g.fill();
}
function drum(g, x, y, text, color) {
  const cw = 21;
  g.font = "26px 'Black Ops One', Impact, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...text].forEach((ch, i) => {
    g.fillStyle = '#0a0a07'; g.fillRect(x + i * cw, y, cw - 2, 34);
    g.strokeStyle = '#8a7640'; g.lineWidth = 1; g.strokeRect(x + i * cw + 0.5, y + 0.5, cw - 3, 33);
    g.fillStyle = color; g.fillText(ch, x + i * cw + cw / 2 - 1, y + 18);
  });
}

// slim (a phone): only the row a gunner needs, rounds, time, kills, the ship and the barrels, without the four dials
export function makeGauges(canvas, slim = false) {
  const H = slim ? 92 : FULL, small = `${slim ? 13 : 10}px 'Special Elite', monospace`;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  return function draw(v) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (plate.complete && plate.naturalWidth) {
      // nine-slice the plate to the panel's size
      const s = 34, d = 18, iw = plate.naturalWidth, ih = plate.naturalHeight;
      const xs = [0, s, iw - s, iw], ys = [0, s, ih - s, ih], dx = [0, d, W - d, W], dy = [0, d, H - d, H];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
        g.drawImage(plate, xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j], dx[i], dy[j], dx[i + 1] - dx[i], dy[j + 1] - dy[j]);
    }
    if (slim) { row(v); return; }
    dials(v);
    // the lower row
    g.font = small; g.fillStyle = DIM; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('ROUNDS', 28, 162); g.fillText('TO TARGET', 138, 162); g.fillText('KILLS', 248, 162); g.fillText('AIRFRAME', 312, 162);
    drum(g, 28, 172, String(v.ammo).padStart(4, '0'), v.ammo < 150 ? RED : AMBER);
    drum(g, 138, 172, v.toTarget > 0 ? mmss(v.toTarget) : '0:00', v.toTarget < 60 ? RED : AMBER);
    drum(g, 248, 172, String(v.kills).padStart(2, '0'), AMBER);
    const hull = Math.max(0, Math.round(100 - v.damage));
    drum(g, 312, 172, String(hull).padStart(3, '0'), hull < 35 ? RED : AMBER);
    g.textAlign = 'left'; g.font = small; g.fillStyle = v.locked ? RED : DIM;
    g.fillText(v.locked ? 'BARRELS HOT' : 'BARRELS', 396, 162);
    g.fillStyle = '#0a0a07'; g.fillRect(396, 172, 136, 34);
    g.strokeStyle = '#8a7640'; g.strokeRect(396.5, 172.5, 135, 33);
    for (let i = 0; i < 16; i++) {
      const on = v.heat > i / 16;
      g.fillStyle = on ? (v.locked || i > 12 ? RED : i > 8 ? '#f0702a' : AMBER) : '#1d1e15';
      g.fillRect(401 + i * 8, 178, 6, 22);
    }
  };
  // a phone: drawn at half size, so everything twice as big: the numbers 17 pixels tall and the words 12, with short words so that they fit
  function row(v) {
    const hull = Math.max(0, Math.round(100 - v.damage)), big = (x, text, color) => { g.font = "35px 'Black Ops One', Impact, sans-serif"; g.textAlign = 'center'; [...text].forEach((ch, i) => { const cx = x + i * 26; g.fillStyle = '#0a0a07'; g.fillRect(cx, 39, 24, 42); g.fillStyle = color; g.fillText(ch, cx + 12, 61); }); };
    const word = (x, text, color = PAPER) => { g.font = "25px 'Special Elite', monospace"; g.textAlign = 'left'; g.fillStyle = color; g.fillText(text, x, 24); };
    g.textBaseline = 'middle';
    word(16, 'ROUNDS'); word(134, 'TIME'); word(246, 'KILLS'); word(338, 'SHIP'); word(432, v.locked ? 'HOT' : 'HEAT', v.locked ? RED : PAPER);
    big(16, String(v.ammo).padStart(4, '0'), v.ammo < 150 ? RED : AMBER); big(134, v.toTarget > 0 ? mmss(v.toTarget) : '0:00', v.toTarget < 60 ? RED : AMBER);
    big(252, String(v.kills).padStart(2, '0'), AMBER); big(334, String(hull).padStart(3, '0'), hull < 35 ? RED : AMBER);
    g.fillStyle = '#0a0a07'; g.fillRect(428, 39, 116, 42);
    for (let i = 0; i < 9; i++) { g.fillStyle = v.heat > i / 9 ? (v.locked || i > 6 ? RED : i > 4 ? '#f0702a' : AMBER) : '#1d1e15'; g.fillRect(433 + i * 12, 45, 9, 30); }
  }
  function dials(v) {
    const R = 56, y = 80, UP = -Math.PI / 2, TAU = Math.PI * 2;
    // altimeter: thousands on the short needle, hundreds on the long one
    let x = 82;
    face(g, x, y, R, 'ALT FT');
    ticks(g, x, y, R, UP, TAU, 50, {0: 0, 5: 1, 10: 2, 15: 3, 20: 4, 25: 5, 30: 6, 35: 7, 40: 8, 45: 9});
    needle(g, x, y, R * 0.55, UP + (v.altitude % 10000) / 10000 * TAU, PAPER, 3.2);
    needle(g, x, y, R * 0.86, UP + (v.altitude % 1000) / 1000 * TAU);
    // airspeed
    x = 214;
    face(g, x, y, R, 'IAS MPH');
    ticks(g, x, y, R, Math.PI * 0.75, Math.PI * 1.5, 20, {0: 50, 5: 100, 10: 150, 15: 200, 20: 250});
    needle(g, x, y, R * 0.84, Math.PI * 0.75 + (v.airspeed - 50) / 200 * Math.PI * 1.5);
    // azimuth: the ship from above, the needle is where the guns point
    x = 346;
    face(g, x, y, R, 'AZIMUTH');
    ticks(g, x, y, R, UP, TAU, 12, {0: 12, 3: 3, 6: 6, 9: 9});
    g.save(); g.translate(x, y); g.fillStyle = '#5a5c3a';
    g.fillRect(-3, -19, 6, 38); g.fillRect(-26, -7, 52, 7); g.fillRect(-11, 13, 22, 5);
    g.restore();
    needle(g, x, y, R * 0.84, UP + v.az);
    // elevation: a half dial, straight up to straight down
    x = 478;
    face(g, x, y, R, '');
    ticks(g, x, y, R, UP, Math.PI, 12, {0: 90, 6: 0, 12: 90});
    g.font = "10px 'Special Elite', monospace"; g.fillStyle = DIM; g.fillText('ELEV', x - 27, y);
    needle(g, x, y, R * 0.84, -v.el);
    g.font = "17px 'Black Ops One', Impact, sans-serif"; g.fillStyle = AMBER;
    g.fillText((v.el < -0.008 ? '−' : '+') + Math.abs(Math.round(v.el / D2R)) + '°', x - 29, y + 22);
  }
}
