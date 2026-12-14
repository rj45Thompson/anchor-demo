// arcade room: the 3D lobby. Rules are in room.js; everything drawn here is built in code, except the player model.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createBackGuard} from '../void-titan/backkey.js';
import {CABINETS, CAB_SIZE, BOUNDS, START, SPEED, clampToRoom, frontSpot, cabinetInReach, inputDir, step} from './room.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0716);
scene.fog = new THREE.Fog(0x0a0716, 14, 28);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
scene.add(new THREE.HemisphereLight(0xcfd6ff, 0x3a2350, 2.0));
const sun = new THREE.DirectionalLight(0xfff0dd, 1.6);
sun.position.set(2, 6, 5);
scene.add(sun);

// ---------- helpers ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.g = g;
  return t;
}
const lambert = (color) => new THREE.MeshLambertMaterial({color});
const basic = (opts) => new THREE.MeshBasicMaterial(opts);
function mesh(geo, mat, x, y, z, parent = scene) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const box = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
function label(g, text, x, y, size, fill, max) {
  g.font = `900 ${size}px system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = size / 7; g.strokeStyle = '#000a'; g.strokeText(text, x, y, max);
  g.fillStyle = fill; g.fillText(text, x, y, max);
}

// ---------- the room ----------
const carpet = canvasTex(256, 256, (g) => {
  g.fillStyle = '#1b1238'; g.fillRect(0, 0, 256, 256);
  const cols = ['#2fd3c6', '#ff6f91', '#ffd166', '#7c6cf0'];
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.lineWidth = 5; g.lineCap = 'round'; g.globalAlpha = 0.45;
  for (let i = 0; i < 44; i++) {
    const x = 20 + rnd() * 216, y = 20 + rnd() * 216, k = i % 3;
    g.strokeStyle = cols[i % 4]; g.beginPath();
    if (k === 0) g.arc(x, y, 8, 0, Math.PI * 1.2);
    else if (k === 1) { g.moveTo(x - 9, y); g.lineTo(x, y - 9); g.lineTo(x + 9, y); }
    else { g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 7); }
    g.stroke();
  }
});
carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping;
carpet.repeat.set(7, 3);
const ROOM_W = BOUNDS.maxX * 2 + 4;   // the walls stand off the walk area
const floor = mesh(new THREE.PlaneGeometry(ROOM_W, 9), lambert(0xffffff), 0, 0, 0.4);
floor.material.map = carpet;
floor.rotation.x = -Math.PI / 2;
const WALL_Z = -3.75;
box(ROOM_W, 6, 0.2, lambert(0x2a1d55), 0, 3, WALL_Z - 0.1);
for (const s of [-1, 1]) {
  box(0.2, 1.1, 9, lambert(0x32235f), s * ROOM_W / 2, 0.55, 0.4);
  box(0.08, 0.06, 9, basic({color: s < 0 ? 0x2fd3c6 : 0xff6f91}), s * (ROOM_W / 2 - 0.14), 1.13, 0.4);
}
box(ROOM_W, 0.07, 0.05, basic({color: 0x7c6cf0}), 0, 0.2, WALL_Z + 0.03);
box(ROOM_W, 0.07, 0.05, basic({color: 0x7c6cf0}), 0, 4.55, WALL_Z + 0.03);
const sign = canvasTex(512, 128, (g, w, h) => {
  g.shadowColor = '#ff6f91'; g.shadowBlur = 22;
  label(g, 'ARCADE', w / 2, h / 2, 88, '#ffd9e2');
});
mesh(new THREE.PlaneGeometry(3.2, 0.8), basic({map: sign, transparent: true}), 0, 3.95, WALL_Z + 0.04);
// wall posters and stools: plain shapes
for (const [x, col] of [[-(ROOM_W / 2 - 1), '#2fd3c6'], [ROOM_W / 2 - 1, '#ffd166']]) {
  const t = canvasTex(128, 192, (g) => {
    g.fillStyle = '#120d2a'; g.fillRect(0, 0, 128, 192);
    g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(6, 6, 116, 180);
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(64, 80, 12 + i * 11, 0, Math.PI * 2); g.stroke(); }
    label(g, 'HIGH SCORE', 64, 164, 17, col);
  });
  mesh(new THREE.PlaneGeometry(1.2, 1.8), basic({map: t}), x, 2.3, WALL_Z + 0.04);
  mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 16), lambert(0xd9486e), x, 0.75, -2.7);
  mesh(new THREE.CylinderGeometry(0.06, 0.2, 0.7, 10), lambert(0x8d87ab), x, 0.35, -2.7);
}

// ---------- cabinets ----------
const glowTex = canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, '#ffffffcc'); gr.addColorStop(1, '#ffffff00');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

// the attract pictures, 256x192, t in seconds
const SCREENS = {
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
  duetnight(g, t) {
    g.fillStyle = '#04180f'; g.fillRect(0, 0, 256, 192);
    for (let i = 0; i < 24; i++) { const h = 12 + Math.abs(Math.sin(t * 4 + i * 0.7)) * (30 + (i % 5) * 12); g.fillStyle = i % 2 ? '#22c55e' : '#59e6ff'; g.fillRect(8 + i * 10, 130 - h / 2, 6, h); }
    for (const [x, c] of [[80, '#ff6f91'], [176, '#ffd166']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 44 + Math.sin(t * 3 + x) * 4, 16, 0, 7); g.fill(); g.fillRect(x - 4, 58, 8, 24); }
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

const screens = [], cabMeshes = [];
function buildCabinet(c) {
  const group = new THREE.Group();
  group.position.set(c.x, 0, c.z);
  group.userData.cab = c;
  scene.add(group);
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
  if (c.id === 'tidewall') {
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
  const tex = canvasTex(256, 192, (g) => SCREENS[c.id](g, 0));
  const scr = mesh(new THREE.PlaneGeometry(iw - 0.08, 1.1), basic({map: tex, fog: false}), 0, 1.86, 0.02, group);
  scr.rotation.x = -0.29;
  // an early build says so on its own screen, over the attract picture
  const draw = c.preAlpha ? (g, t) => { SCREENS[c.id](g, t); g.fillStyle = '#ffd166'; g.fillRect(0, 0, 256, 30); g.fillStyle = '#1b1230'; g.font = '900 19px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PRE-ALPHA PROTOTYPE', 128, 16, 246); } : SCREENS[c.id];
  draw(tex.userData.g, 0);
  screens.push({tex, draw});
  const mq = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = hex(c.color); g.fillRect(0, 0, w, h);
    g.fillStyle = '#120d2a'; g.fillRect(8, 8, w - 16, h - 16);
    g.fillStyle = hex(c.color);
    for (let x = 30; x < w; x += 45) { g.beginPath(); g.arc(x, 18, 4, 0, 7); g.arc(x, h - 18, 4, 0, 7); g.fill(); }
    label(g, c.title, w / 2, h / 2 + 2, 70, '#fff', w - 50);
  });
  mesh(new THREE.PlaneGeometry(iw, 0.42), basic({map: mq, fog: false}), 0, 2.76, half - 0.14, group);
  const pool = mesh(new THREE.PlaneGeometry(3, 2), basic({map: glowTex, color: c.color, transparent: true, opacity: 0.45, depthWrite: false}), c.x, 0.01, c.z + 1.1);
  pool.rotation.x = -Math.PI / 2;
  cabMeshes.push(group);
}
CABINETS.forEach(buildCabinet);

// ---------- the player ----------
const player = new THREE.Group();
player.position.set(START.x, 0, START.z);
scene.add(player);
const ring = mesh(new THREE.RingGeometry(0.36, 0.45, 28), basic({color: 0xffd166}), 0, 0.02, 0, player);
ring.rotation.x = -Math.PI / 2;
const marker = mesh(new THREE.RingGeometry(0.14, 0.22, 20), basic({color: 0xffffff}), 0, 0.025, 0);
marker.rotation.x = -Math.PI / 2;
marker.visible = false;
let mixer = null, actions = null, current = null;
const PLAYER_H = 1.75;
// the hero you were wearing in town (?hero=Name, void-titan main.js); Storm when there is none or its file is missing
const wanted = (new URLSearchParams(location.search).get('hero') || '').toLowerCase(), HERO = /^[a-z]{2,16}$/.test(wanted) ? wanted : 'storm';
function loadHero(name) { new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('../void-titan/low/heroes/' + name + '.meshy.glb', (g) => {
  // some heroes carry no walk of their own (the game lends them clips): those stand in as Storm here
  const has = (n) => g.animations.some((c) => c.name === n), still = has('Combat_Stance') ? 'Combat_Stance' : 'Idle';
  if (name !== 'storm' && !(has(still) && has('Walking') && has('Running'))) { loadHero('storm'); return; }
  // hold the hips over the model's own spot, so the clips walk in place and room.js alone moves the player
  const hipsName = THREE.PropertyBinding.sanitizeNodeName('mixamorig:Hips'), hips = g.scene.getObjectByName(hipsName);
  if (!hips) throw new Error('player model has no hips node');
  for (const clip of g.animations) for (const tr of clip.tracks) if (tr.name === hipsName + '.position')
    for (let i = 0; i < tr.values.length; i += 3) { tr.values[i] = hips.position.x; tr.values[i + 2] = hips.position.z; }
  const b = new THREE.Box3().setFromObject(g.scene), k = PLAYER_H / (b.max.y - b.min.y);
  g.scene.scale.multiplyScalar(k);
  g.scene.position.y -= b.min.y * k;
  g.scene.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  player.add(g.scene);
  mixer = new THREE.AnimationMixer(g.scene);
  actions = {};
  for (const [as, from] of [['Combat_Stance', still], ['Walking', 'Walking'], ['Running', 'Running']]) {
    const clip = g.animations.find((c) => c.name === from);
    if (!clip) throw new Error('player model has no clip ' + from);
    actions[as] = mixer.clipAction(clip);
  }
  play('Combat_Stance');
  $('status').hidden = true;
}, undefined, name === 'storm' ? (e) => { console.error(e); $('status').textContent = 'The player model failed to load'; } : () => loadHero('storm')); }
loadHero(HERO);
function play(name) {
  if (!actions || current === name) return;
  actions[name].reset().fadeIn(0.18).play();
  if (current) actions[current].fadeOut(0.18);
  current = name;
}

// ---------- input ----------
const held = new Set();
const stick = {x: 0, y: 0};
let target = null, near = null, openCab = null;
function walkTo(p) { target = clampToRoom(p.x, p.z); }

addEventListener('keydown', (e) => {
  if (openCab) { if (e.code === 'Escape' && !openCab.keepEsc) closeGame(); return; }   // Tidewall pauses with Escape: only CLOSE leaves it
  if (/^(Key[WASD]|Arrow)/.test(e.code)) { held.add(e.code); e.preventDefault(); }
  if (e.code === 'KeyE' && !e.repeat && near) openGame(near);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => { held.clear(); endStick(); });

const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
let dragging = null;
function pointWalk(e) {
  ray.setFromCamera({x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2}, camera);
  const cab = ray.intersectObjects(cabMeshes, true)[0];
  if (cab) {
    let o = cab.object;
    while (!o.userData.cab) o = o.parent;
    walkTo(frontSpot(o.userData.cab));
  } else if (ray.ray.intersectPlane(ground, hit)) walkTo(hit);
}
canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) { dragging = e.pointerId; canvas.setPointerCapture(e.pointerId); pointWalk(e); } });
canvas.addEventListener('pointermove', (e) => { if (dragging === e.pointerId) pointWalk(e); });
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { dragging = null; });

let stickId = null;
function moveStick(e) {
  const r = $('stick').getBoundingClientRect();
  let x = (e.clientX - r.left - r.width / 2) / (r.width / 2 - 14), y = (e.clientY - r.top - r.height / 2) / (r.height / 2 - 14);
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  stick.x = x; stick.y = y;
  $('knob').style.transform = `translate(${x * 36}px,${y * 36}px)`;
}
function endStick() { stickId = null; stick.x = stick.y = 0; $('knob').style.transform = ''; }
$('stick').addEventListener('pointerdown', (e) => { stickId = e.pointerId; $('stick').setPointerCapture(e.pointerId); moveStick(e); });
$('stick').addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
for (const ev of ['pointerup', 'pointercancel']) $('stick').addEventListener(ev, endStick);
function touchMode() {
  $('stick').hidden = false;
  $('help').textContent = 'Stick or tap the floor to walk';
  $('psub').textContent = 'tap PLAY';
}
if (matchMedia('(pointer: coarse)').matches) touchMode();
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchMode(); });

// ---------- the game overlay ----------
let splashT = 0;
function openGame(c) {
  if (openCab) return;
  openCab = c;
  renderer.setAnimationLoop(null);
  held.clear(); endStick(); target = null; dragging = null; marker.visible = false;
  $('gname').textContent = c.title;
  // said at once, before the game has loaded; it fades by itself and never blocks a tap
  $('stage').hidden = !c.preAlpha; $('splash').hidden = !c.preAlpha; clearTimeout(splashT); if (c.preAlpha) splashT = setTimeout(() => { $('splash').hidden = true; }, 3500);
  const f = document.createElement('iframe');
  f.title = c.title;
  f.allow = 'fullscreen; gamepad; autoplay; clipboard-write; microphone; camera';   // Duet Night and Juke Box listen when the player says yes
  f.src = c.url;
  f.addEventListener('load', () => {
    // Escape pressed inside a game without its own use for it (same site) closes it too; other games keep the key
    if (!c.keepEsc) f.contentWindow.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat) closeGame(); }, true);
    f.focus();
  });
  $('game').appendChild(f);
  $('game').hidden = false;
  $('prompt').hidden = true;
  back.sync();
}
// a phone's Back button closes the game, not the arcade
const back = createBackGuard({isOpen: () => !!openCab, close: () => closeGame(), hist: history});
addEventListener('popstate', () => back.pop());
function closeGame() {
  if (!openCab) return;
  $('game').querySelector('iframe').remove();   // unloads the game: its loop and sound stop with it
  $('game').hidden = true;
  $('splash').hidden = true; clearTimeout(splashT);
  openCab = null; near = null;
  window.focus();
  clock.getDelta();
  renderer.setAnimationLoop(frame);
}
$('play').addEventListener('click', () => { if (near) openGame(near); });
$('close').addEventListener('click', closeGame);

// ---------- loop ----------
let camDist = 1;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camDist = Math.max(1, Math.min(2.2, 1.55 / camera.aspect));   // a tall screen stands further back
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let t = 0, screenWait = 0, camX = 0, camZ = 0, frames = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt; frames++;
  const dir = inputDir(held, stick);
  const r = step({x: player.position.x, z: player.position.z}, target, dir, dt);
  target = r.target;
  player.position.set(r.pos.x, 0, r.pos.z);
  if (r.heading !== null) {
    const d = Math.atan2(Math.sin(r.heading - player.rotation.y), Math.cos(r.heading - player.rotation.y));
    player.rotation.y += d * Math.min(1, dt * 14);
  }
  const pace = dt ? r.moved / dt / SPEED : 0;
  play(pace > 0.7 ? 'Running' : pace > 0.05 ? 'Walking' : 'Combat_Stance');
  mixer?.update(dt);
  marker.visible = !!target;
  if (target) marker.position.set(target.x, 0.025, target.z);

  const c = actions ? cabinetInReach(r.pos.x, r.pos.z) : null;
  if (c !== near) {
    near = c;
    $('prompt').hidden = !c;
    if (c) $('pname').textContent = c.title + (c.preAlpha ? ' · PRE-ALPHA' : '');
  }
  screenWait -= dt;
  if (screenWait <= 0) {
    screenWait = 1 / 15;
    for (const s of screens) { s.draw(s.tex.userData.g, t); s.tex.needsUpdate = true; }
  }
  // follow the player along the row, a little short of all the way so the neighbours stay in the picture
  const follow = camera.aspect < 1 ? 0.92 : 0.75, ease = Math.min(1, dt * 4);
  camX += (player.position.x * follow - camX) * ease;
  camZ += ((player.position.z - START.z) * 0.3 - camZ) * ease;
  camera.position.set(camX, 1.4 + 3.1 * camDist, -1.4 + camZ + 8.4 * camDist);
  camera.lookAt(camX, 1.45, -1.4 + camZ);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

// for the browser check
window.__arcade = {
  state: () => ({x: player.position.x, z: player.position.z, near: near?.id || null, open: openCab?.id || null, clip: current, frames, bounds: BOUNDS}),
};
