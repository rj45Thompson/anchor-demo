// A small animation state machine on top of Actor. The graph is data (anim/graphs/*.json): states, transitions, blend times, notifies.
// Locomotion is a blend of the walk and run captures with ONE shared phase advanced by ground speed over stride length, so feet keep step from a crawl to a sprint.
// update(dt, input): input = {mode: 'idle'|'walk'|'block'|'jump'|'hurt', speed, back, t (seconds since take-off), flight (the arc's air time)}
const smooth = (x) => x * x * (3 - 2 * x);
function invSmooth(w) { let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (smooth(m) < w) lo = m; else hi = m; } return (lo + hi) / 2; }
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Machine {
  constructor(actor, graph, notify = () => {}) { this.a = actor; this.g = graph; this.notify = notify; this.state = null; this.phase = 0; this.age = 0; this.landLeft = 0; this.last = null; this.stepAt = 0;
    // M09 no twins: each actor has its own cadence (plus or minus 4 %) and starts its cycle at its own point
    const sd = actor.seed, h = (n) => { const x = Math.sin((sd + n) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    this.rate = sd === undefined ? 1 : 1 + 0.04 * (2 * h(1) - 1); this.phase0 = sd === undefined ? 0 : h(2); this.phase = this.phase0; }

  // which state the inputs ask for: the transition list in the graph, first match wins
  pick(inp) {
    if (this.landLeft > 0 && (inp.mode === 'idle' || inp.mode === 'walk')) return 'land';
    const when = {hurt: inp.mode === 'hurt', airborne: inp.mode === 'jump', block: inp.mode === 'block', moving: inp.mode === 'walk' && inp.speed > this.g.states.loco.idleBelow, still: true};
    for (const t of this.g.transitions) if (t.from === '*' && when[t.when]) return t.to;
    return 'idle';
  }

  enter(name) {
    const st = this.g.states[name], a = this.a;
    if (this.state === 'jump' && name !== 'jump' && name !== 'hurt') this.landLeft = this.g.states.land.dur;   // grounded: the knees take it
    this.state = name; this.age = 0; this.tr = {};
    if (st.type === 'clip') this.base = a.play(st.clip, {fade: st.blend});
    else if (st.type === 'arc') this.base = a.play(st.clip, {fade: st.blend, from: st.takeoff, speed: 0});
    else if (st.type === 'once') this.base = a.play(st.clip, {fade: st.blend, from: st.from, speed: (st.to - st.from) / st.dur});
    else if (st.type === 'blend') { const s = st.samples[0]; this.tr[s.clip] = this.base = a.play(s.clip, {fade: st.blend, speed: 0}); }
  }

  update(dt, inp) {
    if (this.landLeft > 0) this.landLeft = Math.max(0, this.landLeft - dt);
    const want = this.pick(inp);
    if (want !== this.state) this.enter(want);
    this.age += dt;
    const st = this.g.states[this.state], a = this.a;
    if (this.g.footLock !== false && a.footLock !== undefined) a.footLock = this.state === 'loco';   // M04: any game using the machine gets planted feet while it walks or runs
    if (st.type === 'arc') {
      const T = inp.flight || (2 * st.launch / st.gravity);
      this.base.t = st.takeoff + clamp(inp.t / Math.max(0.3, T), 0, 1) * (st.land - st.takeoff);
    } else if (st.type === 'blend') this.locomotion(st, dt, inp);
  }

  locomotion(st, dt, inp) {
    const a = this.a, [W, R] = st.samples, v = inp.speed;
    if (inp.back) {   // moving against the way you face: the backpedal clip at the rate that matches
      if (!this.tr.back) { this.tr = {}; this.tr.back = this.base = a.play(st.backClip, {fade: st.blend, speed: 0}); this.phase = 0; }
      this.phase = (this.phase + v / (st.backSpeed * st.backDuration) * dt) % 1; this.base.t = this.phase * st.backDuration; return;
    }
    if (this.tr.back) { this.tr = {}; this.tr[W.clip] = this.base = a.play(W.clip, {fade: st.blend, speed: 0}); }
    const w = clamp((v - W.speed) / (R.speed - W.speed), 0, 1);   // 0 = walk, 1 = run
    const stride = ((1 - w) * W.speed * W.duration + w * R.speed * R.duration) * (globalThis.__strideK || st.strideScale || 1);
    this.phase = (this.phase + Math.max(0.15, v) / stride * dt * this.rate) % 1;
    if (this.age < st.settle) { for (const k of Object.values(this.tr)) k.t = this.phase * k.clip.duration; return; }   // the entry fade finishes first
    const live = (name) => a.tracks.find((k) => k.clip.name === name);
    const need = [[W.clip, 1 - w], [R.clip, w]].filter(([, wt]) => wt > 0.001 || this.tr[W.clip] === undefined);
    for (const [name] of need) { let k = live(name); if (!k) { k = a.play(name, {fade: 1, speed: 0, cross: true}); k.age = 0; } this.tr[name] = k; }
    for (const name of [W.clip, R.clip]) if (!need.some((n) => n[0] === name)) { const k = live(name); if (k && a.tracks.length > 1) a.tracks.splice(a.tracks.indexOf(k), 1); delete this.tr[name]; }
    const tracks = a.tracks;
    if (tracks.length >= 2) {   // [base, top]: the top one carries the blend weight
      const top = tracks[tracks.length - 1], wt = top.clip.name === R.clip ? w : 1 - w;
      top.fade = 1; top.age = invSmooth(clamp(wt, 0, 0.999));
    }
    for (const k of tracks) if (k.clip.name === W.clip) k.t = this.phase * W.duration; else if (k.clip.name === R.clip) k.t = this.phase * R.duration;
  }
}
