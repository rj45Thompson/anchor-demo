// The frame of our box test pages (sandwall, coconuts): canvas, camera or fingers, one field a person, big words, the camera's pace. The camera picture stays in the page.
//   const P = boxpage({ kinds, start(P), frame(P, now, dt), pics(P, now), fake(Q) -> { script, lock } }); P.hub, P.m, P.n, P.fields[i] = { x, w, cx }, P.word(F, text, y, size, colour), P.pace()
import { CamSetup, FakeSource, PoseHub } from '../../gameui/camsetup.js'; import { Motion } from './motion.js';
export function boxpage({ kinds, start, frame, pics, fake, players = 2 }) {
  const Q = new URLSearchParams(location.search), cv = document.getElementById('c'), g = cv.getContext('2d'), P = { Q, g, hub: null, m: null, n: 0, W: 0, H: 0, fields: [], fps: [] }; let last = 0, f0 = -1, seen = 0, tP = 0;
  const go = (hub, lock) => { P.hub = hub; P.n = Math.min(players, Math.max(1, (hub && lock?.n) || +Q.get('n') || 1)); if (hub) P.m = new Motion({ kinds, n: P.n, lock }); start(P); };
  P.pace = () => (P.hub ? `camera ${P.fps.length ? (P.fps.reduce((a, b) => a + b, 0) / P.fps.length).toFixed(0) : '-'} pictures a second, ${P.hub.ms.toFixed(0)} ms each` : 'touch') + `, ${P.n} ${P.n > 1 ? 'people' : 'person'}`;
  P.word = (F, s, y, z, c = '#fff', x = F.cx) => { g.font = `800 ${z}px system-ui`; while (g.measureText(s).width > F.w - 16 && z > 10) g.font = `800 ${--z}px system-ui`; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#14100c'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
  P.whose = (x) => Math.max(0, Math.min(P.n - 1, Math.floor(x / (P.W / P.n))));
  requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop); const k = Math.min(devicePixelRatio || 1, 2), W = P.W = innerWidth, H = P.H = innerHeight; P.k = k; if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
    g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#2a4a5a'; g.fillRect(0, 0, W, H); g.fillStyle = '#c9ab78'; g.fillRect(0, H * 0.72, W, H); if (!P.n) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; P.fields = Array.from({ length: P.n }, (_, i) => ({ x: W / P.n * i, w: W / P.n, cx: W / P.n * (i + 0.5) }));
    if (P.hub) { const ev = P.m.read(P.hub, now); if (P.hub.frames !== f0) { f0 = P.hub.frames; seen++; pics?.(P, now, ev); } if (now - tP > 1000) { if (tP) P.fps.push(seen * 1000 / (now - tP)); if (P.fps.length > 30) P.fps.shift(); seen = 0; tP = now; } } frame(P, now, dt);
  });
  if (Q.has('fake')) { const f = fake(Q); go(new PoseHub(new FakeSource(f.script, 4 / 3, +Q.get('fps') || 30)), f.lock); } else new CamSetup({ players, fallbackLabel: 'PLAY ON TOUCH', onReady: go, onTouch: () => go(null), onCancel: () => go(null) }).open();
  return P;
}
