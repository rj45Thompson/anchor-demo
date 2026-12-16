// Camera play: the permission screen, the three-point calibration, and your hand as the gun.
import { PoseCamera, explain } from './pose.js';
import { Gun, Calibrator, Fear, read, SPOTS, DEFAULT_CAL } from './gun.js';

const TAU = Math.PI * 2;
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];

export function install(api) {
  const { $, hooks } = api;
  const video = $('cam');
  let source = null, gun = null, cal = null, fear = new Fear(), wake = null, midGame = false;
  let flash = 0, flinchT = 0;
  const cam = new PoseCamera(video);

  async function awake() {
    try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && source) awake(); });

  function calibrate(during) {
    midGame = during;
    cal = new Calibrator(1.0);
    api.state = 'calib'; api.show('calib');
  }
  function ready(result) {
    cal = null;
    gun = new Gun(result || DEFAULT_CAL);
    api.audio.sfx('reload');
    if (midGame && api.game && api.game.phase !== 'dead') { api.state = 'pause'; api.setPause(false); }
    else { fear = new Fear(); api.newGame('camera'); }
  }

  $('cam-go').disabled = false;
  $('cam-err').textContent = '';
  $('cam-go').onclick = async () => {
    const btn = $('cam-go'), err = $('cam-err');
    btn.disabled = true; err.textContent = 'Waking up the security camera...';
    if (api.touchDevice && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    try {
      if (!(await cam.start())) return;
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

  hooks.leave = () => {
    cam.stop();
    source = null; gun = null; cal = null;
    wake?.release?.().catch(() => {}); wake = null;
  };

  api.onScare = () => fear.scare();
  api.fearLine = () => (api.mode === 'camera' ? (fear.flinches ? `You flinched ${fear.flinches} time${fear.flinches === 1 ? '' : 's'}. HR has been notified.` : 'You never flinched. HR finds this concerning.') : 'No camera, no witnesses.');
  api.hold = () => api.mode === 'camera' && !!gun && gun.lost > 1;

  hooks.frame = (dt, now) => {
    if (!source || api.mode !== 'camera' && api.state !== 'calib') return;
    if (flash > 0) flash -= dt;
    if (flinchT > 0) flinchT -= dt;
    const fdt = source.poll(now);
    if (!fdt) return;
    if (api.state === 'calib' && cal) {
      const done = cal.update(read(source.lm, source.aspect, null), fdt);
      if (done) ready(done);
      return;
    }
    if (api.state !== 'play' || !gun || !api.game) return;
    const out = gun.update(source.lm, source.aspect, fdt);
    api.game.setDodge(gun.dodge);
    if (fear.update(gun.motion, fdt)) { flinchT = 1.6; api.audio.setFear(fear.level); }
    if (out.reload) api.game.reload();
    if (out.fire) {
      const { W, H } = api.size;
      api.fireAt(out.fire.x * W, out.fire.y * H, 1.7);
      flash = 0.14;
    }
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
    g.strokeStyle = 'rgba(196,20,27,.85)'; g.lineWidth = Math.max(1.5, w / 160); g.lineCap = 'round';
    g.beginPath();
    for (const [a, b] of BONES) {
      if ((lm[a].visibility ?? 1) < 0.3 || (lm[b].visibility ?? 1) < 0.3) continue;
      const p = at(a), q = at(b);
      g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
    }
    g.stroke();
  }

  function text(g, s, x, y, size, color, max) {
    g.textAlign = 'center';
    g.font = `400 ${size}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`;
    const w = g.measureText(s).width;
    if (w > max) g.font = `400 ${size * max / w}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`;
    g.lineJoin = 'round'; g.lineWidth = size * 0.16; g.strokeStyle = 'rgba(0,0,0,.85)'; g.fillStyle = color;
    g.strokeText(s, x, y); g.fillText(s, x, y);
  }

  hooks.hud = (g, W, H, u, T) => {
    if (!source) return;
    const asp = source.aspect;
    if (api.state === 'calib' && cal) {
      g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(0, 0, W, H);
      const h = Math.min(H * 0.6, W * 0.8 / asp), w = h * asp;
      picture(g, (W - w) / 2, (H - h) / 2, w, h, 0.55);
      const spot = SPOTS[Math.min(cal.i, 2)], x = spot.x * W, y = spot.y * H, r = u * 7;
      g.strokeStyle = '#c4141b'; g.lineWidth = u * 0.8;
      g.beginPath(); g.arc(x, y, r * (1 + Math.sin(T * 4) * 0.06), 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(x - r * 1.4, y); g.lineTo(x - r * 0.4, y); g.moveTo(x + r * 0.4, y); g.lineTo(x + r * 1.4, y);
      g.moveTo(x, y - r * 1.4); g.lineTo(x, y - r * 0.4); g.moveTo(x, y + r * 0.4); g.lineTo(x, y + r * 1.4); g.stroke();
      if (cal.progress > 0) {
        g.strokeStyle = '#7fae7a'; g.lineWidth = u * 1.6;
        g.beginPath(); g.arc(x, y, r * 1.25, -TAU / 4, -TAU / 4 + TAU * cal.progress); g.stroke();
      }
      const f = read(source.lm, asp, null);
      const line = !f ? 'STAND WHERE IT CAN SEE YOU' : !f.grip || f.grip[1] > 1.35 ? 'RAISE YOUR GUN HAND' : spot.say;
      text(g, line, W / 2, H * 0.1, u * 8, '#d9cfb8', W * 0.92);
      text(g, 'point with your arm out, and hold still', W / 2, H * 0.1 + u * 7, u * 4, '#8d8472', W * 0.9);
      return;
    }
    if (api.mode !== 'camera' || !gun || (api.state !== 'play' && api.state !== 'pause')) return;
    const h = Math.min(H * 0.22, W * 0.3 / asp), w = h * asp;
    picture(g, W - w - 8, H - h - 8, w, h, 0.5);
    // how scared you are
    const fw = w, fx = W - fw - 8, fy = H - h - 8 - u * 2.4;
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(fx, fy, fw, u * 1.4);
    g.fillStyle = '#c4141b'; g.fillRect(fx, fy, fw * fear.level, u * 1.4);
    g.textAlign = 'right'; g.font = `400 ${u * 2.6}px Impact, sans-serif`; g.fillStyle = '#8d8472'; g.fillText('FEAR', W - 8, fy - u * 0.7);
    if (flinchT > 0 && api.state === 'play') text(g, 'YOU FLINCHED', W / 2, H * 0.88, u * 4.6, '#8d8472', W * 0.6);
    if (api.state !== 'play') return;
    if (gun.lost > 1) {
      g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(0, 0, W, H);
      text(g, 'THEY CAN SEE YOU.', W / 2, H * 0.42, u * 11, '#c4141b', W * 0.9);
      text(g, "I can't. Step back into the picture.", W / 2, H * 0.42 + u * 10, u * 4.6, '#d9cfb8', W * 0.9);
      return;
    }
    if (gun.aim) {
      const x = gun.aim.x * W, y = gun.aim.y * H, r = u * (4.6 + (flash > 0 ? 2.5 : 0));
      g.save();
      g.translate(x, y);
      for (const [width, color] of [[u * 1.3, 'rgba(0,0,0,.6)'], [u * 0.6, game().ammo ? '#ff3b30' : '#8d8472']]) {
        g.strokeStyle = color; g.lineWidth = width;
        g.beginPath(); g.arc(0, 0, r, 0, TAU);
        for (let k = 0; k < 4; k++) { const a = k * TAU / 4; g.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); g.lineTo(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5); }
        g.stroke();
      }
      g.restore();
    } else {
      text(g, 'RAISE YOUR HAND TO AIM', W / 2, H * 0.8, u * 4.6, '#d9cfb8', W * 0.7);
    }
  };
  const game = () => api.game || { ammo: 1 };

  api.cameraMode = { get gun() { return gun; }, get source() { return source; }, get fear() { return fear; }, cam };
}
