// Camera play: the permission screen, a one-gesture calibration, and your arms as the blades.
import { PoseCamera, explain } from './pose.js';
import { Body, Calibrator, read } from './body.js';
import { CamTutor } from './camtutor.js';
import { isCircle } from './gesture.js';

const TAU = Math.PI * 2;
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];

export function install(api) {
  const { $, hooks } = api;
  const video = $('cam');
  let source = null, body = null, cal = null, wake = null, midGame = false;
  const trails = [[], []];
  let clock = 0;
  const cam = new PoseCamera(video);

  async function awake() {
    try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && source) awake(); });

  function calibrate(during) {
    midGame = during;
    cal = new Calibrator(1.1);
    api.state = 'calib'; api.show('calib');
  }
  function ready(result) {
    cal = null;
    body = new Body(result);
    if (midGame && api.game && api.game.phase !== 'dead') { api.state = 'pause'; api.setPause(false); }
    else api.newGame('camera');
  }

  $('cam-go').disabled = false;
  $('cam-go').onclick = async () => {
    const btn = $('cam-go'), err = $('cam-err');
    btn.disabled = true; err.textContent = 'Waiting for the camera and the microphone...';
    if (api.touchDevice && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    try {
      if (!(await cam.start())) return;
      // the microphone is asked for separately: saying no to it still leaves a game
      await api.mic.start();
      if (!cam.running) { api.mic.stop(); return; }   // the player left while the microphone question was open
      err.textContent = '';
      source = cam;
      awake();
      calibrate(false);
    } catch (e) {
      console.warn('camera:', e);
      err.textContent = explain(e);
    } finally { btn.disabled = false; }
  };
  $('calib-skip').onclick = () => ready(null);
  $('calib-back').onclick = () => api.toTitle();
  $('recal').onclick = () => { api.game.paused = true; api.audio.suspend(false); calibrate(true); };

  const tutor = new CamTutor(api, {
    source: () => source,
    picture: (g, x, y, w, h, a) => picture(g, x, y, w, h, a),
    async start() {
      if (api.touchDevice && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      try {
        if (!(await cam.start())) return 'The camera did not start.';
        await api.mic.start();
        if (!cam.running) { api.mic.stop(); return 'The camera was closed.'; }
        source = cam;
        awake();
        return null;
      } catch (e) {
        console.warn('camera:', e);
        return explain(e);
      }
    },
    play(result) {
      api.store.set('camtut', true);
      midGame = false;
      ready(result);
    },
    swipe() {
      hooks.leave();
      api.mic.stop();
      api.playSwipe();
    },
  });
  api.camTutor = tutor;

  hooks.leave = () => {
    tutor.close();
    cam.stop();
    source = null; body = null; cal = null;
    wake?.release?.().catch(() => {}); wake = null;
  };

  api.hold = () => api.mode === 'camera' && !!body && body.lost > 1;
  api.motion = () => (api.mode === 'camera' && body ? body.motion : null);

  hooks.frame = (dt, now) => {
    if (!source || (api.mode !== 'camera' && api.state !== 'calib' && api.state !== 'camtut')) return;
    const fdt = source.poll(now);
    if (!fdt) return;
    if (api.state === 'camtut') { tutor.frame(source, fdt); return; }
    if (api.state === 'calib' && cal) {
      const done = cal.update(read(source.lm, source.aspect), fdt);
      if (done) ready(done);
      return;
    }
    if (api.state !== 'play' || !body || !api.game) return;
    const { W, H } = api.size;
    const strokes = body.update(source.lm, source.aspect, fdt, W, H);
    // while it is DON'T MOVE or the sleeper is there, a fast arm is movement, not a weapon
    const armed = api.game.phase === 'fight' || api.game.phase === 'dark' || api.game.monsters.some((m) => m.state === 'opening');
    // a hand drawing a circle in the air throws the ring
    clock += fdt;
    for (let i = 0; i < 2; i++) {
      const t = trails[i], h = body.hands[i];
      if (h) t.push([h[0], h[1], clock]);
      while (t.length && clock - t[0][2] > 1.3) t.shift();
      if (armed && t.length > 9 && isCircle(t, Math.min(W, H) * 0.22) && api.throwRing()) trails[0].length = trails[1].length = 0;
    }
    if (armed) for (const s of strokes) api.stroke(s.a, s.b, 0.55);
  };

  function picture(g, x, y, w, h, alpha) {
    if (!source || video.readyState < 2) return;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x + w, y); g.scale(-1, 1);
    g.drawImage(video, 0, 0, w, h);
    g.restore();
    const lm = source.lm;
    if (!lm) return;
    const at = (i) => [x + (1 - lm[i].x) * w, y + lm[i].y * h];
    g.strokeStyle = 'rgba(150,10,14,.85)'; g.lineWidth = Math.max(1.5, w / 160); g.lineCap = 'round';
    g.beginPath();
    for (const [a, b] of BONES) {
      if ((lm[a].visibility ?? 1) < 0.3 || (lm[b].visibility ?? 1) < 0.3) continue;
      const p = at(a), q = at(b);
      g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
    }
    g.stroke();
  }

  hooks.hud = (g, W, H, u, T) => {
    if (api.state === 'camtut') { tutor.draw(g, W, H, u); return; }
    if (!source) return;
    const asp = source.aspect;
    if (api.state === 'calib' && cal) {
      g.fillStyle = 'rgba(0,0,0,.78)'; g.fillRect(0, 0, W, H);
      const h = Math.min(H * 0.6, W * 0.86 / asp), w = h * asp;
      picture(g, (W - w) / 2, (H - h) / 2, w, h, 0.55);
      if (cal.progress > 0) {
        g.strokeStyle = '#9d0a0d'; g.lineWidth = u * 1.6;
        g.beginPath(); g.arc(W / 2, H / 2, u * 22, -TAU / 4, -TAU / 4 + TAU * cal.progress); g.stroke();
      }
      const f = read(source.lm, asp);
      api.text(!f ? 'STAND WHERE IT CAN SEE YOU' : 'RAISE A HAND. HOLD IT THERE.', W / 2, H * 0.1, u * 7.5, '#d9cfb8', W * 0.92);
      api.text('head, shoulders and hands in the picture', W / 2, H * 0.1 + u * 7, u * 3.6, '#8d8472', W * 0.9);
      return;
    }
    if (api.mode !== 'camera' || !body || (api.state !== 'play' && api.state !== 'pause')) return;
    const h = Math.min(H * 0.2, W * 0.28 / asp), w = h * asp;
    picture(g, W - w - 8, H - h - 8, w, h, 0.45);
    if (api.state !== 'play') return;
    if (body.lost > 1) {
      g.fillStyle = 'rgba(0,0,0,.78)'; g.fillRect(0, 0, W, H);
      api.text('COME BACK', W / 2, H * 0.42, u * 12, '#9d0a0d', W * 0.9);
      api.text('it cannot find you. neither can I.', W / 2, H * 0.42 + u * 10, u * 4.2, '#d9cfb8', W * 0.9);
      return;
    }
    // where your hands are: two faint marks
    for (const p of body.hands) {
      if (!p) continue;
      g.strokeStyle = 'rgba(220,228,235,.55)'; g.lineWidth = u * 0.5;
      g.beginPath(); g.arc(p[0], p[1], u * 2.6, 0, TAU); g.stroke();
    }
  };

  api.cameraMode = { get body() { return body; }, get source() { return source; }, cam };
}
