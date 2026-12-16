// The crowd, the cheap way: flat silhouettes with stage light on their edges, a few hundred of them for two triangles
// each (the old crowd was 96 full 3D people all doing the same jump). Each one bobs and sways on the beat in its own
// time, some with arms up, some holding up a phone light; the higher the hype, the more they jump.
import * as THREE from "three/webgpu";

const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const KINDS = 8;

function personTexture(k) {
  const c = Object.assign(document.createElement("canvas"), { width: 128, height: 256 }), g = c.getContext("2d");
  const rim = ["#4a1c4f", "#1d3f55", "#382a58", "#511f46", "#1b3650", "#503520", "#2f2350", "#203c4e"][k];
  const body = () => {
    g.beginPath();
    g.arc(64, 92, 24, 0, 7);
    g.moveTo(22, 256); g.quadraticCurveTo(20, 128, 64, 124); g.quadraticCurveTo(108, 128, 106, 256); g.closePath();
  };
  const arm = (side, up) => {
    g.beginPath();
    g.moveTo(64 + side * 30, 142);
    if (up) g.quadraticCurveTo(64 + side * 62, 90, 64 + side * (38 + k * 2), 26); else g.quadraticCurveTo(64 + side * 58, 190, 64 + side * 42, 240);
    g.stroke();
  };
  const left = [1, 0, 1, 0, 1, 1, 0, 0][k], right = [1, 1, 0, 0, 1, 0, 1, 0][k];
  g.lineCap = "round";
  for (const [width, color, grow] of [[20, rim, 5], [17, "#07050d", 0]]) {   // the lit edge first, the dark person over it
    g.strokeStyle = color; g.lineWidth = width;
    arm(-1, left); arm(1, right);
    body();
    if (grow) { g.lineWidth = 3; g.stroke(); } else { g.fillStyle = color; g.fill(); }
  }
  if (k === 2 || k === 6) {                       // a phone held up
    const x = 64 + (k === 2 ? -1 : 1) * (38 + k * 2);
    const glow = g.createRadialGradient(x, 26, 0, x, 26, 30);
    glow.addColorStop(0, "rgba(255,255,230,1)"); glow.addColorStop(1, "rgba(255,255,230,0)");
    g.fillStyle = glow; g.fillRect(x - 30, -4, 60, 60);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildCrowd(deck, height) {
  const people = [];
  let i = 0;
  for (let z = 1; z > -46; z -= 1.55) {
    for (let x = -30; x <= 30; x += 1.45) {
      i++;
      const px = x + (rand(i) - 0.5) * 0.9, pz = z + (rand(i + 50) - 0.5) * 0.9, ax = Math.abs(px);
      if (ax < 3.5) continue;                                        // the fretboard's corridor
      if (pz > deck.back - 0.8 && ax < deck.outer + 0.9) continue;   // the decks
      if (rand(i + 70) < 0.18) continue;                             // gaps, so the rows do not read as rows
      people.push({ x: px, z: pz, scale: 0.86 + rand(i + 900) * 0.3, phase: rand(i + 1700), sway: 0.5 + rand(i + 2100), kind: Math.floor(rand(i + 2500) * KINDS) });
    }
  }
  const geometry = new THREE.PlaneGeometry(height / 2, height).translate(0, height / 2, 0);
  const meshes = Array.from({ length: KINDS }, (_, k) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map: personTexture(k), alphaTest: 0.35, side: THREE.DoubleSide }), Math.max(1, people.filter((p) => p.kind === k).length));
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), s = new THREE.Vector3();
  const next = new Array(KINDS).fill(0);
  return {
    people, meshes,
    update(now, bpm, hype, floor) {
      const beats = now / (60 / bpm);
      next.fill(0);
      for (const p of people) {
        const phase = ((beats + p.phase * 0.35) % 1 + 1) % 1;
        const jump = Math.sin(phase * Math.PI) ** 2 * (0.08 + 0.55 * hype) * p.scale;
        const lean = Math.sin((beats * 0.5 + p.phase) * Math.PI) * 0.09 * p.sway;
        m.compose(at.set(p.x, floor + jump, p.z), q.setFromEuler(e.set(0, 0, lean)), s.set(p.scale, p.scale * (1 + 0.05 * Math.sin(phase * Math.PI)), p.scale));
        meshes[p.kind].setMatrixAt(next[p.kind]++, m);
      }
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
