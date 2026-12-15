// What a cabinet shows: its attract picture on the screen and its name board, drawn in code. The bodies are models (models/, machines.js).
// THREE is passed in, so node can load it too.

export function canvasTex(THREE, w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.g = g;
  return t;
}
export function label(g, text, x, y, size, fill, max) {
  g.font = `900 ${size}px system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = size / 7; g.strokeStyle = '#000a'; g.strokeText(text, x, y, max);
  g.fillStyle = fill; g.fillText(text, x, y, max);
}
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// the attract pictures, 256x192, t in seconds
export const SCREENS = {
  // our own drawing: a horned boss, its health bar, and five small heroes under it
  bossripper(g, t) {
    g.fillStyle = '#1a0508'; g.fillRect(0, 0, 256, 192);
    const bob = Math.sin(t * 2) * 4;
    g.fillStyle = '#7f1d1d'; g.beginPath(); g.moveTo(70, 132); g.lineTo(84, 72 + bob); g.lineTo(62, 30 + bob); g.lineTo(104, 58 + bob); g.lineTo(152, 58 + bob); g.lineTo(194, 30 + bob); g.lineTo(172, 72 + bob); g.lineTo(186, 132); g.fill();
    g.fillStyle = Math.floor(t * 3) % 5 ? '#ffd166' : '#fff';
    g.fillRect(100, 78 + bob, 18, 9); g.fillRect(138, 78 + bob, 18, 9);
    g.fillStyle = '#000'; g.fillRect(104, 104 + bob, 48, 8);
    g.fillStyle = '#3b0d0d'; g.fillRect(28, 8, 200, 12);
    g.fillStyle = '#ef4444'; g.fillRect(30, 10, 196 * (1 - (t * 0.08) % 1), 8);
    const cols = ['#59e6ff', '#39e75f', '#ffd166', '#ff6f91', '#c084fc'];
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 44, y = 140 - Math.abs(Math.sin(t * 5 + i * 1.3)) * 10;
      g.strokeStyle = cols[i]; g.lineWidth = 5; g.beginPath(); g.arc(x, y - 6, 6, 0, 7); g.moveTo(x, y); g.lineTo(x, y + 16); g.moveTo(x - 8, y + 26); g.lineTo(x, y + 16); g.lineTo(x + 8, y + 26); g.moveTo(x, y + 6); g.lineTo(x + 12, y - 6); g.stroke();
    }
    label(g, 'PRESS PLAY', 128, 180, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  tidewall(g, t) {
    g.fillStyle = '#0b2350'; g.fillRect(0, 0, 256, 192);
    for (let row = 0; row < 5; row++) {
      g.strokeStyle = `rgba(90,220,235,${0.25 + row * 0.1})`; g.lineWidth = 4; g.beginPath();
      for (let x = 0; x <= 256; x += 8) g.lineTo(x, 30 + row * 34 + Math.sin(x / 26 + t * 2 + row) * 6);
      g.stroke();
    }
    g.fillStyle = '#d8b46a'; g.beginPath(); g.ellipse(160, 130, 84, 44, 0, 0, Math.PI * 2); g.fill();
    const built = Math.floor(t * 4) % 16;
    g.fillStyle = '#cfd5e6';
    for (let i = 0; i < built; i++) {
      const a = i / 14 * Math.PI * 2;
      g.fillRect(160 + Math.cos(a) * 52 - 8, 126 + Math.sin(a) * 28 - 8, 15, 15);
    }
    g.fillStyle = '#ff6f91'; g.fillRect(152, 108, 16, 30); g.fillRect(168, 108, 16, 10);
    const sx = 20 + (t * 22) % 70, sy = 92 + Math.sin(t * 3) * 4;
    g.fillStyle = '#7a4a2a'; g.fillRect(sx, sy + 14, 34, 9);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(sx + 16, sy - 12); g.lineTo(sx + 16, sy + 12); g.lineTo(sx + 34, sy + 12); g.fill();
    const k = (t * 0.8) % 1;
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(sx + 30 + k * 90, sy - Math.sin(k * Math.PI) * 55 + k * 30, 4, 0, 7); g.fill();
    label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  breakout(g, t) {
    g.fillStyle = '#0c0a1e'; g.fillRect(0, 0, 256, 192);
    const cols = ['#ff6f91', '#ffb000', '#ffd166', '#39e75f', '#2fd3c6'], gone = Math.floor(t * 3) % 30;
    for (let i = 0; i < 40; i++) if ((i * 7) % 40 >= gone) { g.fillStyle = cols[Math.floor(i / 8)]; g.fillRect(12 + (i % 8) * 29.5, 34 + Math.floor(i / 8) * 15, 26, 11); }
    const tri = (v) => Math.abs((v % 2) - 1), bx = 20 + tri(t * 0.9) * 216, by = 112 + tri(t * 1.7) * 44;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, 6, 0, 7); g.fill();
    g.fillStyle = '#59e6ff'; g.fillRect(Math.max(8, Math.min(196, bx - 26)), 164, 52, 8);
    label(g, 'PRESS PLAY', 128, 20, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  starfighter(g, t) {
    g.fillStyle = '#05081c'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#cfe3ff';
    for (let i = 0; i < 50; i++) { const y = (i * 53 + t * (30 + i % 5 * 22)) % 192; g.fillRect((i * 97) % 256, y, 2, 2 + i % 5); }
    const x = 128 + Math.sin(t * 1.2) * 60;
    g.fillStyle = '#3b82f6'; g.beginPath(); g.moveTo(x, 108); g.lineTo(x + 30, 156); g.lineTo(x, 144); g.lineTo(x - 30, 156); g.fill();
    g.fillStyle = '#ffd166'; for (let i = 0; i < 3; i++) g.fillRect(x - 2, 96 - ((t * 220 + i * 40) % 100), 4, 14);
    g.fillStyle = '#ff5a7a'; g.beginPath(); g.arc(128 - Math.sin(t * 0.9) * 80, 54, 12, 0, 7); g.fill();
    label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  shatterbelt(g, t) {
    g.fillStyle = '#120a04'; g.fillRect(0, 0, 256, 192);
    for (let i = 0; i < 9; i++) {
      const x = (i * 71 + t * (14 + i * 3)) % 300 - 20, y = 24 + (i * 47) % 140, r = 9 + (i % 4) * 5;
      g.fillStyle = i % 2 ? '#8a6a48' : '#b08a5a'; g.beginPath();
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + t * (i % 2 ? 1 : -1), rr = r * (0.75 + ((k * 3 + i) % 4) / 10); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.fill();
    }
    g.strokeStyle = '#59e6ff'; g.lineWidth = 3; const a = t * 1.7;
    g.beginPath(); g.arc(128, 96, 11, 0, 7); g.moveTo(128, 96); g.lineTo(128 + Math.cos(a) * 90, 96 + Math.sin(a) * 90); g.stroke();
    label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  jukebox(g, t) {
    g.fillStyle = '#14041a'; g.fillRect(0, 0, 256, 192);
    const lanes = ['#22c55e', '#ef4444', '#facc15', '#3b82f6', '#f97316'];
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = '#ffffff30'; g.lineWidth = 2; g.beginPath(); g.moveTo(108 + i * 10, 20); g.lineTo(28 + i * 50, 160); g.stroke();
      const k = (t * 0.7 + i * 0.37) % 1;
      g.fillStyle = lanes[i]; g.beginPath(); g.ellipse(108 + i * 10 + (-80 + i * 40) * k, 20 + 140 * k, 4 + 12 * k, 2 + 6 * k, 0, 0, 7); g.fill();
      g.strokeStyle = lanes[i]; g.lineWidth = 3; g.beginPath(); g.ellipse(28 + i * 50, 160, 16, 8, 0, 0, 7); g.stroke();
    }
    label(g, 'PRESS PLAY', 128, 182, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // a dead ember world, a ship over it (our own drawing)
  emberreach(g, t) {
    g.fillStyle = '#0a0610'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#ffd9b0'; for (let i = 0; i < 40; i++) g.fillRect((i * 101 - t * (6 + i % 3 * 9)) % 256 + 256 & 255, (i * 47) % 130, 2, 2);
    const r = g.createRadialGradient(178, 236, 20, 178, 236, 160); r.addColorStop(0, '#ffcf6b'); r.addColorStop(0.45, '#e2561b'); r.addColorStop(1, '#3a0d06');
    g.fillStyle = r; g.beginPath(); g.arc(178, 236, 130, 0, 7); g.fill();
    const x = 40 + (t * 26) % 190, y = 96 + Math.sin(t * 2) * 8;
    g.fillStyle = '#e8f4ff'; g.beginPath(); g.moveTo(x + 26, y); g.lineTo(x - 14, y - 12); g.lineTo(x - 6, y); g.lineTo(x - 14, y + 12); g.fill();
    g.fillStyle = '#59e6ff'; g.fillRect(x - 24 - Math.sin(t * 20) * 4, y - 2, 12, 4);
    label(g, 'EMBER REACH', 128, 32, 34, '#ffb347');
    label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // the classics' attract pictures are our own drawings, not the games' art
  doom(g, t) {
    g.fillStyle = '#180404'; g.fillRect(0, 0, 256, 192);
    for (let i = 0; i < 64; i++) { const h = 24 + Math.abs(Math.sin(i * 0.9 + t * 6)) * 16 + Math.abs(Math.sin(i * 0.31 - t * 2)) * 22; g.fillStyle = i % 2 ? '#dc2626' : '#f97316'; g.fillRect(i * 4, 160 - h, 4, h); }
    label(g, 'DOOM', 128, 46, 62, '#ffb000');
    label(g, 'SHAREWARE · VIOLENT', 128, 86, 16, '#fff');
    label(g, 'PRESS PLAY', 128, 178, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // no id logo or game art here: Quake's licence keeps those inside the game, so this is stone blocks, a torch and plain lettering
  quake(g, t) {
    g.fillStyle = '#0f0b08'; g.fillRect(0, 0, 256, 192);
    for (let row = 0; row < 6; row++) for (let i = -1; i < 6; i++) {
      const k = (i * 7 + row * 13 + 40) % 5;
      g.fillStyle = ['#3a2c1c', '#4a3822', '#2f2417', '#43311f', '#36281a'][k];
      g.fillRect(i * 52 + (row % 2) * 26 + 1, row * 32 + 1, 50, 30);
    }
    for (const x of [30, 226]) {
      const h = 18 + Math.sin(t * 11 + x) * 4;
      g.fillStyle = '#f97316'; g.beginPath(); g.ellipse(x, 104 - h / 2, 8, h, 0, 0, 7); g.fill();
      g.fillStyle = '#ffd166'; g.beginPath(); g.ellipse(x, 108 - h / 3, 4, h / 2, 0, 0, 7); g.fill();
      g.fillStyle = '#1b1208'; g.fillRect(x - 4, 108, 8, 34);
    }
    label(g, 'QUAKE', 128, 66, 46, '#d8b98a', 160);
    label(g, 'SHAREWARE · VIOLENT', 128, 106, 15, '#fff', 170);
    label(g, 'PRESS PLAY', 128, 178, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  2048(g, t) {
    g.fillStyle = '#bbada0'; g.fillRect(0, 0, 256, 192);
    const cols = ['#eee4da', '#ede0c8', '#f2b179', '#f59563', '#f67c5f', '#edc22e'], step = Math.floor(t * 1.5);
    for (let i = 0; i < 12; i++) {
      const x = 16 + (i % 4) * 57, y = 10 + Math.floor(i / 4) * 50, k = (i * 5 + step) % 9;
      g.fillStyle = k < 6 ? cols[k] : '#cdc1b4'; g.fillRect(x, y, 53, 46);
      if (k < 6) { g.fillStyle = k < 2 ? '#776e65' : '#fff'; g.font = '900 22px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(2 << k), x + 26, y + 24); }
    }
    label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  tyrian(g, t) {
    g.fillStyle = '#04101f'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#2b4a63';
    for (let i = 0; i < 18; i++) { const y = (i * 61 + t * 45) % 220 - 14; g.fillRect((i * 83) % 248, y, 8 + i % 3 * 6, 6); }
    const x = 128 + Math.sin(t * 1.6) * 70;
    g.fillStyle = '#cfe3ff'; g.beginPath(); g.moveTo(x, 110); g.lineTo(x + 8, 134); g.lineTo(x + 24, 150); g.lineTo(x - 24, 150); g.lineTo(x - 8, 134); g.fill();
    g.fillStyle = '#ffd166'; for (let i = 0; i < 4; i++) { const y = 100 - ((t * 190 + i * 24) % 96); g.fillRect(x - 12, y, 4, 10); g.fillRect(x + 8, y, 4, 10); }
    g.fillStyle = '#ff5a7a'; for (let i = 0; i < 4; i++) g.fillRect(30 + i * 56 + Math.sin(t * 2 + i) * 14, 58 + Math.cos(t * 2 + i) * 6, 22, 12);
    label(g, 'TYRIAN', 128, 28, 42, '#59e6ff');
    label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  jazz(g, t) {
    g.fillStyle = '#3b2a86'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#2f9e44'; g.fillRect(0, 142, 256, 50);
    g.fillStyle = '#ffd166'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((i * 64 - t * 70 % 64) + 20, 96, 6, 0, 7); g.fill(); }
    const y = 118 - Math.abs(Math.sin(t * 3.2)) * 38;
    g.fillStyle = '#4ade80'; g.beginPath(); g.ellipse(92, y + 8, 14, 17, 0, 0, 7); g.fill(); g.beginPath(); g.arc(98, y - 14, 11, 0, 7); g.fill();
    g.fillRect(89, y - 45, 6, 28); g.fillRect(100, y - 42, 6, 26);
    g.fillStyle = '#ef4444'; g.fillRect(87, y - 25, 24, 5);
    g.fillStyle = '#60a5fa'; g.fillRect(100, y + 2, 26, 8);
    label(g, 'JAZZ', 190, 56, 44, '#a3e635');
    label(g, 'SHAREWARE', 190, 88, 15, '#fff');
    label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  omf(g, t) {
    g.fillStyle = '#16082a'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#3a2259'; g.fillRect(0, 148, 256, 44);
    const robot = (x, col, way, reach) => {
      g.fillStyle = col;
      g.fillRect(x - 12, 76, 24, 40); g.fillRect(x - 8, 60, 16, 14); g.fillRect(x - 12, 116, 8, 34); g.fillRect(x + 4, 116, 8, 34);
      g.fillRect(way > 0 ? x + 12 : x - 12 - reach, 84, reach, 8);
    };
    const hit = Math.max(0, Math.sin(t * 4));
    robot(84 + Math.sin(t * 1.4) * 10, '#59e6ff', 1, 16 + hit * 30);
    robot(176 - Math.sin(t * 1.4) * 10, '#ff6f91', -1, 16 + Math.max(0, -Math.sin(t * 4)) * 30);
    if (hit > 0.9) { g.fillStyle = '#ffd166'; g.beginPath(); g.arc(132, 88, 9, 0, 7); g.fill(); }
    label(g, 'OMF 2097', 128, 32, 36, '#c084fc');
    label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  bomber(g, t) {
    g.fillStyle = '#2b1840'; g.fillRect(0, 0, 256, 192);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) { g.fillStyle = (x + y) % 2 ? '#b9c98a' : '#a9bb7a'; g.fillRect(24 + x * 30, 30 + y * 26, 30, 26); }
    for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) if (x % 2 && y % 2) { g.fillStyle = '#6a6a78'; g.fillRect(28 + x * 30, 36 + y * 26, 22, 16); g.fillStyle = '#ffd88a'; g.fillRect(34 + x * 30, 30 + y * 26, 10, 8); }
    else if ((x * 3 + y * 5) % 4 === 0) { g.fillStyle = '#c4893f'; g.fillRect(27 + x * 30, 33 + y * 26, 24, 20); g.fillStyle = '#d8483c'; g.fillRect(36 + x * 30, 39 + y * 26, 6, 8); }
    const k = (t * 1.3) % 1, bx = 24 + 30 * 2.5, by = 30 + 26 * 1.5, big = 1 + Math.floor(t * 1.3) % 2;
    if (k < 0.7) { g.fillStyle = '#14141c'; g.beginPath(); g.arc(bx, by + 4, 11 + Math.sin(t * 20) * 1.5, 0, 7); g.fill(); g.fillStyle = '#ffc040'; g.beginPath(); g.arc(bx + 6, by - 9, 3 + Math.sin(t * 30), 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(bx - 6, by, 4, 5); g.fillRect(bx + 2, by, 4, 5); }
    else { g.fillStyle = '#ffa040'; for (let i = -big - 1; i <= big + 1; i++) { g.fillRect(bx - 12 + i * 30, by - 8, 26, 22); g.fillRect(bx - 13, by - 8 + i * 26, 26, 22); } g.fillStyle = '#fff4c0'; g.fillRect(bx - 8, by - 4, 16, 14); }
    g.fillStyle = '#ff5a7a'; g.font = '900 22px sans-serif'; g.textAlign = 'center'; g.fillText('BAKUDAN BASH', 128, 20);
    label(g, 'PRESS PLAY', 128, 182, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  minebot(g, t) {
    g.fillStyle = '#05050f'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#ffffff66'; for (let i = 0; i < 24; i++) g.fillRect((i * 61) % 256, (i * 37) % 192, 1.5, 1.5);
    g.fillStyle = '#7a6a4c'; g.beginPath(); g.arc(70, 120, 34, 0, 7); g.fill(); g.fillStyle = '#ffd166'; for (const [x, y] of [[58, 112], [82, 128], [66, 134]]) g.fillRect(x, y, 5, 5);
    const dx = 120 + Math.sin(t * 1.4) * 14, dy = 92 + Math.cos(t * 1.1) * 8;
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(dx, dy, 9, 0, 7); g.fill();
    const px = 205 - ((t * 20) % 40), py = 70;
    g.fillStyle = '#ff4d5e'; g.beginPath(); g.moveTo(px, py - 9); g.lineTo(px + 9, py + 7); g.lineTo(px - 9, py + 7); g.fill();
    if (Math.floor(t * 3) % 2) { g.strokeStyle = '#ffd166'; g.lineWidth = 2; g.beginPath(); g.moveTo(dx, dy); g.lineTo(px, py); g.stroke(); }
    g.fillStyle = '#ffd166'; g.font = '900 15px sans-serif'; g.textAlign = 'center'; g.fillText('PROGRAM AN AI', 128, 24); g.fillText('TO MINE AN ASTEROID', 128, 42);
    label(g, 'PRESS PLAY', 128, 178, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  dragrace(g, t) {
    g.fillStyle = '#1a0d22'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#35303f'; g.fillRect(0, 70, 256, 100);
    g.fillStyle = '#ffd166';
    for (let x = -(t * 260) % 48; x < 256; x += 48) g.fillRect(x, 118, 26, 4);
    const car = (x, y, col) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y - 16); g.lineTo(x + 34, y - 18); g.lineTo(x + 86, y - 5); g.lineTo(x + 86, y); g.fill();
      g.fillRect(x - 6, y - 30, 16, 5); g.fillRect(x + 2, y - 27, 3, 14);
      g.fillStyle = '#000';
      for (const [wx, r] of [[x + 14, 12], [x + 74, 6]]) { g.beginPath(); g.arc(wx, y + 12 - r, r, 0, 7); g.fill(); }
      g.fillStyle = Math.floor(t * 14) % 2 ? '#ffd166' : '#ff5a1f';
      g.beginPath(); g.moveTo(x - 2, y - 8); g.lineTo(x - 30, y - 4); g.lineTo(x - 2, y); g.fill();
    };
    car(70 + Math.sin(t * 1.3) * 34, 100, '#ff5a1f');
    car(70 + Math.sin(t * 1.3 + 2) * 34, 152, '#2fd3c6');
    const lit = Math.floor(t * 2) % 5;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i < lit ? (i === 3 ? '#39e75f' : '#ffb000') : '#4a4358';
      g.beginPath(); g.arc(98 + i * 20, 30, 8, 0, 7); g.fill();
    }
    label(g, 'PRESS PLAY', 128, 56, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
};

// what a cabinet's screen shows (256x192): its attract picture, and on an early build the words saying so
export function screenDraw(c) {
  return c.preAlpha ? (g, t) => { SCREENS[c.id](g, t); g.fillStyle = '#ffd166'; g.fillRect(0, 0, 256, 30); g.fillStyle = '#1b1230'; g.font = '900 19px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PRE-ALPHA PROTOTYPE', 128, 16, 246); } : SCREENS[c.id];
}
// a cabinet's name board. A long name takes two lines, so the letters stay big (the arcade hall is read from across the room)
export function marqueeTex(THREE, c) {
  return canvasTex(THREE, 512, 160, (g, w, h) => {
    g.fillStyle = hex(c.color); g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d0920'; g.fillRect(9, 9, w - 18, h - 18);
    const words = c.title.split(' ');
    let lines = [c.title];
    if (c.title.length > 10 && words.length > 1) { const k = Math.ceil(words.length / 2); lines = [words.slice(0, k).join(' '), words.slice(k).join(' ')]; }
    const size = lines.length > 1 ? 68 : 92;
    lines.forEach((ln, i) => label(g, ln, w / 2, h / 2 + 4 + (i - (lines.length - 1) / 2) * 66, size, '#fff', w - 36));
  });
}
