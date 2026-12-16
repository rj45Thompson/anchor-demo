// Body control: the camera screens, calibration, and the letter openers drawn in your hands.
import { H } from './core.js';
import { PoseCamera, explain } from './pose.js';
import { BodyTracker, Calibrator, measure, view, iso } from './body.js';

const TAU = Math.PI * 2;
const CUT_SPEED = 850, REST_SPEED = 380;

export function installBody(api) {
  const { $, hooks } = api;
  const video = $('cam');
  const cam = new PoseCamera(video);
  let tracker = new BodyTracker(), cal = null, ref = null, calInfo = null, wake = null, resumeGame = false;
  let source = null;   // where landmarks come from: the camera on this device, or a phone (link.js)

  const fitView = (cover) => {
    const asp = source.aspect, W = api.W;
    const k = cover ? Math.max(H, W / asp) : Math.min(H, W / asp);
    return { k, ox: (W - asp * k) / 2, oy: (H - k) / 2 };
  };
  const currentView = () => (ref ? view(ref, api.W) : fitView(false));

  async function awake() {
    try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && source) awake(); });

  function begin(src) {
    source = src;
    startCalibration(false);
    awake();
  }
  function startCalibration(midGame) {
    resumeGame = midGame;
    cal = new Calibrator(1.2); calInfo = null; ref = null;
    tracker = new BodyTracker();
    api.state = 'calib';
    api.show('calib');
  }
  function calibrated(r) {
    ref = r;
    hooks.sfx('ready');
    if (resumeGame && api.game && !api.game.over) { api.state = 'pause'; api.setPause(false); }
    else api.newGame('body');
  }

  async function useThisCamera() {
    const btn = $('cam-go'), err = $('cam-err');
    btn.disabled = true; err.textContent = 'Waking up the security camera...';
    // a propped phone wants the whole screen; browsers that cannot (iPhone) just stay as they are
    if (api.camKind === 'phone' && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    try {
      if (!(await cam.start())) return;
      err.textContent = '';
      begin(cam);
    } catch (e) {
      console.warn('camera:', e);
      err.textContent = explain(e);
    } finally { btn.disabled = false; }
  }

  $('cam-go').onclick = useThisCamera;
  $('cam-back').onclick = () => api.toTitle();
  $('calib-back').onclick = () => api.toTitle();
  $('calib-skip').onclick = () => {
    const lm = source?.lm;
    calibrated(lm && (lm[11].visibility ?? 1) > 0.3 && (lm[12].visibility ?? 1) > 0.3 ? measure(lm, source.aspect) : { cx: source.aspect / 2, cy: 0.45, arm: 0.26 });
  };
  $('recal').onclick = () => { api.game.paused = true; startCalibration(true); };

  hooks.onLeave = () => {
    source?.stop(); source = null; ref = null; cal = null;
    wake?.release?.().catch(() => {}); wake = null;
    api.onLeaveBody?.();
  };

  hooks.calibFrame = (dt, now) => {
    if (!source) return;
    const fdt = source.poll(now);
    if (!fdt || !cal) return;
    calInfo = cal.update(source.lm, source.aspect, fdt);
    if (calInfo.ref) { cal = null; calibrated(calInfo.ref); }
  };

  // Called every frame of a body game. Returns false while the player is out of shot, which holds the game still.
  hooks.bodyFrame = (game, dt, now) => {
    if (!source) return true;
    const fdt = source.poll(now);
    if (fdt) {
      const strokes = tracker.update(source.lm, source.aspect, currentView(), fdt);
      game.head.ok = tracker.head.ok;
      if (tracker.head.ok) { game.head.x = tracker.head.x; game.head.y = tracker.head.y; }
      if (tracker.lost < 0.9) for (const s of strokes) {
        const h = tracker.hands[s.id === 'hand0' ? 0 : 1];
        api.trailPoint(s.id, h.tx, h.ty, now);
        if (s.speed > CUT_SPEED) { hooks.sfx('swish', s.speed); game.swipeSegs(s.id, s.segs); }
        else if (s.speed < REST_SPEED) game.rest(s.id);
      }
    }
    return tracker.lost < 0.9;
  };

  hooks.drawBackdrop = (g, canvas) => {
    if (!source) return false;
    const px = canvas.height / H, v = api.state === 'calib' ? fitView(false) : currentView(), asp = source.aspect;
    g.fillStyle = '#141914'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.setTransform(px, 0, 0, px, 0, 0);
    if (source.video && source.video.readyState >= 2) {
      g.save();
      g.translate(v.ox + asp * v.k, v.oy); g.scale(-1, 1);
      g.drawImage(source.video, 0, 0, asp * v.k, v.k);
      g.restore();
      g.fillStyle = 'rgba(10,16,8,.28)'; g.fillRect(0, 0, api.W, H);
    } else {
      g.strokeStyle = 'rgba(241,228,189,.18)'; g.lineWidth = 6; g.strokeRect(v.ox, v.oy, asp * v.k, v.k);
    }
    g.restore();
    return true;
  };

  function skeleton(g, lm, v, color) {
    const at = (i) => { const [x, y] = iso(lm[i], source.aspect); return [x * v.k + v.ox, y * v.k + v.oy]; };
    g.strokeStyle = color; g.lineWidth = 7; g.lineCap = 'round';
    for (const [a, b] of [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]]) {
      if ((lm[a].visibility ?? 1) < 0.3 || (lm[b].visibility ?? 1) < 0.3) continue;
      const p = at(a), q = at(b);
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    }
    for (const i of [0, 15, 16]) {
      if ((lm[i].visibility ?? 1) < 0.3) continue;
      const p = at(i);
      g.beginPath(); g.arc(p[0], p[1], i ? 26 : 38, 0, TAU); g.stroke();
    }
  }

  function opener(g, h) {
    g.save();
    g.translate(h.wx, h.wy); g.rotate(Math.atan2(h.dy, h.dx));
    const L = Math.hypot(h.tx - h.wx, h.ty - h.wy);
    g.lineJoin = 'round'; g.strokeStyle = '#1a100e'; g.lineWidth = 6;
    g.fillStyle = '#dfe6ee';
    g.beginPath(); g.moveTo(46, -26); g.lineTo(L * 0.8, -22); g.lineTo(L, 0); g.lineTo(L * 0.8, 20); g.lineTo(46, 24); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(60, -14, L * 0.62, 9);
    if (api.gore.blood && api.game && api.game.killCount) {
      g.fillStyle = '#c8060f';
      g.beginPath(); g.moveTo(L * 0.6, 6); g.quadraticCurveTo(L * 0.8, -8, L, 0); g.lineTo(L * 0.8, 20); g.lineTo(L * 0.6, 22); g.closePath(); g.fill();
    }
    g.fillStyle = '#a70b12';
    g.beginPath(); g.rect(-34, -24, 80, 48); g.fill(); g.stroke();
    g.fillStyle = '#d4af37'; g.beginPath(); g.rect(34, -46, 22, 92); g.fill(); g.stroke();
    g.restore();
  }

  hooks.bodyDraw = (g, game, t) => {
    if (api.state === 'over') return;
    for (const h of tracker.hands) if (h) opener(g, h);
    if (tracker.head.ok) {
      const danger = game.staplers.length > 0;
      g.strokeStyle = danger ? `rgba(127,228,255,${0.75 + Math.sin(t * 12) * 0.25})` : 'rgba(127,228,255,.3)'; g.lineWidth = danger ? 10 : 6;
      g.beginPath(); g.arc(tracker.head.x, tracker.head.y, 92, 0, TAU); g.stroke();
      if (danger) {
        g.font = '400 40px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif'; g.textAlign = 'center';
        g.lineWidth = 7; g.strokeStyle = '#000'; g.fillStyle = '#7fe4ff';
        g.strokeText('YOUR HEAD', tracker.head.x, tracker.head.y + 142); g.fillText('YOUR HEAD', tracker.head.x, tracker.head.y + 142);
      }
    }
    if (tracker.lost >= 0.9 && api.state === 'play') {
      const W = api.W;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.fillStyle = '#f1e4bd';
      let size = Math.min(120, W / 7);
      g.font = `400 ${size}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`;
      g.fillText('WHERE DID YOU GO?', W / 2, 430);
      g.font = `700 ${Math.min(36, W / 22)}px "Courier New", monospace`;
      g.fillText('Step back into the picture.', W / 2, 500);
      g.fillText('Quiet quitting is paused.', W / 2, 548);
    }
  };

  hooks.calibDraw = (g, t) => {
    if (!source) return;
    const W = api.W, v = fitView(false);
    if (source.lm) skeleton(g, source.lm, v, calInfo?.up ? 'rgba(157,240,138,.9)' : 'rgba(255,210,63,.85)');
    const line1 = !calInfo || !calInfo.body ? 'STAND WHERE WE CAN SEE YOU' : !calInfo.hands ? 'STEP BACK. WE NEED YOUR HANDS' : !calInfo.up ? 'RAISE BOTH ARMS OVER YOUR HEAD' : 'HOLD IT. YES. SURRENDER.';
    const line2 = !calInfo || !calInfo.body ? 'head, shoulders and hands in the picture' : !calInfo.hands ? 'about two big steps from the camera' : !calInfo.up ? 'as if payroll just found you' : 'calibrating your murder radius...';
    g.fillStyle = 'rgba(8,4,2,.72)'; g.fillRect(0, 20, W, 150);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 72;
    g.font = `400 ${size}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`;
    const tw = g.measureText(line1).width;
    if (tw > W * 0.94) { size *= W * 0.94 / tw; g.font = `400 ${size}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`; }
    g.fillStyle = calInfo?.up ? '#9df08a' : '#ffd23f';
    g.fillText(line1, W / 2, 80);
    g.font = `700 ${Math.min(32, W / 24)}px "Courier New", monospace`; g.fillStyle = '#f1e4bd';
    g.fillText(line2, W / 2, 140);
    const p = calInfo ? calInfo.progress : 0;
    if (p > 0) {
      g.strokeStyle = '#9df08a'; g.lineWidth = 26; g.lineCap = 'round';
      g.beginPath(); g.arc(W / 2, H * 0.5, 150, -TAU / 4, -TAU / 4 + TAU * p); g.stroke();
    }
    g.textBaseline = 'alphabetic';
  };

  api.body = { begin, cam, get tracker() { return tracker; }, get source() { return source; }, get ref() { return ref; } };
  return api.body;
}
