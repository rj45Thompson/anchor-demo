// The camera setup, step by step: allow it, prop the phone, get framed, then try a cut and try holding still, with the
// game saying when it saw you. Shown the first time someone picks camera, and from the menu any time after.
import { read, Body } from './body.js';

const TAU = Math.PI * 2;
const STEPS = {
  allow: { head: 'TURN ON THE CAMERA', line: 'Tap Allow when your phone asks. The picture never leaves it.', go: 'Turn it on' },
  prop: { head: 'PROP YOUR PHONE', line: 'Lean it on something at chest height. Stand two big steps back.', go: 'Done', pic: 'ui/tut-prop.webp' },
  frame: { head: 'STEP INTO THE PICTURE', live: true },
  cut: { head: 'NOW CUT', line: 'Swing your arm across you. Fast.', live: true },
  still: { head: 'NOW DON\u2019T MOVE', line: 'Freeze until the ring fills.', live: true },
  ready: { head: 'YOU\u2019RE SET', line: 'Cut what comes. When it says don\u2019t move, don\u2019t.', go: 'Play', live: true },
};
const ORDER = Object.keys(STEPS);

// where the player is in the picture, in words they can act on
export function framing(f, asp) {
  if (!f) return { ok: false, say: 'I CAN\u2019T SEE YOU' };
  if (f.sw > 0.34) return { ok: false, say: 'STEP BACK' };
  if (f.sw < 0.085) return { ok: false, say: 'COME CLOSER' };
  const x = f.cx / asp;
  if (x < 0.27) return { ok: false, say: 'MOVE RIGHT' };
  if (x > 0.73) return { ok: false, say: 'MOVE LEFT' };
  if (!f.head || f.head[1] < 0.02) return { ok: false, say: 'I CAN\u2019T SEE YOUR HEAD' };
  if (f.cy > 0.9) return { ok: false, say: 'TILT THE PHONE DOWN' };
  return { ok: true, say: 'THAT\u2019S IT. STAY THERE' };
}

export class CamTutor {
  constructor(api, hooks) {
    this.api = api; this.hooks = hooks;      // hooks: { start(), source(), play(cal), swipe(), picture(g,x,y,w,h,a) }
    this.step = null; this.t = 0; this.k = 0; this.good = 0; this.say = ''; this.sws = []; this.body = null; this.idle = 0;
    const $ = api.$;
    $('tut-go').onclick = () => this.go();
    $('tut-swipe').onclick = () => { this.close(); hooks.swipe(); };
    $('tut-back').onclick = () => { this.close(); api.toTitle(); };
  }

  open() { this.api.state = 'camtut'; this.api.show('tut'); this.sws = []; this.enter(this.hooks.source() ? 'prop' : 'allow'); }
  close() { this.step = null; }

  enter(name) {
    this.step = name; this.t = 0; this.k = 0; this.good = 0; this.idle = 0; this.say = '';
    const s = STEPS[name], $ = this.api.$;
    $('tut').classList.toggle('live', !!s.live);
    $('tut-num').textContent = (ORDER.indexOf(name) + 1) + ' / ' + ORDER.length;
    $('tut-head').textContent = s.head;
    $('tut-line').textContent = s.line || '';
    $('tut-go').hidden = !s.go;
    $('tut-go').textContent = s.go || '';
    $('tut-go').disabled = false;
    const pic = $('tut-pic');
    pic.hidden = !s.pic;
    if (s.pic) pic.src = s.pic;
    if (name === 'cut' || name === 'still') this.body = new Body(this.cal());
  }

  cal() {
    if (!this.sws.length) return null;
    const s = [...this.sws].sort((a, b) => a - b);
    return { sw: s[s.length >> 1] };
  }

  async go() {
    const $ = this.api.$;
    if (this.step === 'allow') {
      $('tut-go').disabled = true;
      $('tut-line').textContent = 'Waiting for the camera...';
      const err = await this.hooks.start();
      if (this.step !== 'allow') return;
      if (err) { $('tut-line').textContent = err; $('tut-go').disabled = false; $('tut-go').textContent = 'Try again'; }
      else this.enter('prop');
    } else if (this.step === 'prop') this.enter('frame');
    else if (this.step === 'ready') { const c = this.cal(); this.close(); this.hooks.play(c); }
  }

  done(next) {
    this.api.audio.sfx('cut');
    navigator.vibrate?.(60);
    this.good = 0.9; this.next = next;
  }

  frame(source, dt) {
    if (!this.step || !source || !STEPS[this.step].live || !dt) return;
    this.t += dt;
    if (this.good > 0) { if ((this.good -= dt) <= 0) this.enter(this.next); return; }
    const f = read(source.lm, source.aspect);
    const { W, H } = this.api.size;
    if (this.step === 'frame') {
      const r = framing(f, source.aspect);
      this.say = r.say;
      this.k = Math.max(0, Math.min(1, this.k + (r.ok ? dt / 1.3 : -dt)));
      if (r.ok) this.sws.push(f.sw);
      if (this.k >= 1) this.done('cut');
    } else if (this.step === 'cut') {
      const strokes = this.body.update(source.lm, source.aspect, dt, W, H);
      this.say = f ? 'SWING' : 'I CAN\u2019T SEE YOU';
      if (strokes.length && this.t > 0.8) { this.k = 1; this.say = 'SAW THAT'; for (const s of strokes) this.api.lens.blade(s.a, s.b); this.done('still'); }
    } else if (this.step === 'still') {
      this.body.update(source.lm, source.aspect, dt, W, H);
      if (!f) { this.say = 'I CAN\u2019T SEE YOU'; this.k = 0; }
      else if (this.t < 1.2) this.say = 'GET READY';
      else if (this.body.motion > 0.34) { this.say = 'YOU MOVED. AGAIN'; this.k = 0; }
      else { this.say = 'HOLD IT'; this.k = Math.min(1, this.k + dt / 2.6); if (this.k >= 1) { this.say = 'PERFECT'; this.done('ready'); } }
    }
    this.idle += dt;
  }

  draw(g, W, H, u) {
    if (!this.step) return;
    const s = STEPS[this.step];
    g.fillStyle = 'rgba(0,0,0,.82)'; g.fillRect(0, 0, W, H);
    if (!s.live) return;
    const src = this.hooks.source();
    if (!src) return;
    const asp = src.aspect, land = W > H, h = Math.min(H * (land ? 0.53 : 0.4), W * 0.8 / asp), w = h * asp, x = (W - w) / 2, y = H * (land ? 0.265 : 0.27);
    this.hooks.picture(g, x, y, w, h, 0.85);
    const okay = this.good > 0 || this.say.startsWith('THAT') || this.say === 'HOLD IT' || this.step === 'ready';
    g.strokeStyle = okay ? '#7fae7a' : '#9d0a0d'; g.lineWidth = Math.max(3, u * 0.9);
    g.strokeRect(x, y, w, h);
    if (this.step !== 'ready') {
      if (this.k > 0) { g.beginPath(); g.lineWidth = u * 1.8; g.arc(W / 2, y + h / 2, h * 0.3, -TAU / 4, -TAU / 4 + TAU * this.k); g.stroke(); }
      this.api.text(this.say, W / 2, y + h - u * 4, u * 9.5, okay ? '#a8d8a2' : '#d9cfb8', w * 0.96);
    }
    if (this.idle > 14 && this.step !== 'ready') this.api.text('not working? more light, or use swipe', W / 2, y + u * 6, u * 4.2, '#d9cfb8', w * 0.96);
  }
}
