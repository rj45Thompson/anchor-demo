// Close-up boxing super, grey-box. start(player, foe, options) -> Promise<{hits,damage,taken,winner,throw,bonus,chain}>
// Timing comes from the AUDIO clock (AudioContext.currentTime), never from frames. The picture may run slow; input is read at once.
import * as R from './rules.js';
const W = 844, H = 390, BEAT = R.CFG.beat;
const BTN = []; // round thumb buttons at the outer edges: right = punch grid (columns STRAIGHT HOOK BODY, rows lead / rear), left = hold POWER / RECOVER
['L', 'R'].forEach((hand, row) => R.TYPES.forEach((type, col) => BTN.push({kind: 'punch', type, hand, num: R.NUMBER[type][hand], cx: 636 + col * 78, cy: 258 + row * 84, r: 36})));
BTN.push({kind: 'mode', mode: 'POWER', cx: 62, cy: 236, r: 46, label: 'POWER'}, {kind: 'mode', mode: 'RECOVER', cx: 62, cy: 336, r: 42, label: 'RECOVER'});
const POSE = {NEUTRAL: {gl: [-60, -30, 60, -30], el: [-70, 20, 70, 20]}, HIGH: {gl: [-30, -92, 30, -92], el: [-52, -10, 52, -10]}, BODY: {gl: [-48, 26, 48, 26], el: [-64, 34, 64, 34]}, PARRY: {gl: [-20, -40, 96, -22], el: [-60, 4, 70, 0]}};
const OPEN = {HIGH: {x: 422, y: 292}, BODY: {x: 422, y: 118}, PARRY: {x: 330, y: 190}};   // where he is open for each guard (the ring closes there)
const WORD = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'];
const lerp = (a, b, k) => a + (b - a) * k;

export async function start(player = {}, foe = {}, o = {}) {
  const cv = o.canvas || document.querySelector('canvas'); const g = cv.getContext('2d');
  const ac = o.audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {});
  const d = R.newDuel({seed: o.seed || (Math.random() * 1e9) | 0, level: o.level ?? 0.4, hp: player.hp ?? 40});
  const base = o.audioBase || new URL('./audio/', import.meta.url).href;
  const bufs = {}; await Promise.all(['heart.mp3', 'piano.mp3', 'brass_low.mp3', 'drums.mp3', 'str1.mp3', 'str2.mp3', 'str3.mp3', 'brass_full.mp3', 'end_hit.mp3', 'sting_blocked.mp3', 'sting_countered.mp3', 'sting_last_chance.mp3', 'impact_big.mp3', 'impact_glance.mp3', 'counter_crunch.mp3', 'heartbeat.mp3', 'slowdown.mp3', 'snapback.mp3', 'breath_in.mp3'].map(async (f) => { try { bufs[f.replace(/\.\w+$/, '')] = await ac.decodeAudioData(await (await fetch(base + f)).arrayBuffer()); } catch (e) { console.warn('audio ' + f, e.message); } }));
  const t0 = ac.currentTime + 0.6;
  let target = t0 + 4 * BEAT, slotOpen = false, held = {}, fx = [], flash = 0, shake = 0, tScale = 1, tScaleTo = 1, log = [], doneAt = 0, lastEv = null, cur = null, pending = null, now = () => ac.currentTime;
  const click = (when, f, len = 0.05, v = 0.15) => { const os = ac.createOscillator(), gn = ac.createGain(); os.frequency.value = f; os.connect(gn); gn.connect(ac.destination); gn.gain.setValueAtTime(v, when); gn.gain.exponentialRampToValueAtTime(0.001, when + len); os.start(when); os.stop(when + len + 0.01); };
  const stems = {}, master = ac.createGain(); master.connect(ac.destination);
  for (const n of ['heart', 'piano', 'brass_low', 'drums', 'str1', 'str2', 'str3', 'brass_full']) if (bufs[n]) { const src = ac.createBufferSource(), gn = ac.createGain(); src.buffer = bufs[n]; src.loop = true; src.loopStart = 5.7143; src.loopEnd = 11.4286; gn.gain.value = ['heart', 'piano', 'brass_low'].includes(n) ? 0.8 : 0; src.connect(gn); gn.connect(master); src.start(t0); stems[n] = {src, gn}; }
  if (!Object.keys(stems).length) for (let k = 0; k < 60; k++) click(t0 + k * BEAT, k % 2 ? 330 : 110, 0.06, k % 2 ? 0.05 : 0.12);   // fallback metronome
  const tier = (n, v = 0.8) => { const s = stems[n]; if (s) { s.gn.gain.cancelScheduledValues(ac.currentTime); s.gn.gain.setTargetAtTime(v, ac.currentTime, 0.25); } };
  const cue = (name, v = 1, f = 120) => { const b = bufs[name]; if (!b) return click(ac.currentTime, f, 0.1, 0.3); const src = ac.createBufferSource(), gn = ac.createGain(); src.buffer = b; gn.gain.value = v; src.connect(gn); gn.connect(ac.destination); src.start(); };
  let verdictAt = -9, verdictTxt = '', verdictCol = '#fff', cleanHits = 0, punchAt = -9, punchV = null, stance = 0, camK = 0;
  const sweet = () => 0.2 + 0.6 * ((Math.sin(d.slot * 12.9898 + d.cur?.guard?.length) + 1) / 2);
  const startSlotIfDue = () => { if (!d.done && !d.cur && now() >= target - R.CFG.tellLead) { R.startSlot(d); cur = d.cur; cur.sweet = sweet(); slotOpen = true; } };
  const modeNow = () => held.POWER ? 'POWER' : held.RECOVER ? 'RECOVER' : null;
  function punch(type, hand) {
    if (!slotOpen || d.done) return;
    const t = now(); if (t < target - 0.4) return;
    resolve({type, hand, err: Math.abs(t - target), mode: modeNow()}, t);
  }
  function resolve(p, t) {
    slotOpen = false; const ev = R.throwPunch(d, p); lastEv = ev; punchAt = t; punchV = ev.verdict; ev.hand = p.hand; log.push(ev);
    const spacing = (ev.mode === 'POWER' ? 4 : ev.mode === 'RECOVER' ? 2 : 3) * BEAT;
    target += spacing; cur = null;
    const ft = t;
    if (ev.verdict === 'WIN') { fx.push({kind: 'splash', t: ft, n: 28}); tScale = 0.12; tScaleTo = 1; flash = 1; shake = 6; cue('impact_big', 1, 90); tier('drums'); cleanHits++; if (cleanHits <= 3) tier('str' + cleanHits); }
    else if (ev.verdict === 'GLANCE') { fx.push({kind: 'splash', t: ft, n: 8}); shake = 2; cue('impact_glance', 0.9, 160); }
    else if (ev.verdict === 'STOP') { shake = 3; cue('sting_blocked', 0.7, 220); }
    if (ev.counter) { shake = 12; flash = -1; cue('counter_crunch', 1, 70); cue('sting_countered', 0.7); }
    if (ev.bonusOpen) tier('brass_full', 0.9);
    if (ev.lastChance) cue('sting_last_chance', 0.8);
    if (d.done) { doneAt = t + 1.1; cue('end_hit', 0.9); for (const n in stems) stems[n].gn.gain.setTargetAtTime(0, ac.currentTime + 0.1, 0.15); setTimeout(() => { for (const n in stems) try { stems[n].src.stop(); } catch (_) {} }, 1500); }
  }
  // input: hit-test the canvas buttons; every pointer is tracked so both thumbs work
  const ptr = new Map();
  const toLocal = (e) => { const r = cv.getBoundingClientRect(); const s = Math.min(r.width / W, r.height / H); return {x: (e.clientX - r.left - (r.width - W * s) / 2) / s, y: (e.clientY - r.top - (r.height - H * s) / 2) / s}; };
  const hit = (p) => BTN.find((b) => Math.hypot(p.x - b.cx, p.y - b.cy) <= b.r + 8);
  const down = (e) => { const b = hit(toLocal(e)); if (!b) return; ptr.set(e.pointerId, b); try { cv.setPointerCapture(e.pointerId); } catch (_) {} if (b.kind === 'mode') held[b.mode] = true; else { b.down = 1; punch(b.type, b.hand); } e.preventDefault(); };
  const up = (e) => { const b = ptr.get(e.pointerId); if (!b) return; ptr.delete(e.pointerId); if (b.kind === 'mode') held[b.mode] = false; b.down = 0; };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const keys = {q: 'POWER', w: 'RECOVER'}; const kd = (e) => { if (keys[e.key]) held[keys[e.key]] = true; const b = BTN.find((x) => x.kind === 'punch' && String(x.num) === e.key); if (b) punch(b.type, b.hand); };
  const ku = (e) => { if (keys[e.key]) held[keys[e.key]] = false; }; addEventListener('keydown', kd); addEventListener('keyup', ku);
  // test driver: o.auto = 'reader' | 'guesser' taps by the same path as a thumb would
  const auto = o.auto; let autoPlanned = -1;
  function autoTick() {
    if (!auto || !slotOpen || autoPlanned === d.slot) return; const t = now();
    const wantAt = target + (Math.random() - 0.5) * 0.08;
    if (t < target - R.CFG.tellLead + 0.3 && !(cur && cur.fake)) return;
    if (t < target - 0.15 && cur && cur.fake) return;
    autoPlanned = d.slot;
    if (auto === 'demo') { const mode = ['RECOVER', null, 'POWER'][Math.min(2, d.slot)]; held.RECOVER = mode === 'RECOVER'; held.POWER = mode === 'POWER'; }
    const stopper = {BODY: 'BODY', PARRY: 'STRAIGHT', HIGH: 'HOOK'};
    const type = auto === 'demo' ? (d.slot === 1 ? stopper[cur.guard] : R.COUNTER_OF[cur.guard]) : auto === 'reader' ? R.COUNTER_OF[cur.guard] : R.TYPES[(Math.random() * 3) | 0], hand = Math.random() < 0.5 ? 'L' : 'R';
    setTimeout(() => punch(type, hand), Math.max(0, (wantAt - t) * 1000));
  }
  let last = performance.now(), anim = 0;
  return new Promise((resolveP) => {
    function frame() {
      const rt = performance.now(), dt = Math.min(0.1, (rt - last) / 1000); last = rt;
      tScale = lerp(tScale, tScaleTo, Math.min(1, dt * 3)); anim += dt * tScale; shake *= 0.9; flash *= 0.9;
      startSlotIfDue(); autoTick();
      const t = now();
      if (slotOpen && t > target + 0.3) resolve({type: null, err: 9}, t);   // no punch thrown: a whiff
      draw(t);
      if (d.done && t > doneAt) { removeEventListener('keydown', kd); removeEventListener('keyup', ku); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); const s = R.summarize(d); return resolveP(s); }
      requestAnimationFrame(frame);
    }
    frame();
  });
  function draw(t) {
    const pa = t - punchAt;
    if (punchAt > verdictAt && lastEv) { verdictAt = punchAt; const v = lastEv.verdict; verdictTxt = lastEv.counter && v !== 'WIN' ? 'COUNTERED!' : v === 'WIN' ? 'CLEAN!' : v === 'STOP' ? 'BLOCKED!' : v === 'GLANCE' ? 'GLANCING' : 'MISSED!'; verdictCol = v === 'WIN' ? '#8f8' : v === 'GLANCE' ? '#dd8' : '#f77'; if (lastEv.counter && v === 'WIN') verdictTxt = 'CLEAN! (he answers)'; }
    const dive = Math.max(0, Math.min(1, (t - (t0 - 0.6)) / 1.2)), ez = dive * dive * (3 - 2 * dive);
    const zoom = (0.9 + 0.1 * ez) * (1 + (punchV === 'WIN' && pa < 1.4 ? 0.1 * Math.sin(Math.min(1, pa / 0.4) * 1.57) * (pa < 0.9 ? 1 : Math.max(0, 1 - (pa - 0.9) / 0.5)) : 0));   // field of view narrows on a clean hit
    stance += ((held.POWER ? 1 : held.RECOVER ? -1 : 0) - stance) * 0.2;
    g.save(); g.clearRect(0, 0, W, H); g.fillStyle = '#10141c'; g.fillRect(0, 0, W, H);
    g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    g.save(); g.translate(W / 2, H * 0.55); g.scale(zoom, zoom); g.translate(-W / 2, -H * 0.55 + stance * 10);
    g.strokeStyle = 'rgba(160,190,220,.25)'; g.lineWidth = 1; for (let i = 0; i < 40; i++) { const x = (i * 97 + anim * 300) % W, y = (i * 53 + anim * 700) % H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 14); g.stroke(); }
    // foe, big: head and chest fill about 70% of the height. Pose follows the tell.
    let pose = 'NEUTRAL', k = 0;
    if (cur) { const dt = target - t, tl = cur.tellLead || R.CFG.tellLead; const fixed = cur.fake && dt < tl - 0.15; pose = fixed ? cur.guard : cur.shows; k = Math.min(1, Math.max(0, 1 - dt / tl) * 2.2); if (dt < -0.05) k = 1; }
    const flinch = punchV === 'WIN' && pa < 0.8 ? Math.sin(Math.min(1, pa / 0.8) * 3.14) * 22 : 0, Pz = POSE[pose], N = POSE.NEUTRAL, S = 1.75;
    g.save(); g.translate(422 + flinch, 118); g.scale(S, S);
    g.fillStyle = '#3a4250'; g.fillRect(-62, 20, 124, 160); g.beginPath(); g.arc(0, -4, 34, 0, 7); g.fill();
    g.strokeStyle = '#3a4250'; g.lineWidth = 16; g.lineCap = 'round';
    for (let sd = 0; sd < 2; sd++) { const ex = lerp(N.el[sd * 2], Pz.el[sd * 2], k), ey = 50 + lerp(N.el[sd * 2 + 1], Pz.el[sd * 2 + 1], k), gx = lerp(N.gl[sd * 2], Pz.gl[sd * 2], k), gy = 50 + lerp(N.gl[sd * 2 + 1], Pz.gl[sd * 2 + 1], k); g.beginPath(); g.moveTo(sd ? 56 : -56, 40); g.lineTo(ex, ey); g.lineTo(gx, gy); g.stroke(); g.fillStyle = '#8a1e1e'; g.beginPath(); g.arc(gx, gy, 20, 0, 7); g.fill(); }
    g.restore();
    // my glove starts big at the lower edge and drives INTO the centre of the screen along my arm
    const ext = pa < 0.16 ? pa / 0.16 : punchV === 'WIN' ? 1 : punchV === 'STOP' ? Math.max(0, 1 - (pa - 0.16) / 0.12) * 0.7 : Math.max(0, 1 - (pa - 0.16) / 0.3);
    const e1 = punchAt > 0 ? Math.max(0, Math.min(1, ext)) : 0, side = lastEv && lastEv.hand === 'R' ? 1 : 0, tgt = (lastEv && OPEN[lastEv.guard]) || {x: 422, y: 190};
    const sx = side ? 560 : 290, sy = 430 + stance * 26, gx = lerp(sx, tgt.x, e1), gy = lerp(sy, tgt.y, e1), gr = lerp(104, 40, e1) + 8 * stance;
    g.fillStyle = '#242b36'; g.beginPath(); g.moveTo(sx - 80, H + 20); g.lineTo(sx + 80, H + 20); g.lineTo(gx + gr * 0.5, gy); g.lineTo(gx - gr * 0.5, gy); g.fill();
    g.fillStyle = '#b02a2a'; g.beginPath(); g.arc(gx, gy, gr, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(gx - gr * 0.3, gy - gr * 0.3, gr * 0.35, 0, 7); g.fill();
    const rk = Math.max(0, -stance);   // RECOVER: the other hand comes up to guard
    g.fillStyle = '#8c2222'; g.beginPath(); g.arc(lerp(side ? 250 : 600, side ? 330 : 520, rk), lerp(470, 330, rk), lerp(90, 70, rk), 0, 7); g.fill();
    if (punchV === 'STOP' && pa < 0.3) { g.strokeStyle = '#ccd'; g.lineWidth = 5; g.beginPath(); g.arc(gx + 20, gy - 20, 26 + pa * 140, 0, 7); g.stroke(); }
    if (punchV === 'WIN' && pa < 1.8) { const sp = pa < 0.7 ? pa * 0.15 : 0.105 + (pa - 0.7), kk = Math.min(1, sp * 1.1); g.fillStyle = `rgba(210,235,255,${1 - kk})`; for (let i = 0; i < 30; i++) { const an = i / 30 * 6.28 - 0.6, rr = kk * 190 + 20; g.fillRect(tgt.x + Math.cos(an) * rr, tgt.y + Math.sin(an) * rr * 0.6, 4, 12); } }
    g.restore();
    if (flash < -0.05) { g.fillStyle = `rgba(200,30,30,${-flash * 0.5})`; g.fillRect(0, 0, W, H); }
    // ---- interface, never scaled by the camera ----
    // the beat where the eyes are: a ring that closes on the open place, and the count spoken (shown) large
    if (cur && slotOpen) { const dt = target - t, tl = cur.tellLead || R.CFG.tellLead; const sp = OPEN[cur.fake && dt < tl - 0.15 ? cur.guard : cur.shows]; const kk = Math.max(0, Math.min(1, 1 - dt / tl)); const rr = lerp(120, 30, kk); g.strokeStyle = Math.abs(dt) < 0.06 ? '#fff' : '#e8b030'; g.lineWidth = 5; g.beginPath(); g.arc(sp.x, sp.y, rr, 0, 7); g.stroke(); g.strokeStyle = 'rgba(232,176,48,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(sp.x, sp.y, 30, 0, 7); g.stroke();
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * kk})`; g.font = 'bold 54px Georgia,serif'; g.textAlign = 'center'; g.fillText(WORD[d.slot] || '', 422, 70); g.textAlign = 'left'; }
    if (pa < 0.9 && verdictTxt) { g.globalAlpha = Math.max(0, 1 - pa / 0.9); g.fillStyle = verdictCol; g.font = 'bold 50px Georgia,serif'; g.textAlign = 'center'; g.fillText(verdictTxt, 422, 200 + pa * 20); g.textAlign = 'left'; g.globalAlpha = 1; }
    if (d.bonus && !d.done) { g.fillStyle = '#e8b030'; g.font = 'bold 18px Georgia,serif'; g.textAlign = 'center'; g.fillText('SIX-PUNCH BONUS', 422, 30); g.textAlign = 'left'; }
    // meters (small, corners)
    g.fillStyle = '#222'; g.fillRect(16, 14, 120, 8); g.fillStyle = '#4c8'; g.fillRect(16, 14, 120 * d.stamina / 100, 8); g.fillStyle = '#222'; g.fillRect(16, 30, 120, 8); g.fillStyle = d.lastChance ? '#f33' : '#c55'; g.fillRect(16, 30, 120 * d.hp / d.hp0, 8);
    g.fillStyle = '#9aa'; g.font = '11px sans-serif'; g.fillText('STAMINA', 142, 22); g.fillText(d.lastChance ? 'LAST CHANCE' : 'YOU', 142, 38);
    g.fillStyle = '#222'; g.fillRect(708, 14, 120, 8); g.fillStyle = '#ca4'; g.fillRect(708, 14, Math.min(120, 120 * d.dealt / R.WIN_DEALT), 8);
    // round half-transparent thumb buttons at the outer edges: fist icon and number; labels only in the first round
    for (const b of BTN) {
      const on = b.kind === 'mode' ? held[b.mode] : b.down; g.globalAlpha = on ? 0.85 : 0.42; g.fillStyle = on ? '#e8b030' : '#2b3342'; g.beginPath(); g.arc(b.cx, b.cy, b.r, 0, 7); g.fill(); g.strokeStyle = '#aab'; g.lineWidth = 2; g.stroke(); g.globalAlpha = on ? 1 : 0.8;
      const col = on ? '#111' : '#eef'; g.fillStyle = col; g.beginPath(); g.roundRect ? g.roundRect(b.cx - 12, b.cy - 14, 24, 20, 6) : g.rect(b.cx - 12, b.cy - 14, 24, 20); g.fill();   // fist
      g.fillRect(b.cx - 12, b.cy + 8, 20, 6); g.fillStyle = on ? '#e8b030' : '#2b3342'; for (let i = 0; i < 3; i++) g.fillRect(b.cx - 8 + i * 8, b.cy - 6, 2, 9);
      g.fillStyle = col; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; if (b.kind === 'punch') g.fillText(b.num, b.cx + 20, b.cy - 14);
      if (o.labels !== false) { g.font = 'bold 10px sans-serif'; g.fillText(b.kind === 'mode' ? b.label : b.type, b.cx, b.cy + b.r + 12); }
      g.textAlign = 'left'; g.globalAlpha = 1;
    }
    if (o.labels !== false) { g.fillStyle = '#e8b030'; g.font = 'bold 11px sans-serif'; g.fillText('LEFT THUMB: HOLD', 14, 188); g.fillText('RIGHT THUMB: PUNCH ON THE BEAT', 600, 196); }
    g.restore();
  }
}
