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
let HIDE_PLAY = false;   // the four old shooters and fighters show their own drawn screens without the PRESS PLAY line (producer 12-30)
export function label(g, text, x, y, size, fill, max) {
  if (HIDE_PLAY && text === 'PRESS PLAY') return;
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
    g.fillStyle = '#0a3550'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#2f6b2a';
    for (let i = 0; i < 4; i++) { const y = (i * 70 + t * 22) % 280 - 50; g.beginPath(); g.ellipse(i % 2 ? 222 : 30, y, 52, 34, 0.4, 0, 7); g.fill(); }
    const words = ['1996-97', 'QA', 'ON', 'NHL', '98'], k = (t % 6) / 6;
    g.font = '900 17px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    words.forEach((w, n) => {
      const e = 1 - Math.pow(1 - Math.min(1, Math.max(0, k * 3.2 - n * 0.22)), 3), x = 128 + (n % 2 ? 1 : -1) * 190 * (1 - e), y = 38 + n * 23;
      g.fillStyle = '#1c1e0d'; g.fillRect(x - 68, y - 11, 136, 22);
      g.fillStyle = n ? '#5c6330' : '#8d2a1f'; g.fillRect(x - 56, y - 10, 112, 20);
      g.fillStyle = '#f6ecd0'; g.fillText(w, x, y + 1);
    });
    const px = 128 + Math.sin(t * 1.4) * 70;
    g.fillStyle = '#dfe8f0'; g.fillRect(px - 3, 152, 6, 30); g.fillRect(px - 22, 162, 44, 7); g.fillRect(px - 10, 178, 20, 5);
    g.fillStyle = '#9fe8ff'; for (let i = 0; i < 2; i++) g.fillRect(px - 1, 146 - ((t * 190 + i * 50) % 100), 3, 12);
    g.textBaseline = 'alphabetic';
    label(g, 'PRESS PLAY', 128, 16, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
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
  // ---- the school's machines (school.js): each picture is a tiny drawing of what the page shows ----
  // a game beside the graph of its own code: the nodes light one after another
  blueprint(g, t) {
    g.fillStyle = '#071423'; g.fillRect(0, 0, 256, 192);
    g.strokeStyle = '#17304d'; g.lineWidth = 1; for (let i = 0; i < 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 192); g.moveTo(0, i * 0.75); g.lineTo(256, i * 0.75); g.stroke(); }
    const n = [[26, 30], [100, 16], [100, 56], [100, 96], [176, 30], [176, 76], [176, 120], [26, 100]], ed = [[0, 1], [0, 2], [2, 3], [1, 4], [3, 5], [3, 6], [0, 7]];
    const on = Math.floor(t * 2.2) % n.length;
    g.lineWidth = 2; for (const [a, b] of ed) { g.strokeStyle = a === on || b === on ? '#59e6ff' : '#2a5a8a'; g.beginPath(); g.moveTo(n[a][0] + 26, n[a][1] + 7); g.bezierCurveTo(n[a][0] + 60, n[a][1] + 7, n[b][0] - 30, n[b][1] + 7, n[b][0], n[b][1] + 7); g.stroke(); }
    n.forEach(([x, y], i) => { g.fillStyle = i === on ? '#ffd166' : '#16385c'; g.fillRect(x, y, 52, 14); g.fillStyle = i === on ? '#1b1230' : '#59a7ff'; g.fillRect(x, y, 52, 4); });
    label(g, 'BLUEPRINT', 128, 164, 24, '#59a7ff'); label(g, 'PRESS PLAY', 128, 182, 12, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // the grid of attention heads of GPT-2 small, one brightening
  headhunt(g, t) {
    g.fillStyle = '#120a04'; g.fillRect(0, 0, 256, 192);
    const hot = Math.floor(t * 6) % 144;
    for (let i = 0; i < 144; i++) { const x = 22 + (i % 12) * 19, y = 18 + Math.floor(i / 12) * 11; const v = (i * 37 % 100) / 100; g.fillStyle = i === hot ? '#ffd166' : `rgba(245,158,11,${0.15 + v * 0.5})`; g.fillRect(x, y, 15, 8); }
    label(g, '144 HEADS', 128, 168, 20, '#f59e0b'); label(g, 'PRESS PLAY', 128, 184, 11, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // a small net drawn as layers of dots with a pulse running through
  gatefly(g, t) {
    g.fillStyle = '#04120d'; g.fillRect(0, 0, 256, 192);
    const L = [4, 6, 6, 3], P = L.map((c, li) => Array.from({length: c}, (_, k) => [34 + li * 62, 96 + (k - (c - 1) / 2) * 22]));
    g.lineWidth = 1; for (let li = 0; li < 3; li++) for (const a of P[li]) for (const b of P[li + 1]) { g.strokeStyle = '#1f7a5a'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    P.forEach((col, li) => col.forEach(([x, y], k) => { const lit = Math.floor(t * 3) % 4 === li; g.fillStyle = lit ? '#fff' : '#34d399'; g.beginPath(); g.arc(x, y, lit ? 6 : 4.5, 0, 7); g.fill(); }));
    label(g, 'GATE FLY', 128, 24, 24, '#34d399'); label(g, 'PRESS PLAY', 128, 178, 14, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // one vector and the direction it should have had: the error between them
  vecscope(g, t) {
    g.fillStyle = '#0d0a1c'; g.fillRect(0, 0, 256, 192);
    const o = [128, 124], a = -1.1 + Math.sin(t) * 0.1, b = -0.6 + Math.sin(t * 1.3) * 0.12, tip = (r, ang) => [o[0] + Math.cos(ang) * r, o[1] + Math.sin(ang) * r], A = tip(88, a), B = tip(80, b);
    g.lineWidth = 3; g.strokeStyle = '#a78bfa'; g.beginPath(); g.moveTo(...o); g.lineTo(...A); g.stroke();
    g.strokeStyle = '#34d399'; g.beginPath(); g.moveTo(...o); g.lineTo(...B); g.stroke();
    g.strokeStyle = '#fb7185'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); g.setLineDash([]);
    label(g, 'VECSCOPE', 128, 28, 26, '#a78bfa'); label(g, 'PRESS PLAY', 128, 176, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // text going in, a graph of its sources beside it
  priorgpt(g, t) {
    g.fillStyle = '#14060f'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#f472b6'; for (let i = 0; i < 6; i++) g.fillRect(16, 40 + i * 16, 60 + (i * 37 % 40), 6);
    const n = [[130, 50], [180, 80], [150, 120], [212, 120], [210, 40]], on = Math.floor(t * 2) % n.length;
    g.strokeStyle = '#7a2a5a'; g.lineWidth = 2; for (let i = 0; i < n.length; i++) { g.beginPath(); g.moveTo(...n[i]); g.lineTo(...n[(i + 1) % n.length]); g.stroke(); }
    n.forEach(([x, y], i) => { g.fillStyle = i === on ? '#ffd166' : '#f472b6'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); });
    label(g, 'PRIORGPT', 128, 20, 22, '#f472b6'); label(g, 'PRESS PLAY', 128, 176, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // a question, an answer and the facts it rests on
  engine(g, t) {
    g.fillStyle = '#041218'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#0b3340'; g.fillRect(24, 40, 208, 24); g.fillStyle = '#22d3ee'; g.fillRect(32, 48, 20 + (t * 40) % 120, 8);
    for (let i = 0; i < 3; i++) { g.fillStyle = '#0b3340'; g.fillRect(24 + i * 72, 84, 64, 40); g.fillStyle = '#22d3ee'; g.fillRect(30 + i * 72, 92, 52, 4); g.fillRect(30 + i * 72, 102, 36, 4); }
    label(g, 'ENGINE', 128, 22, 20, '#22d3ee'); label(g, 'NO NEURAL WEIGHTS', 128, 150, 14, '#7df3ff'); label(g, 'PRESS PLAY', 128, 176, 15, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // a small agent walking a grid
  arena(g, t) {
    g.fillStyle = '#18080e'; g.fillRect(0, 0, 256, 192);
    g.strokeStyle = '#4a1a28'; g.lineWidth = 1; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(48 + i * 20, 30); g.lineTo(48 + i * 20, 150); g.moveTo(48, 30 + i * 15); g.lineTo(208, 30 + i * 15); g.stroke(); }
    const k = Math.floor(t * 3) % 8; g.fillStyle = '#fb7185'; g.fillRect(50 + k * 20, 32 + (k % 4) * 30, 16, 12); g.fillStyle = '#ffd166'; g.fillRect(190, 122, 12, 12);
    label(g, 'AGENT ARENA', 128, 16, 18, '#fb7185'); label(g, 'PRESS PLAY', 128, 172, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // the requirement / use case / code / test graph, drawn as a few linked boxes
  fly(g, t) {
    g.fillStyle = '#141104'; g.fillRect(0, 0, 256, 192);
    const rows = [[128], [70, 186], [34, 102, 154, 222]], on = Math.floor(t * 2) % 7;
    let k = 0; const pos = rows.map((r, ri) => r.map((x) => [x, 44 + ri * 40, k++]));
    g.strokeStyle = '#8a7410'; g.lineWidth = 2; for (let ri = 0; ri < 2; ri++) pos[ri + 1].forEach(([x, y], i) => { const [px, py] = pos[ri][ri === 0 ? i % 1 : Math.floor(i / 2)]; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); });
    for (const r of pos) for (const [x, y, i] of r) { g.fillStyle = i === on ? '#fff' : '#facc15'; g.fillRect(x - 14, y - 8, 28, 16); }
    label(g, 'LOOP FLY', 128, 16, 18, '#facc15'); label(g, 'PRESS PLAY', 128, 172, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // a ladder of alternatives in cost order
  snipershot(g, t) {
    g.fillStyle = '#0b0e14'; g.fillRect(0, 0, 256, 192);
    const on = Math.floor(t * 2) % 6;
    for (let i = 0; i < 6; i++) { g.fillStyle = i === on ? '#ffd166' : '#334155'; g.fillRect(40, 30 + i * 20, 176 - i * 14, 14); g.fillStyle = '#94a3b8'; g.fillRect(40, 30 + i * 20, 5, 14); }
    label(g, 'SNIPERSHOT', 128, 16, 18, '#94a3b8'); label(g, 'PRESS PLAY', 128, 178, 15, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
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
    label(g, 'BROKE ASTRO MINER', 128, 32, 22, '#ffb347');
  },
  // the classics' attract pictures are our own drawings, not the games' art
  doom(g, t) {
    g.fillStyle = '#180404'; g.fillRect(0, 0, 256, 192);
    for (let i = 0; i < 64; i++) { const h = 24 + Math.abs(Math.sin(i * 0.9 + t * 6)) * 16 + Math.abs(Math.sin(i * 0.31 - t * 2)) * 22; g.fillStyle = i % 2 ? '#dc2626' : '#f97316'; g.fillRect(i * 4, 160 - h, 4, h); }
    label(g, 'DOOM', 128, 46, 62, '#ffb000');
    label(g, 'SHAREWARE · VIOLENT', 128, 86, 16, '#fff');
    label(g, 'PRESS PLAY', 128, 178, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // Freedoom and mods: our own drawing, a mod-picker list over a hazard stripe
  doommods(g, t) {
    g.fillStyle = '#140a04'; g.fillRect(0, 0, 256, 192);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f97316' : '#2a1408'; g.fillRect(i * 16 + (t * 20) % 16 - 16, 0, 8, 10); g.fillRect(i * 16 - (t * 20) % 16, 182, 8, 10); }
    label(g, 'DOOM MODS', 128, 44, 44, '#ffb000');
    for (let i = 0; i < 4; i++) { const on = Math.floor(t * 1.5) % 4 === i; g.fillStyle = on ? '#ffd166' : '#3a2a1a'; g.fillRect(48, 70 + i * 18, 160, 14); g.fillStyle = on ? '#1b1230' : '#b9a58a'; g.fillRect(54, 74 + i * 18, [96, 70, 110, 84][i], 6); }
    label(g, 'PICK A MOD · PRESS PLAY', 128, 176, 14, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // LibreQuake with our hook, or the player's own Quake and mods: the screen's picture is ui/cam-quakemods.webp (our hook in our hall); this stands in until it is loaded
  quakemods(g, t) {
    g.fillStyle = '#140d08'; g.fillRect(0, 0, 256, 192); g.fillStyle = '#4a3822'; g.fillRect(28, 26, 200, 60); g.fillStyle = '#231a10'; g.fillRect(34, 32, 188, 48);
    label(g, 'QUAKE MODS', 128, 58, 34, '#ffb347', 176);
    label(g, 'WITH A GRAPPLING HOOK', 128, 116, 20, '#fff', 200);
    label(g, 'VIOLENT', 128, 142, 15, '#d8b98a');
  },
  // OpenArena: the picture is ui/cam-openarena.webp (a still of the free game's own arena); this stands in until it is loaded
  openarena(g, t) {
    g.fillStyle = '#05080c'; g.fillRect(0, 0, 256, 192); g.fillStyle = '#33454f'; g.fillRect(28, 26, 200, 60); g.fillStyle = '#101a22'; g.fillRect(34, 32, 188, 48);
    label(g, 'OPENARENA', 128, 58, 34, '#7fe0ff', 176);
    label(g, 'BEAT THE BOTS', 128, 116, 20, '#fff', 200);
    label(g, 'VIOLENT', 128, 142, 15, '#ffc9a6');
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
  2048(g, t) { if (!OLD_CAIRN) return tidepalsPic(g, t);
    g.fillStyle = '#14161b'; g.fillRect(0, 0, 256, 192);
    const cols = ['#cfc8bd', '#b9b1a4', '#a39a8c', '#8d8579', '#77705f', '#edc22e'], step = Math.floor(t * 1.5);
    for (let i = 0; i < 12; i++) {
      const x = 16 + (i % 4) * 57, y = 10 + Math.floor(i / 4) * 50, k = (i * 5 + step) % 9;
      g.fillStyle = k < 6 ? cols[k] : '#2a2d35'; g.fillRect(x, y, 53, 46);
      if (k < 6) { g.fillStyle = k < 2 ? '#2a2d35' : '#fff'; g.font = '900 22px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(2 << k), x + 26, y + 24); }
    }
    label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // the three floor games that had no screen: our own little pictures (a goal and a ball, coconuts on the sea, the stone grid of Cairn)
  beachkeeper(g, t) {
    const sky = g.createLinearGradient(0, 0, 0, 192); sky.addColorStop(0, '#49b4f0'); sky.addColorStop(0.55, '#bfe9f6'); sky.addColorStop(0.56, '#f0d49a'); sky.addColorStop(1, '#e2bc78'); g.fillStyle = sky; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#1ebecd'; g.fillRect(0, 84, 256, 12); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(40, 58, 176, 78); g.lineWidth = 1.5; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(40 + i * 22, 58); g.lineTo(40 + i * 22, 136); g.stroke(); }
    const k = (t * 0.7) % 1, bx = 128 + Math.sin(t * 1.3) * 50 * (1 - k), by = 92 + (1 - k) * -20 + k * 40, br = 6 + 22 * k;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill(); g.strokeStyle = '#2a3340'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#ffd166aa'; for (const hx of [74, 182]) { g.fillRect(hx - 18, 150 + Math.sin(t * 3 + hx) * 3, 36, 30); }
    label(g, 'BEACH KEEPER', 128, 26, 24, '#fff', 230); label(g, 'PRESS PLAY', 128, 178, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  coconuts(g, t) {
    const sea = g.createLinearGradient(0, 0, 0, 192); sea.addColorStop(0, '#7fd8f0'); sea.addColorStop(1, '#14a0cc'); g.fillStyle = sea; g.fillRect(0, 0, 256, 192);
    for (let i = 0; i < 5; i++) { const x = 36 + i * 46, y = 120 - Math.abs(Math.sin(t * 1.6 + i * 0.9)) * 70; g.fillStyle = '#6b4423'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.fillStyle = '#4a2c14'; for (const [dx, dy] of [[-5, -4], [5, -4], [0, 5]]) { g.beginPath(); g.arc(x + dx, y + dy, 2.6, 0, 7); g.fill(); } }
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(20, 150 - (t * 40) % 60); g.quadraticCurveTo(128, 40, 236, 130); g.stroke();
    label(g, 'COCONUTS', 128, 26, 28, '#fff', 230); label(g, 'PRESS PLAY', 128, 178, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  guitar(g, t) {   // Chord Trainer (phase 4): a fretboard with the chord's dots lighting one finger at a time
    g.fillStyle = '#2a1608'; g.fillRect(0, 0, 256, 192); const wd = g.createLinearGradient(0, 40, 0, 150); wd.addColorStop(0, '#7a4a24'); wd.addColorStop(1, '#4a2a12'); g.fillStyle = wd; g.fillRect(14, 44, 228, 104);
    g.strokeStyle = '#d8d2c0'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(14 + i * 57, 44); g.lineTo(14 + i * 57, 148); g.stroke(); } g.strokeStyle = '#e8e2d0'; g.lineWidth = 1.6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(14, 54 + i * 18); g.lineTo(242, 54 + i * 18); g.stroke(); }
    const dots = [[1, 1], [2, 3], [3, 2]], on = Math.floor(t * 1.2) % 4; dots.forEach(([f, s], i) => { g.fillStyle = i < on ? '#ffc24a' : '#ffffff33'; g.beginPath(); g.arc(14 + f * 57 - 28, 54 + s * 18 + 9 * 0, 9, 0, 7); g.fill(); });
    label(g, 'CHORD TRAINER', 128, 22, 24, '#ffc24a', 236); label(g, 'PRESS PLAY', 128, 176, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  cairn(g, t) {
    g.fillStyle = '#2a2d35'; g.fillRect(0, 0, 256, 192);
    const cols = ['#cfc8bd', '#b9b1a4', '#a39a8c', '#8d8579', '#77705f', '#edc22e'], step = Math.floor(t * 1.5);
    for (let i = 0; i < 12; i++) { const x = 16 + (i % 4) * 57, y = 36 + Math.floor(i / 4) * 40, k = (i * 5 + step) % 9; g.fillStyle = k < 6 ? cols[k] : '#3a3e48'; g.fillRect(x, y, 53, 36); if (k < 6) { g.fillStyle = k < 2 ? '#2a2d35' : '#fff'; g.font = '900 20px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(2 << k), x + 26, y + 19); } }
    label(g, 'CAIRN', 128, 18, 24, '#edc22e', 200); label(g, 'PRESS PLAY', 128, 178, 18, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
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
  // the game's own screenshot (thumbs/ogtd.jpg)
  ogtd(g, t) { ogtdPic(g, t); },
  // the Puzzle room's games: their own screenshots (thumbs/popstack.jpg, gembrawl.jpg)
  popstack(g, t) { popstackPic(g, t); },
  gembrawl(g, t) { gembrawlPic(g, t); },
  wordwheel(g, t) { wordwheelPic(g, t); },
  // the game's own title screen (thumbs/whomp.jpg)
  whomp(g, t) { whompPic(g, t); },
  // the game's own screenshot (thumbs/airhockey.jpg)
  airhockey(g, t) { airhockeyPic(g, t); },
  // the game's own screenshot (thumbs/ringroll.jpg)
  ringroll(g, t) { ringrollPic(g, t); },
  grabnight(g, t) { grabnightPic(g, t); },
  rimriot(g, t) { rimriotPic(g, t); },
  // the Party Room's two new cabinets: their own screenshots (thumbs/party-games.jpg, wobbletower.jpg)
  partygames(g, t) { partygamesPic(g, t); },
  wobbletower(g, t) { wobbletowerPic(g, t); },
  hockey(g, t) { hockeyPic(g, t); },
  hurdle(g, t) { hurdlePic(g, t); },
  sumo(g, t) { sumoPic(g, t); },
  coinrain(g, t) { coinrainPic(g, t); },
  // the game's own title screen (thumbs/severance.jpg)
  severance(g, t) { severancePic(g, t); },
  // Petr Klika's game: one picture of it, its name and the maker's
  // a hero on a ridge against a red sky (our own drawing; the game's page is not ours to show here)
  hellfall(g, t) {
    const s = g.createLinearGradient(0, 0, 0, 192); s.addColorStop(0, '#3a0a14'); s.addColorStop(0.6, '#c2321c'); s.addColorStop(1, '#ff9a3c'); g.fillStyle = s; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#ffd9a0'; g.beginPath(); g.arc(190, 96, 22, 0, 7); g.fill();
    g.fillStyle = '#1a0608'; g.beginPath(); g.moveTo(0, 192); g.lineTo(0, 140); for (let x = 0; x <= 256; x += 16) g.lineTo(x, 140 - Math.abs(Math.sin(x * 0.07)) * 22 + (x > 90 && x < 140 ? -14 : 0)); g.lineTo(256, 192); g.fill();
    const sway = Math.sin(t * 1.2) * 1.5; g.fillStyle = '#0c0204'; g.fillRect(112, 100 + sway * 0.2, 12, 34); g.beginPath(); g.arc(118, 94, 8, 0, 7); g.fill(); g.fillRect(124, 70 + sway, 3, 46); g.beginPath(); g.moveTo(112, 104); g.lineTo(96 - sway, 128); g.lineTo(110, 120); g.fill();
    label(g, 'HELLFALL', 128, 34, 44, '#ffe6b0', 240);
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
  // our own drawing: a gloved fighter and a beaked one trading punches under a washing line
  brawler(g, t) {
    g.fillStyle = '#3b2a6b'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#ff9e6d'; g.fillRect(0, 92, 256, 56);
    g.fillStyle = '#b7a99a'; g.fillRect(0, 148, 256, 44);
    g.fillStyle = '#14101c'; g.fillRect(0, 42, 256, 3);
    ['#ff6b6b', '#ffd23f', '#4ecdc4', '#f7f7f7', '#b388ff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(16 + i * 48 + Math.sin(t * 2 + i) * 4, 45, 28, 26); });
    const hit = Math.max(0, Math.sin(t * 4)), back = Math.max(0, -Math.sin(t * 4));
    const man = (x, way, top, head, glove, reach, beak) => {
      g.fillStyle = top; g.fillRect(x - 18, 104, 36, 46);
      g.fillStyle = head; g.beginPath(); g.arc(x, 86, 28, 0, 7); g.fill();
      g.fillStyle = '#14101c'; g.fillRect(x + way * 10 - 3, 76, 6, 12);
      if (beak) { g.fillStyle = '#ff7b29'; g.beginPath(); g.moveTo(x + way * 22, 88); g.lineTo(x + way * 48, 98); g.lineTo(x + way * 20, 104); g.fill(); }
      else { g.fillStyle = '#e63946'; g.fillRect(x - 28, 62, 56, 10); }
      g.fillStyle = glove; g.beginPath(); g.arc(x + way * (30 + reach * 34), 120, 17, 0, 7); g.fill();
    };
    man(70 - back * 14, 1, '#1fb5ab', '#f2b08a', '#ffd23f', hit, false);
    man(186 + hit * 14, -1, '#7d8597', '#c9ccd6', '#eef', back, true);
    if (hit > 0.9 || back > 0.9) { g.fillStyle = '#fff2a8'; const x = hit > back ? 148 : 110; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 12 : 30; g.lineTo(x + Math.cos(a) * r, 114 + Math.sin(a) * r); } g.fill(); }
    label(g, 'SUDS & THUNDER', 128, 22, 27, '#ffc43d', 244);
    label(g, 'PRESS PLAY', 128, 180, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  dday(g, t) {
    // a gunner's view at dawn: sky bands, cloud tops below, a fighter crossing the ring sight, tracers and flak puffs
    [['#1c2440', 0], ['#3a3a5e', 40], ['#8a5a62', 80], ['#e0956a', 112], ['#f4c27f', 132]].forEach(([c, y]) => { g.fillStyle = c; g.fillRect(0, y, 256, 192 - y); });
    g.fillStyle = '#d9cbb8'; for (let i = 0; i < 9; i++) { const x = ((i * 47 - t * 22) % 300 + 300) % 300 - 30; g.beginPath(); g.ellipse(x, 160 + (i % 3) * 8, 34, 10, 0, 0, 7); g.fill(); }
    const fx = 256 - ((t * 70) % 340), fy = 70 + Math.sin(t * 1.3) * 18;
    g.fillStyle = '#1a1712'; g.fillRect(fx - 16, fy - 2, 32, 5); g.fillRect(fx - 4, fy - 12, 7, 25); g.fillRect(fx + 12, fy - 6, 4, 13);
    for (let i = 0; i < 3; i++) { const k = (t * 1.7 + i * 0.33) % 1; g.fillStyle = 'rgba(40,32,28,' + (0.75 * (1 - k)).toFixed(2) + ')'; g.beginPath(); g.arc(40 + i * 80 + Math.sin(i * 7) * 20, 40 + i * 22, 6 + k * 16, 0, 7); g.fill(); }
    if (Math.floor(t * 6) % 2) { g.strokeStyle = '#ffd27a'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(128 + i * 6, 192); g.lineTo(fx + 30 - i * 10, fy + 10); g.stroke(); } }
    g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.beginPath(); g.arc(128, 96, 34, 0, 7); g.stroke(); g.beginPath(); g.arc(128, 96, 3, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(80, 96); g.lineTo(110, 96); g.moveTo(146, 96); g.lineTo(176, 96); g.moveTo(128, 48); g.lineTo(128, 78); g.moveTo(128, 114); g.lineTo(128, 144); g.stroke();
    label(g, 'D-DAY', 128, 22, 30, '#ffcf6b', 240);
    label(g, 'PC ONLY', 128, 182, 15, Math.floor(t * 2) % 2 ? '#ffcf6b' : '#fff');
  },
  volley(g, t) {
    g.fillStyle = '#4fc3e8'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(206, 52, 22, 0, 7); g.fill();
    g.fillStyle = '#1b9fc0'; g.fillRect(0, 84, 256, 34);
    g.fillStyle = '#f0cf88'; g.fillRect(0, 118, 256, 74);
    g.fillStyle = '#26160e'; g.fillRect(126, 78, 5, 88);
    g.fillStyle = '#fffae8'; g.fillRect(122, 76, 13, 7);
    const k = (t * 0.55) % 2, u = k % 1, way = k < 1 ? u : 1 - u;
    const bx = 62 + way * 132, by = 112 - Math.sin(u * Math.PI) * 68;
    const guy = (x, shirt, hair, jump) => {
      const y = 162 - jump, cube = (c, px, py, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x + px), Math.round(y + py), w, h); };
      g.fillStyle = 'rgba(70,40,10,.3)'; g.beginPath(); g.ellipse(x, 165, 24, 5, 0, 0, 7); g.fill();
      cube('#26160e', -15, -34, 30, 36);
      cube(shirt, -12, -31, 24, 19); cube('#fff6e0', -12, -12, 24, 9); cube('#f6c9a0', -19, -30, 7, 16); cube('#f6c9a0', 12, -30, 7, 16);
      cube('#26160e', -28, -85, 56, 54);
      cube('#f6c9a0', -25, -82, 50, 48); cube(hair, -25, -82, 50, 15); cube(hair, -25, -67, 8, 14); cube(hair, 17, -67, 8, 14);
      cube('#26160e', -13, -57, 6, 11); cube('#26160e', 7, -57, 6, 11); cube('#f08a86', -19, -43, 8, 5); cube('#f08a86', 11, -43, 8, 5);
    };
    const hop = (near) => Math.max(0, 1 - near * 4) * 26;
    guy(48, '#ff6b35', '#2b1a12', hop(Math.abs(way))); guy(208, '#1f2a44', '#ffb000', hop(Math.abs(1 - way)));
    g.fillStyle = '#26160e'; g.beginPath(); g.arc(bx, by, 14, 0, 7); g.fill();
    ['#e63946', '#fffae8', '#1e88be', '#fffae8', '#ffcc33', '#fffae8'].forEach((c, i) => {
      g.fillStyle = c; g.beginPath(); g.moveTo(bx, by); g.arc(bx, by, 11.5, t * 3 + i * 1.047, t * 3 + (i + 1) * 1.047); g.fill();
    });
    g.fillStyle = '#f03e3c'; g.strokeStyle = '#26160e'; g.lineWidth = 4; g.lineJoin = 'round'; g.font = '900 25px sans-serif'; g.textAlign = 'center';
    g.strokeText('SALTWATER SLAM', 128, 26); g.fillText('SALTWATER SLAM', 128, 26);
    label(g, 'PRESS PLAY', 128, 185, 15, Math.floor(t * 2) % 2 ? '#e63946' : '#26160e');
  },
  undertow(g, t) {
    g.fillStyle = '#02030a'; g.fillRect(0, 0, 256, 192);
    g.strokeStyle = '#2b3fd866'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= 16; i++) { const b = Math.sin(t * 2 + i) * 5; g.moveTo(i * 16, 0); g.quadraticCurveTo(i * 16 + b, 96, i * 16, 192); if (i < 13) { g.moveTo(0, i * 16); g.quadraticCurveTo(128, i * 16 + b, 256, i * 16); } }
    g.stroke();
    const p = (x, y, r, n, a, c) => { g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(x + Math.cos(a + i * 6.283 / n) * r, y + Math.sin(a + i * 6.283 / n) * r); g.stroke(); };
    p(128, 108, 13, 3, t * 1.5, '#fff');
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 0.4, r = 88 - ((t * 20 + i * 13) % 50); p(128 + Math.cos(a) * r, 108 + Math.sin(a) * r * 0.75, 10, 3 + i % 3, -t * 2, ['#4df3ff', '#ff3b6b', '#7dff4d'][i % 3]); }
    g.fillStyle = '#4df3ff'; g.font = '900 22px sans-serif'; g.textAlign = 'center'; g.fillText('NEON UNDERTOW', 128, 26);
    label(g, 'PRESS PLAY', 128, 182, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
  },
  // the game's own cover (thumbs/swarmbreak.jpg): the neon plate buttons
  swarmbreak(g, t) { swarmbreakPic(g, t); },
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

// a cabinet whose screen is the game's own picture (a screenshot of it, thumbs/), cover-fitted, with the usual prompt under it
const PICS = {};
const pic = (src) => (g, t) => {
  const im = PICS[src] || (PICS[src] = Object.assign(new Image(), {src}));
  g.fillStyle = '#0d0920'; g.fillRect(0, 0, 256, 192);
  if (im.complete && im.naturalWidth) { const sw = Math.min(im.naturalWidth, im.naturalHeight * 4 / 3), sh = sw * 3 / 4; g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, 0, 0, 256, 192); }
  g.fillStyle = 'rgba(13,9,32,0.7)'; g.fillRect(0, 158, 256, 34);
  label(g, 'PRESS PLAY', 128, 182, 16, Math.floor(t * 2) % 2 ? '#ffd166' : '#fff');
};
const ogtdPic = pic('../thumbs/ogtd.jpg');
const swarmbreakPic = pic('../thumbs/swarmbreak.jpg');
const airhockeyPic = pic('../thumbs/airhockey.jpg');
const ringrollPic = pic('../thumbs/ringroll.jpg');
const grabnightPic = pic('../thumbs/grabnight.jpg');
const rimriotPic = pic('../thumbs/rimriot.jpg');
const partygamesPic = pic('../thumbs/party-games.jpg');
const hockeyPic = pic('../thumbs/hockey.jpg');
const wobbletowerPic = pic('../thumbs/wobbletower.jpg');
const hurdlePic = pic('../thumbs/party-hurdle.jpg');
const sumoPic = pic('../thumbs/sumo.jpg');
const coinrainPic = pic('../thumbs/party-coinrain.jpg');
const severancePic = pic('../thumbs/severance.jpg');
const whompPic = pic('../thumbs/whomp.jpg');
const hellfallPic = pic('../thumbs/hellfall.jpg');
// Pop Stack plays on its screen: 24 frames of a real round (ui/popstack-clip.webp, 6 x 4 of 256 x 192), its picture until they are in
const popstackStill = pic('../thumbs/popstack.jpg'), popstackClip = (g, t) => {
  const im = PICS.clip || (PICS.clip = Object.assign(new Image(), {src: new URL('./ui/popstack-clip.webp', import.meta.url).href}));
  if (!im.complete || !im.naturalWidth) return popstackStill(g, t);
  const n = Math.floor(t * 6) % 24; g.drawImage(im, n % 6 * 256, Math.floor(n / 6) * 192, 256, 192, 0, 0, 256, 192);
};
const popstackPic = popstackClip;
const gembrawlPic = pic('../thumbs/gembrawl.jpg');
const wordwheelPic = pic('../thumbs/wordwheel.jpg');
const tidepalsPic = pic('../thumbs/tidepals.jpg'), OLD_CAIRN = typeof location !== 'undefined' && /[?&]old=1(&|$)/.test(location.search);

// what a cabinet's screen shows (256x192): its attract picture, and on an early build the words saying so
export function screenDraw(c) {
  if (['quake', 'tyrian', 'jazz', 'omf'].includes(c.id)) { const f = screenDraw1(c); return (g, t) => { HIDE_PLAY = true; try { f(g, t); } finally { HIDE_PLAY = false; } }; }
  return screenDraw1(c);
}
function screenDraw1(c) {
  return c.preAlpha ? (g, t) => { SCREENS[c.id](g, t); g.fillStyle = '#ffd166'; g.fillRect(0, 0, 256, 30); g.fillStyle = '#1b1230'; g.font = '900 19px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PRE-ALPHA PROTOTYPE', 128, 16, 246); } : SCREENS[c.id];
}
// a cabinet's name board. A long name takes two lines, so the letters stay big (the arcade hall is read from across the room)
export function marqueeTex(THREE, c) {
  return canvasTex(THREE, 512, 160, (g, w, h) => {
    g.fillStyle = hex(c.color); g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d0920'; g.fillRect(9, 9, w - 18, h - 18);
    const name = c.sign || c.title, words = name.split(' ');   // sign: a shorter name for the marquee, where the title is a sentence
    let lines = [name];
    if (name.length > 10 && words.length > 1) { const k = Math.ceil(words.length / 2); lines = [words.slice(0, k).join(' '), words.slice(k).join(' ')]; }
    const size = lines.length > 1 ? 68 : 92, up = c.by ? 22 : 0;   // by: a guest game's maker, under the name
    if (c.by) label(g, 'by ' + c.by, w / 2, h - 34, 40, '#ffd166', w - 36);
    lines.forEach((ln, i) => label(g, ln, w / 2, h / 2 + 4 - up + (i - (lines.length - 1) / 2) * 66, size, '#fff', w - 36));
  });
}
