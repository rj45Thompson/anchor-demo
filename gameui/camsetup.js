// camsetup: the shared phone-camera setup and pose API for the arcade's camera games (up to 4 players).
// Pose tracking is MediaPipe Pose Landmarker (Google, Apache 2.0), same loader as Don't Move's severance/js/pose.js, with numPoses 4.
// Camera frames are read in this page and go nowhere else.
//
//   import { CamSetup, PoseHub, FakeSource } from '../gameui/camsetup.js';
//   const setup = new CamSetup({ players: 4, source: undefined /* or new FakeSource(script) */, onReady(hub, lock) {...} });
//   setup.open();            // overlay: place phone -> find players -> lock area -> move test per player -> go
//   setup.recalibrate();     // from the pause menu
//   each frame:  const ps = hub.poll(now);   // ps[slot] = pose or null
// A pose (all x,y are 0..1 of the picture, x MIRRORED so it matches what the player sees on screen):
//   { slot, cx, cy, head:{x,y}, ls, rs (shoulders), lw, rw (wrists), lh, rh (hands, index finger tip), span (shoulder width), vis (0..1) }
// ls/lw/lh are the player's LEFT-ON-SCREEN side. Also lane(p, lock) -> hand positions inside the player's lane, -1..1 / 0..1.
const VER = '0.10.14';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const TAU = Math.PI * 2;

// ---------- pure pose maths (node-testable) ----------
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const pt = (p, mirror) => ({ x: mirror ? 1 - p.x : p.x, y: p.y, z: p.z ?? 0, v: p.visibility ?? 1 });
/** One MediaPipe landmark list (33 points) to the pose summary. Mirrored so it matches the selfie view. */
export function fromLandmarks(lm, asp = 4 / 3, mirror = true) {
  if (!lm || lm.length < 29) return null;
  const P = (i) => pt(lm[i], mirror);
  const nose = P(0), a = P(11), b = P(12), wa = P(15), wb = P(16), ha = P(19), hb = P(20);
  // MediaPipe's 11 is the person's left, which a mirror shows on screen RIGHT; so after mirroring 12 is screen-left.
  const ls = b, rs = a, lw = wb, rw = wa, lh = hb, rh = ha;
  const c = mid(ls, rs);
  const span = Math.abs(ls.x - rs.x) * asp || 0.001;   // in units of picture height
  const vis = Math.min(1, (a.v + b.v + nose.v) / 3);
  const hand = (h, w) => (h.v > 0.3 ? h : w);
  return { cx: c.x, cy: c.y, head: nose, ls, rs, lw, rw, lh: hand(lh, lw), rh: hand(rh, rw), span, vis, asp,
    le: P(14), re: P(13), lp: P(24), rp: P(23), lk: P(26), rk: P(25), la: P(28), ra: P(27) };   // for core/motion: elbows, hips (p), knees, ankles, screen-left first
}
/** Hands to count as "visible": both wrists seen with some confidence. */
export const handsVisible = (p) => !!p && p.lw.v > 0.35 && p.rw.v > 0.35;
/** Stable slot assignment: keeps each player in the same slot while they move; new people fill free slots left to right. */
export function assign(poses, slots, max = 4, reach = 0.22) {
  const out = new Array(max).fill(null), used = new Set();
  const cand = poses.map((p, i) => ({ p, i }));
  for (let s = 0; s < max; s++) {
    if (slots[s] == null) continue;
    let best = -1, bd = reach;
    for (const c of cand) { if (used.has(c.i)) continue; const d = Math.abs(c.p.cx - slots[s]); if (d < bd) { bd = d; best = c.i; } }
    if (best >= 0) { used.add(best); out[s] = cand[best].p; }
  }
  const rest = cand.filter((c) => !used.has(c.i)).sort((a, b) => a.p.cx - b.p.cx);
  for (const c of rest) { const s = out.findIndex((o, k) => o == null && slots[k] == null); if (s < 0) break; out[s] = c.p; }
  return out;
}
/** Words for where a player is standing. */
export function framing(p) {
  if (!p) return { ok: false, say: 'I CAN\u2019T SEE YOU' };
  if (p.span > 0.34) return { ok: false, say: 'STEP BACK' };
  if (p.span < 0.07) return { ok: false, say: 'COME CLOSER' };
  if (p.head.y < 0.02) return { ok: false, say: 'TILT THE PHONE UP' };
  if (!handsVisible(p)) return { ok: false, say: 'SHOW BOTH HANDS' };
  return { ok: true, say: 'THAT\u2019S IT' };
}
/** What the game needs to know about each player's play area: where they stand, their size, their lane. */
export function lockFrom(poses, n) {
  const lock = { n, slots: [], span: [], head: [], shoulderY: [], laneW: 1 / Math.max(1, n) };
  poses.forEach((p, i) => { if (p) { lock.slots[i] = p.cx; lock.span[i] = p.span; lock.head[i] = p.head.y; lock.shoulderY[i] = p.cy; } });
  return lock;
}
/** A player's hands relative to their own lane. x: -1 (far left) .. 1 (far right) of the lane, y: 0 (top) .. 1 (bottom of picture). */
export function lane(p, lock, slot) {
  const half = Math.max(0.1, Math.min(0.5, (lock.laneW || 0.25) / 2 + 0.06));
  const cx = lock.slots[slot] ?? p.cx;
  const f = (h) => ({ x: Math.max(-1.5, Math.min(1.5, (h.x - cx) / half)), y: h.y });
  return { l: f(p.lh), r: f(p.rh), lw: f(p.lw), rw: f(p.rw), head: f(p.head) };
}

// ---------- the move test: a short run of poses, each judged against the player's own locked size ----------
export const MOVES = [
  { id: 'raise', head: 'RAISE BOTH HANDS', line: 'High above your head.', tip: 'Stretch right up. Both wrists above your eyes.',
    test: (p, c) => p.lw.y < p.head.y - 0.02 && p.rw.y < p.head.y - 0.02 },
  { id: 'left', head: 'REACH LEFT', line: 'Stretch your left hand out to the side.', tip: 'Arm straight out sideways, past your shoulder.',
    test: (p, c) => Math.min(p.lw.x, p.rw.x) < p.cx - 0.9 * (c.span / p.asp) - 0.01 },
  { id: 'right', head: 'REACH RIGHT', line: 'Now the other side.', tip: 'Arm straight out sideways, past your shoulder.',
    test: (p, c) => Math.max(p.lw.x, p.rw.x) > p.cx + 0.9 * (c.span / p.asp) + 0.01 },
  { id: 'swing', head: 'SWING DOWN', line: 'Bring a fist down fast, like a hammer.', tip: 'Big and quick. Start with your hand above your head.',
    swing: true },
];
export class MoveTest {
  constructor(slotLock) { this.c = slotLock; this.i = 0; this.t = 0; this.k = 0; this.fails = 0; this.done = false; this.prev = null; this.tipShown = false; }
  get move() { return MOVES[this.i]; }
  /** Feed one pose (or null) and the seconds since the last. Returns 'pass' when the whole test is passed. */
  step(p, dt) {
    if (this.done) return 'pass';
    this.t += dt;
    const m = this.move;
    let ok = false;
    if (p) {
      if (m.swing) {
        const yy = Math.max(p.lw.y, p.rw.y), cur = Math.min(p.lw.y, p.rw.y);
        if (this.prev && dt > 0) { const v = Math.max((p.lw.y - this.prev.lw) / dt, (p.rw.y - this.prev.rw) / dt); ok = v > 1.1 * (this.c.span / p.asp) * 5 && v > 1.2; }
        this.prev = { lw: p.lw.y, rw: p.rw.y };
      } else ok = m.test(p, this.c);
    }
    this.k = ok ? Math.min(1, this.k + dt / (m.swing ? 0.01 : 0.45)) : Math.max(0, this.k - dt * 2);
    if (this.k >= 1) { this.i++; this.t = 0; this.k = 0; this.prev = null; this.tipShown = false; if (this.i >= MOVES.length) { this.done = true; return 'pass'; } return 'move'; }
    if (this.t > 9) { this.fails++; this.t = 0; this.tipShown = true; }
    return null;
  }
}

// ---------- camera + tracker ----------
let landmarkerPromise = null;
function loadLandmarker(num) {
  landmarkerPromise ||= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import(`${CDN}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    const opts = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: num, minPoseDetectionConfidence: 0.4, minPosePresenceConfidence: 0.4, minTrackingConfidence: 0.4 });
    try { return await PoseLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { console.warn('camsetup: no GPU delegate, using the CPU', e); return await PoseLandmarker.createFromOptions(files, opts('CPU')); }
  })();
  landmarkerPromise.catch(() => { landmarkerPromise = null; });
  return landmarkerPromise;
}
export function explain(e) {
  switch (e && e.name) {
    case 'NotAllowedError': case 'SecurityError': return 'The camera was blocked. Allow it for this site in your browser, then try again.';
    case 'NotFoundError': case 'OverconstrainedError': return 'No camera was found on this device.';
    case 'NotReadableError': return 'Another app is using the camera. Close it and try again.';
    default: return navigator.mediaDevices ? 'The body tracker could not load. Check your connection and try again.' : 'This browser cannot use a camera here. Use the touch version.';
  }
}
/** [big line, how to go on, may trying again help] */
export function troubleText(e) {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return ['The camera is off. You can still play!', 'To use it, allow the camera for this site in your browser, then try again.', true];
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return ['No camera here. You can still play!', matchMedia('(pointer:coarse)').matches ? 'For the camera, open this game on another phone.' : 'Plug one in, or open this game on a phone.', true];
  if (!navigator.mediaDevices) return ['No camera in this browser. You can still play!', 'For the camera, open the game in Safari or Chrome.', false];
  if (n === 'NotReadableError') return ['The camera is busy. You can still play!', 'Another app is using it. Close that app, then try again.', true];
  return ['The camera did not start. You can still play!', explain(e), true];
}
/** The real camera. Same shape as FakeSource so tests can swap it. */
export class CameraSource {
  constructor(num = 4) { this.num = num; this.video = document.createElement('video'); this.video.playsInline = true; this.video.muted = true; this.stream = null; this.lm = null; this.last = -1; this.stamp = 0; this.ms = 0; this.lists = []; }
  get aspect() { return (this.video.videoWidth || 4) / (this.video.videoHeight || 3); }
  get running() { return !!this.stream && !!this.lm; }
  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no mediaDevices');
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    this.video.srcObject = this.stream;
    try { await this.video.play(); this.lm = await loadLandmarker(this.num); } catch (e) { this.stop(); throw e; }
  }
  detect(now) {
    const v = this.video;
    if (!this.running || v.readyState < 2 || v.currentTime === this.last) return null;
    this.last = v.currentTime;
    const stamp = Math.max(now, this.stamp + 1); this.stamp = stamp;
    const t0 = performance.now(); const res = this.lm.detectForVideo(v, stamp); this.ms = performance.now() - t0;
    const out = res.landmarks || []; res.close?.(); return out;
  }
  picture(g, x, y, w, h) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(this.video, 0, 0, w, h); g.restore(); }   // mirrored
  stop() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; this.lm = null; this.video.srcObject = null; }
}
/** fps: pictures a second like a real camera (detect gives null in between); without it every screen frame has a new pose, which NO camera does and which hid that Rim Riot and Ring Roll saw no throw at 30. For tests and demos: feeds scripted landmark lists. script(now) returns an array of 33-point lists (or poseSpec objects, see makeLandmarks). */
export class FakeSource {
  constructor(script, aspect = 4 / 3, fps = 0) { this.script = script; this.fps = fps; this.next = -1; this.aspect = aspect; this.running = true; this.ms = 0; this.num = 4; }
  async start() {}
  detect(now) { if (this.fps) { if (now < this.next - 0.01) return null; this.next = Math.max(this.next < 0 ? now : this.next, now - 1000 / this.fps) + 1000 / this.fps; } return this.script(now).map((s) => (Array.isArray(s) ? s : makeLandmarks(s))); }
  picture(g, x, y, w, h) { g.fillStyle = '#1b1612'; g.fillRect(x, y, w, h); }
  stop() {}
}
/** Build a 33-point list from a simple stick spec {x, y (shoulder-centre, 0..1 in selfie view), s (half shoulder width), lw:[x,y], rw:[x,y]} (selfie-view x, so left=screen-left). */
export function makeLandmarks(o) {
  const L = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.99 }));
  const s = o.s ?? 0.09, set = (i, x, y) => { L[i] = { x: 1 - x, y, z: 0, visibility: 0.99 }; };   // un-mirror: landmarks are in raw camera x
  const cx = o.x ?? 0.5, cy = o.y ?? 0.42;
  set(0, cx, cy - s * 1.6); set(12, cx - s, cy); set(11, cx + s, cy);   // screen-left shoulder is landmark 12 after mirroring
  const lw = o.lw ?? [cx - s * 1.2, cy + s * 2.6], rw = o.rw ?? [cx + s * 1.2, cy + s * 2.6];
  set(16, lw[0], lw[1]); set(15, rw[0], rw[1]); set(20, lw[0], lw[1] - 0.02); set(19, rw[0], rw[1] - 0.02);
  set(24, cx - s * 0.7, cy + s * 4); set(23, cx + s * 0.7, cy + s * 4); set(28, cx - s * 0.7, cy + s * 8.5); set(27, cx + s * 0.7, cy + s * 8.5);
  return L;
}

/** The shared pose API every camera game reads. */
export class PoseHub {
  constructor(source, n = 4) { this.source = source; this.n = n; this.slots = new Array(n).fill(null); this.poses = new Array(n).fill(null); this.lost = new Array(n).fill(0); this.frames = 0; this.t = 0; this.lock = null; }
  get ms() { return this.source.ms || 0; }
  /** Somebody who was in the picture has left: the others move up, so players are always 0, 1, 2 without a hole. */
  close() { const here = this.poses.filter(Boolean); for (let s = 0; s < this.n; s++) { const p = (this.poses[s] = here[s] || null); this.lost[s] = 0; this.slots[s] = p ? p.cx : null; if (p) p.slot = s; } }
  /** Call every animation frame. Returns this.poses (slot -> pose or null); poses only change when the camera has a new frame. */
  poll(now) {
    const lists = this.source.detect(now);
    if (!lists) return this.poses;
    const found = lists.map((l) => fromLandmarks(l, this.source.aspect)).filter(Boolean);
    const next = assign(found, this.lock ? this.lock.slots : this.slots, this.n);
    for (let s = 0; s < this.n; s++) {
      if (next[s]) { next[s].slot = s; this.lost[s] = 0; if (!this.lock) this.slots[s] = next[s].cx; this.poses[s] = next[s]; }
      else if (++this.lost[s] > 12) { this.poses[s] = null; if (!this.lock) this.slots[s] = null; }
    }
    this.frames++; this.found = found;
    return this.poses;
  }
}

// ---------- the setup screen ----------
const FONT = '"Impact","Haettenschweiler","Arial Narrow Bold",sans-serif';
const COL = { ink: '#14100c', paper: '#e8dcc0', rust: '#b3441f', ok: '#8fbf6a', dim: '#8a7d63' };
const STYLE = `
#cs{position:fixed;inset:0;z-index:99999;background:${COL.ink};color:${COL.paper};font-family:${FONT};display:flex;flex-direction:column;align-items:center;justify-content:center;touch-action:none;user-select:none}
#cs[hidden]{display:none}
#cs canvas{width:min(94vw,64vh*1.333);max-height:56vh;background:#000;border:3px solid ${COL.paper};outline:3px solid ${COL.ink};box-shadow:0 0 0 6px ${COL.rust}}
#cs h1{margin:18px 10px 4px;font-size:clamp(22px,6vw,34px);letter-spacing:.06em;font-weight:400;text-align:center}
#cs p{margin:0 14px 10px;font:600 clamp(14px,3.8vw,18px) system-ui,sans-serif;text-align:center;max-width:34em;min-height:2.6em}
#cs .row{display:flex;gap:14px;margin-top:6px}
#cs button{font:inherit;font-size:clamp(18px,5vw,24px);letter-spacing:.08em;color:${COL.ink};padding:14px 26px;border:0;cursor:pointer;min-width:120px;min-height:48px;background:transparent;border-image:var(--plate) 14 fill/14px;image-rendering:pixelated}
#cs button:active{border-image-source:var(--platedn);transform:translateY(2px)}
#cs button.alt{color:${COL.paper};border-image-source:var(--plateq)}
#cs button[hidden]{display:none}
/* before the camera is on (ask, blocked, none): the game's own scene shows through, a picture, one big line, two big buttons */
#cs .art,#cs .small{display:none}
#cs.ask{background:radial-gradient(ellipse 95% 75% at 50% 50%,rgba(16,12,8,.8) 0,rgba(16,12,8,.62) 60%,rgba(16,12,8,.3) 100%);gap:0;padding:max(10px,env(safe-area-inset-top)) 14px max(10px,env(safe-area-inset-bottom));box-sizing:border-box}
#cs.ask canvas{display:none}body:has(#cs.ask:not([hidden])) #helpline{display:none!important}
#cs.ask .art{display:block;position:relative;flex:none;width:min(86vw,440px);aspect-ratio:440/360;background:url(${new URL('./wave.webp', import.meta.url).href}) 0 0/600% 100% no-repeat;animation:cswave 1.1s steps(6) infinite}
@keyframes cswave{to{background-position:120% 0}}
#cs.ask.off .art{animation:none;filter:grayscale(.55) brightness(.8)}
#cs.ask h1{margin:4px 6px 14px;font-size:clamp(28px,7.8vw,38px);line-height:1.18;letter-spacing:.03em;max-width:17em;text-wrap:balance;text-shadow:3px 3px 0 ${COL.rust},0 4px 18px #000}
#cs.ask p{margin:0 8px 14px;font-size:19px;line-height:1.35;min-height:0;max-width:24em;text-shadow:0 1px 6px #000}#cs.ask p:empty{display:none}
#cs.ask .row{flex-direction:column;gap:14px;align-items:center}#cs.ask button{width:min(82vw,330px);min-height:62px;font-size:24px;padding:10px 16px}
#cs.ask button:disabled{opacity:.6}
@media (prefers-reduced-motion:reduce){#cs.ask .art{animation:none}}
@media (min-aspect-ratio:1/1){#cs.ask{display:grid;grid-template-columns:minmax(0,46%) minmax(0,54%);grid-template-rows:1fr auto auto auto 1fr;justify-items:center;align-items:center}#cs.ask[hidden]{display:none}#cs.ask .art{grid-column:1;grid-row:1/6;width:min(42vw,104vh,560px)}#cs.ask h1,#cs.ask p,#cs.ask .row{grid-column:2}#cs.ask h1{grid-row:2;font-size:clamp(26px,8vh,46px);margin:0 6px 10px}#cs.ask p{grid-row:3}#cs.ask .row{grid-row:4}#cs.ask button{width:min(40vw,360px);min-height:58px}}
`;
// Button plates are drawn here as small bitmaps (a stamped plate with riveted corners), then used as 9-slice border-images.
export function plate(fill, edge, rivet) {
  const c = document.createElement('canvas'); c.width = c.height = 44; const g = c.getContext('2d');
  g.fillStyle = edge; g.fillRect(0, 0, 44, 44); g.fillStyle = fill; g.fillRect(3, 3, 38, 38);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(3, 3, 38, 2); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(3, 39, 38, 2);
  g.fillStyle = rivet; for (const [x, y] of [[7, 7], [37, 7], [7, 37], [37, 37]]) g.fillRect(x - 1, y - 1, 3, 3);
  return `url(${c.toDataURL()})`;
}
export class CamSetup {
  /** opts: players (1-4 wanted), source, onReady(hub, lock), onCancel(), fallbackLabel (shows a button for the touch version), onTouch() (that button starts it; without it the button goes back through onCancel) */
  constructor(o = {}) {
    this.o = o; this.want = o.players || 4; this.source = o.source || new CameraSource(4); this.hub = null; this.step = null;
    this.t = 0; this.k = 0; this.good = 0; this.tests = []; this.cur = 0; this.last = 0; this.raf = 0; this.say = '';
    if (!document.getElementById('cs-style')) { const s = document.createElement('style'); s.id = 'cs-style'; s.textContent = STYLE; document.head.appendChild(s); }
    const el = (this.el = document.createElement('div')); el.id = 'cs'; el.hidden = true;
    el.style.setProperty('--plate', plate(COL.paper, COL.ink, COL.dim)); el.style.setProperty('--platedn', plate('#cdbf9d', COL.ink, COL.dim)); el.style.setProperty('--plateq', plate('#3a3026', COL.paper, COL.rust));
    el.innerHTML = '<h1></h1><canvas width="480" height="360"></canvas><p></p><div class="row"><button id="cs-go"></button><button id="cs-alt" class="alt" hidden></button></div>';
    el.insertAdjacentHTML('afterbegin', '<div class="art" role="img" aria-label="A player waves at a phone"></div>');
    document.body.appendChild(el);
    this.h = el.querySelector('h1'); this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d'); this.p = el.querySelector('p');
    this.go = el.querySelector('#cs-go'); this.alt = el.querySelector('#cs-alt');
    this.go.onclick = () => this.press(); this.alt.onclick = () => this.pressAlt();
  }
  /** A round starts. Without a camera hub (touch, mouse, keys, phones) the camera goes off at once. Every camera game calls this at each start. */
  round(hub) { clearTimeout(this.idle); if (!hub) this.off(); }
  /** The result is on the screen: the camera stays on a moment for a quick PLAY AGAIN, then goes off by itself. */
  result(ms = 20000) { clearTimeout(this.idle); this.idle = setTimeout(() => this.off(), ms); }
  off() { clearTimeout(this.idle); this.turn = (this.turn || 0) + 1; this.source.stop?.(); this.hub = null; }
  open() { clearTimeout(this.idle); this.el.hidden = false; this.hub = null; this.enter(this.source.running ? 'place' : 'allow'); this.last = performance.now(); this.loop(); }
  recalibrate() { if (this.hub) this.hub.lock = null; this.open(); }
  close() { this.el.hidden = true; cancelAnimationFrame(this.raf); this.step = null; }
  enter(name) {
    this.step = name; this.t = 0; this.k = 0; this.good = 0; const touch = matchMedia('(pointer:coarse)').matches; this.alt.hidden = !this.o.fallbackLabel; this.alt.textContent = !this.o.fallbackLabel ? '' : touch && this.o.onTouch ? 'PLAY ON TOUCH' : this.o.fallbackLabel;
    this.el.classList.toggle('ask', name === 'allow'); this.el.classList.remove('off');
    const T = {
      allow: [`Stand back and wave. Your picture stays on this ${touch ? 'phone' : 'computer'}.`, '', 'ALLOW CAMERA'],
      place: ['PROP YOUR PHONE', 'Lean it against something, screen facing you, at chest height. Stand about three big steps back. Everyone fits in the picture.', 'DONE'],
      find: ['STAND IN THE PICTURE', `Step into the outlines. Up to ${this.want} players side by side. Show both hands.`, ''],
      lock: ['HOLD STILL', 'Locking your play area...', ''],
      test: ['', '', ''],
      ready: ['YOU\u2019RE SET', 'Everyone passed. Here we go.', 'PLAY'],
    }[name];
    this.h.textContent = T[0]; this.p.textContent = T[1]; this.go.textContent = T[2]; this.go.hidden = !T[2]; this.go.disabled = false;
    if (name === 'test') this.beginTest();
  }
  beginTest() {
    this.tests = this.hub.lock.slots.map((s, i) => (s == null ? null : new MoveTest({ span: this.hub.lock.span[i] })));
    this.cur = this.tests.findIndex(Boolean); this.go.hidden = true; this.skipHint = 0;
  }
  async press() {
    if (this.step === 'allow') {
      this.go.disabled = true; this.el.classList.remove('off'); this.p.textContent = 'One moment, the camera is starting...'; const turn = (this.turn = (this.turn || 0) + 1);
      try { await this.source.start(); } catch (e) { if (turn === this.turn && this.step === 'allow') this.trouble(e); return; }
      if (turn !== this.turn || this.step !== 'allow') { this.source.stop(); return; }   // the player went on by touch meanwhile: the camera goes off again
      this.enter('place');
    } else if (this.step === 'place') { this.hub = new PoseHub(this.source, 4); this.enter('find'); }
    else if (this.step === 'ready') { this.close(); this.o.onReady?.(this.hub, this.hub.lock); }
  }
  /** No camera, or not allowed: say so kindly; the touch version is the way on. */
  trouble(e) {
    const T = troubleText(e); this.el.classList.add('off'); this.h.textContent = T[0]; this.p.textContent = T[1]; this.go.disabled = false; this.go.textContent = 'TRY AGAIN'; this.go.hidden = !T[2];
  }
  pressAlt() { this.off(); this.close(); (this.o.onTouch || this.o.onCancel)?.(); }
  loop() {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame((now) => { const dt = Math.min(0.2, (now - this.last) / 1000); this.last = now; if (!this.el.hidden) { this.update(now, dt); this.draw(); this.loop(); } });
  }
  update(now, dt) {
    this.t += dt;
    if (!this.hub) return;
    const poses = this.hub.poll(now), here = poses.filter(Boolean), s = this.step;
    if (s === 'find') {
      const good = here.filter((p) => framing(p).ok);
      const need = Math.min(this.want, 1);
      this.say = !here.length ? 'I CAN\u2019T SEE ANYONE' : (here.find((p) => !framing(p).ok) ? `PLAYER ${here.indexOf(here.find((p) => !framing(p).ok)) + 1}: ${framing(here.find((p) => !framing(p).ok)).say}` : `${here.length} PLAYER${here.length > 1 ? 'S' : ''} READY`);
      const ready = good.length >= need && good.length === here.length;
      this.k = Math.max(0, Math.min(1, this.k + (ready ? dt / 1.2 : -dt)));
      this.p.textContent = this.say + (ready ? ' \u2014 HOLD STILL' : '');
      if (this.k >= 1) { this.hub.close(); this.hub.lock = lockFrom(this.hub.poses, here.length); this.hub.lock.laneW = 1 / here.length; this.enter('test'); }
    } else if (s === 'test') {
      const t = this.tests[this.cur]; if (!t) return;
      const r = t.step(poses[this.cur], dt), m = t.move || MOVES[MOVES.length - 1];
      this.h.textContent = `PLAYER ${this.cur + 1}: ${m.head}`; this.p.textContent = t.tipShown ? 'TRY AGAIN. ' + m.tip : m.line;
      if (r === 'pass') { this.cur = this.tests.findIndex((x, i) => x && !x.done); if (this.cur < 0) this.enter('ready'); }
    }
  }
  draw() {
    const g = this.g, W = this.cv.width, H = this.cv.height, asp = this.source.aspect || 4 / 3;
    const h = Math.min(H, W / asp), w = h * asp, x = (W - w) / 2, y = (H - h) / 2;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    this.source.picture(g, x, y, w, h);
    const lock = this.hub?.lock, n = lock ? lock.n : this.want;
    // stand-here outlines, one per wanted player, with a distance hint line (shoulders on the line = right distance)
    g.lineWidth = 3; g.setLineDash([10, 8]);
    if (this.step === 'find' || this.step === 'place') for (let i = 0; i < this.want; i++) {
      const cx = x + w * (i + 0.5) / this.want, bw = w / this.want * 0.5;
      g.strokeStyle = 'rgba(232,220,192,.55)'; g.beginPath(); g.ellipse(cx, y + h * 0.3, bw * 0.28, h * 0.1, 0, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(cx - bw * 0.5, y + h * 0.95); g.lineTo(cx - bw * 0.5, y + h * 0.5); g.quadraticCurveTo(cx - bw * 0.5, y + h * 0.42, cx, y + h * 0.42); g.quadraticCurveTo(cx + bw * 0.5, y + h * 0.42, cx + bw * 0.5, y + h * 0.5); g.lineTo(cx + bw * 0.5, y + h * 0.95); g.stroke();
    }
    g.setLineDash([]);
    const poses = this.hub?.poses || [];
    poses.forEach((p, i) => {
      if (!p) return;
      const f = framing(p), c = f.ok ? COL.ok : COL.rust, X = (q) => x + q.x * w, Y = (q) => y + q.y * h;
      g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 4;
      g.beginPath(); g.moveTo(X(p.ls), Y(p.ls)); g.lineTo(X(p.rs), Y(p.rs)); g.moveTo(X(p.ls), Y(p.ls)); g.lineTo(X(p.lw), Y(p.lw)); g.moveTo(X(p.rs), Y(p.rs)); g.lineTo(X(p.rw), Y(p.rw)); g.stroke();
      for (const q of [p.lw, p.rw]) { g.beginPath(); g.arc(X(q), Y(q), 7, 0, TAU); g.fill(); }
      g.beginPath(); g.arc(X(p.head), Y(p.head), 11, 0, TAU); g.stroke();
      g.font = `22px ${FONT}`; g.textAlign = 'center'; g.fillText(`P${i + 1}`, X(p.head), Y(p.head) - 18);
    });
    if (this.step === 'find' && this.k > 0) { g.strokeStyle = COL.ok; g.lineWidth = 8; g.beginPath(); g.arc(x + w / 2, y + h / 2, h * 0.3, -TAU / 4, -TAU / 4 + TAU * this.k); g.stroke(); }
    if (this.step === 'test' && this.tests[this.cur]) {
      const t = this.tests[this.cur]; g.fillStyle = COL.ok; g.fillRect(x, y + h - 10, w * ((t.i + t.k) / MOVES.length), 10);
    }
    if (lock && this.step !== 'find') { g.strokeStyle = COL.dim; g.lineWidth = 2; for (let i = 1; i < n; i++) { const lx = x + w * i / n; g.beginPath(); g.moveTo(lx, y); g.lineTo(lx, y + h); g.stroke(); } }
  }
}

/** Each hand as a cursor in the player's own reach box: x,y 0..1 (0,0 top-left of what they can reach, mirrored selfie view). */
export function cursor(p, lock, slot) {
  const sx = (lock.span[slot] || p.span) / (p.asp || 4 / 3), cx = lock.slots[slot] ?? p.cx;
  const top = (lock.head[slot] ?? p.head.y) - 0.03, bot = (lock.shoulderY[slot] ?? p.cy) + 2.7 * (lock.span[slot] || p.span);
  const f = (h) => ({ x: Math.max(0, Math.min(1, 0.5 + (h.x - cx) / (5 * sx))), y: Math.max(0, Math.min(1, (h.y - top) / (bot - top))) });
  return { l: f(p.lh), r: f(p.rh) };
}
