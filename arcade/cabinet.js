// The cabinets themselves: what stands in the arcade room (main.js) and, since RJ 12-14 "put the arcade machines outside the arcade, just
// in the lobby", in the town street (void-titan/hubarcade.js). Both draw from this file. THREE is passed in, so node can load it too.
import {CAB_SIZE} from './room.js';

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

// One maker per scene: cabinets of the same colour share a material, so a street of them can be merged into a few draw calls.
// make(c) -> {group (at the origin, front to +z), screen: {tex, draw(g, t)}, live: the meshes whose picture is their own}
export function cabinetMaker(THREE) {
  const mats = new Map();
  const shared = (key, build) => { let m = mats.get(key); if (!m) mats.set(key, m = build()); return m; };
  const lambert = (color) => shared('l' + color, () => new THREE.MeshLambertMaterial({color}));
  const basic = (opts) => opts.map ? new THREE.MeshBasicMaterial(opts) : shared('b' + opts.color, () => new THREE.MeshBasicMaterial(opts));
  function mesh(geo, mat, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const box = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  function make(c) {
    const group = new THREE.Group();
    group.userData.cab = c;
    const W = CAB_SIZE.w, D = CAB_SIZE.d, half = D / 2;
    const body = lambert(c.body);
    const trim = lambert(c.color), dark = lambert(0x0d0a18), steel = lambert(0xc9c6da);
    // side panels: our own profile, drawn in (depth, height) and extruded across the width
    const prof = new THREE.Shape();
    [[-half, 0], [half - 0.12, 0], [half - 0.12, 0.95], [half + 0.12, 1.1], [half - 0.3, 1.35], [0.02, 2.4], [half - 0.15, 2.55], [half - 0.15, 3.0], [-half, 3.0]]
      .forEach(([d, y], i) => i ? prof.lineTo(d, y) : prof.moveTo(d, y));
    const side = new THREE.ExtrudeGeometry(prof, {depth: 0.12, bevelEnabled: false});
    side.rotateY(-Math.PI / 2);   // shape x -> +z, extrusion -> -x
    for (const x of [-W / 2 + 0.12, W / 2]) mesh(side, trim, x, 0, 0, group);
    const iw = W - 0.24;
    box(iw, 0.98, D - 0.2, body, 0, 0.49, -0.1, group);      // base
    box(iw, 2.0, 0.3, body, 0, 1.95, -half + 0.15, group);   // back
    box(iw, 0.5, D - 0.15, dark, 0, 2.75, -0.08, group);     // head
    box(0.5, 0.45, 0.04, dark, 0, 0.45, half - 0.18, group); // coin door
    for (const x of [-0.1, 0.1]) box(0.05, 0.14, 0.02, basic({color: 0xffd166}), x, 0.52, half - 0.155, group);
    const deck = new THREE.Group();
    deck.position.set(0, 1.1, half - 0.14);
    deck.rotation.x = 0.28;
    group.add(deck);
    box(iw, 0.1, 0.5, steel, 0, 0, 0, deck);
    const knob = (x, col, h) => {
      mesh(new THREE.CylinderGeometry(0.025, 0.025, h, 8), dark, x, 0.05 + h / 2, 0, deck);
      mesh(new THREE.SphereGeometry(0.075, 12, 8), lambert(col), x, 0.06 + h, 0, deck);
    };
    const button = (x, z, col) => mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 14), basic({color: col}), x, 0.08, z, deck);
    if (c.id === 'bossripper') {
      knob(-0.4, 0xef4444, 0.22);
      button(0.1, 0.02, 0xffd166); button(0.32, -0.03, 0xef4444); button(0.54, 0.02, 0x59e6ff);
      // two horns and a row of bulbs on the roof
      for (const s of [-1, 1]) { const horn = mesh(new THREE.ConeGeometry(0.17, 0.75, 10), trim, s * 0.62, 3.32, half - 0.34, group); horn.rotation.z = -s * 0.45; }
      for (let i = -2; i <= 2; i++) mesh(new THREE.SphereGeometry(0.08, 10, 8), basic({color: 0xfff2c4}), i * 0.2, 3.1, half - 0.2, group);
    } else if (c.id === 'tidewall') {
      knob(-0.4, 0xff6f91, 0.2);
      button(0.12, 0.05, 0xffd166); button(0.33, -0.03, 0x2fd3c6); button(0.54, 0.05, 0xff6f91);
      // battlements on the roof
      for (let i = 0; i < 5; i++) box(0.22, 0.24, 0.3, trim, -0.68 + i * 0.34, 3.12, half - 0.32, group);
    } else if (c.id === 'breakout') {
      knob(-0.4, 0x59e6ff, 0.2);
      button(0.2, 0.02, 0xff6f91); button(0.45, 0.02, 0x39e75f);
      // a row of bricks on the roof
      for (let i = 0; i < 4; i++) box(0.36, 0.17, 0.3, i % 2 ? trim : lambert(0xffd166), -0.6 + i * 0.4, 3.09, half - 0.32, group);
    } else if (c.id !== 'dragrace') {
      knob(-0.4, c.color, 0.2);
      button(0.15, 0.02, 0xffd166); button(0.36, -0.03, 0xff6f91); button(0.57, 0.02, 0x39e75f);
      // a lit crest with three bulbs on the roof
      box(W - 0.3, 0.16, 0.26, trim, 0, 3.08, half - 0.34, group);
      for (const x of [-0.45, 0, 0.45]) mesh(new THREE.SphereGeometry(0.08, 10, 8), basic({color: 0xfff2c4}), x, 3.22, half - 0.34, group);
    } else {
      knob(0.45, 0xffd166, 0.28);
      const wheel = mesh(new THREE.TorusGeometry(0.2, 0.038, 8, 24), dark, -0.2, 0.24, 0.02, deck);
      wheel.rotation.x = -0.6;
      box(0.36, 0.035, 0.035, steel, -0.2, 0.24, 0.02, deck);
      button(0.68, 0.06, 0x39e75f);
      // a rear wing on the roof
      for (const x of [-0.55, 0.55]) box(0.08, 0.3, 0.16, dark, x, 3.14, 0.1, group);
      const wing = box(W + 0.25, 0.07, 0.4, trim, 0, 3.3, 0.08, group);
      wing.rotation.x = -0.12;
    }
    const tex = canvasTex(THREE, 256, 192, (g) => SCREENS[c.id](g, 0));
    const scr = mesh(new THREE.PlaneGeometry(iw - 0.08, 1.1), basic({map: tex, fog: false}), 0, 1.86, 0.02, group);
    scr.rotation.x = -0.29;
    // an early build says so on its own screen, over the attract picture
    const draw = c.preAlpha ? (g, t) => { SCREENS[c.id](g, t); g.fillStyle = '#ffd166'; g.fillRect(0, 0, 256, 30); g.fillStyle = '#1b1230'; g.font = '900 19px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PRE-ALPHA PROTOTYPE', 128, 16, 246); } : SCREENS[c.id];
    draw(tex.userData.g, 0);
    const mq = canvasTex(THREE, 512, 128, (g, w, h) => {
      g.fillStyle = hex(c.color); g.fillRect(0, 0, w, h);
      g.fillStyle = '#120d2a'; g.fillRect(8, 8, w - 16, h - 16);
      g.fillStyle = hex(c.color);
      for (let x = 30; x < w; x += 45) { g.beginPath(); g.arc(x, 18, 4, 0, 7); g.arc(x, h - 18, 4, 0, 7); g.fill(); }
      label(g, c.title, w / 2, h / 2 + 2, 70, '#fff', w - 50);
    });
    const mqm = mesh(new THREE.PlaneGeometry(iw, 0.42), basic({map: mq, fog: false}), 0, 2.76, half - 0.14, group);
    return {group, screen: {tex, draw}, live: [scr, mqm]};
  }
  return {make};
}
