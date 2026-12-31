// Thumbs on the glass: a stick and two buttons for one person, or two sets for two people on one phone or tablet.
// Two people: phone lying wide = side by side; phone standing = one at each end, the far set turned round.
// A control fades while a player, the puck or a goal is under it, so nothing of the game is ever hidden by it.
const R = 48, DEAD = 0.22, BACK = 0.3;
const make = (cls, up) => { const n = document.createElement('div'); n.className = 'duo ' + cls; n.innerHTML = '<div class="stick"><i></i></div><button class="round a" aria-label="Pass or check"><span></span></button><button class="round b" aria-label="Shoot or switch"><span></span></button>'; n.up = up; return n; };

export class Thumbs {
  /** root: the element that holds the controls; live(): is a match being played; mouse: a mouse counts as a finger (checks) */
  constructor(root, live, mouse) {
    const q = (s, r = root) => r.querySelector(s); this.root = root; this.live = live; this.mode = ''; this.rects = null; this.solo = this.set(q('#stick'), q('#ta'), q('#tb'), (e) => e.clientX < innerWidth * 0.55, false);
    const near = make('near'), far = make('far'), tall = () => innerHeight > innerWidth; root.append(near, far); this.duo = [near, far].map((n, i) => this.set(q('.stick', n), q('.a', n), q('.b', n), (e) => (tall() ? (e.clientY > innerHeight / 2) === !i : (e.clientX < innerWidth / 2) === !i), i === 1));
    addEventListener('pointerdown', (e) => { if (!live() || !this.mode || (e.pointerType === 'mouse' && !mouse) || e.target.closest('button')) return; for (const p of this.pads()) if (p.id === null && p.zone(e)) { p.id = e.pointerId; p.cx = e.clientX; p.cy = e.clientY; if (this.mode === 'solo') { p.cx = Math.max(56, p.cx); p.cy = Math.min(innerHeight - 56, p.cy); } return; } });
    addEventListener('pointermove', (e) => { const p = this.pads().find((o) => o.id === e.pointerId); if (!p) return; let x = (e.clientX - p.cx) / R, y = (e.clientY - p.cy) / R; const l = Math.hypot(x, y), s = p.far && tall() ? -1 : 1; if (l > 1) { x /= l; y /= l; } p.x = l < DEAD ? 0 : x; p.y = l < DEAD ? 0 : y; x *= s; y *= s;                  // the far set is only drawn turned round: a push away from him is still a push down the screen
      p.knob.style.transform = `translate(${x * 32}%,${y * 32}%) translate(${x * 20}px,${y * 20}px)`; });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { for (const p of this.pads()) if (p.id === e.pointerId) this.drop(p); }); addEventListener('blur', () => this.pads().forEach((p) => this.drop(p))); addEventListener('resize', () => (this.rects = null));
  }
  set(stick, a, b, zone, far) {
    const p = { stick, knob: stick.firstElementChild, A: a, B: b, zone, far, id: null, x: 0, y: 0, a: false, b: false, ta: false, tb: false, ghost: [0, 0, 0], text: [null, null] };
    for (const [n, k] of [[a, 'a'], [b, 'b']]) { const off = () => { p[k] = false; n.classList.remove('on'); }; n.addEventListener('pointerdown', (e) => { e.preventDefault(); p[k] = true; p['t' + k] = true; n.classList.add('on'); try { n.setPointerCapture(e.pointerId); } catch { /* a test pointer */ } }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(t, off); } return p;
  }
  drop(p) { p.id = null; p.x = p.y = 0; p.knob.style.transform = ''; }
  pads() { return this.mode === 'duo' ? this.duo : this.mode ? [this.solo] : []; }
  /** '' = none, 'solo' = one person, 'duo' = two */
  show(mode) { if (mode === this.mode) return; for (const p of this.pads()) this.drop(p); this.mode = mode; this.root.hidden = !mode; this.root.className = mode; document.body.classList.toggle('two', mode === 'duo'); this.rects = null; }
  /** a press shorter than one frame still counts, until clear() */
  read(i = 0) { const p = this.mode === 'duo' ? this.duo[i] : this.solo; return { x: p.x, y: p.y, a: p.a || p.ta, b: p.b || p.tb }; }
  clear() { for (const p of [this.solo, ...this.duo]) p.ta = p.tb = false; }
  label(i, a, b) { const p = this.mode === 'duo' ? this.duo[i] : this.solo; [[p.A, a], [p.B, b]].forEach(([n, v], k) => { if (v !== undefined && p.text[k] !== v) { p.text[k] = v; n.firstElementChild.textContent = v; } }); }
  /** boxes: what is on the ice, as [left, top, right, bottom] on the screen */
  fade(boxes, dt) {
    const all = this.pads(); if (!this.rects) this.rects = all.map((p) => [p.stick, p.A, p.B].map((n) => { const r = n.getBoundingClientRect(), k = 4; return [r.left - k, r.top - k, r.right + k, r.bottom + k]; }));
    all.forEach((p, i) => [p.stick, p.A, p.B].forEach((n, k) => { const r = this.rects[i][k], under = boxes.some((b) => b[0] < r[2] && b[2] > r[0] && b[1] < r[3] && b[3] > r[1]), was = p.ghost[k] > 0; p.ghost[k] = under ? BACK : Math.max(0, p.ghost[k] - dt); if (was !== p.ghost[k] > 0) n.classList.toggle('ghost', !was); }));
  }
}
