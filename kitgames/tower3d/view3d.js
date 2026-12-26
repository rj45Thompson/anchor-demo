// Wobble Tower, 3D view for kit/game.js: mount(canvas, ctx) builds the stage (PLAY never waits for models), draw(null, state, ctx) places the tower, hand and driver from the rules state.
import * as T from 'three';
import { createStage, CH, CW } from './stage.js';
import { topX, stable, HOLD_Y, danger, sway, MAGNET, craneX } from '../tower/rules.js';
const KIND = ['wood', 'steel', 'stone', 'ice'], vr = (i, k) => (((i + 1) * 2654435761 + k * 40503) >>> 0) / 4294967296;
const gasp = { on: false, t: -9 };
let squash = 0, steadyPend = false, warnHold = false, warnSide = 1, warnT = 0, warnLv = 0, creakT = 0, dustT = 0, glowM = null, resOn = false, resT = 0, S = null, hud = null, last = null, t = 0, lever = 0, perfect = null, bodies = [], splashes = [], menuHide = false;
const wy = (i) => 0.7 + (i + 0.5) * CH;                               // world y of the centre of crate i
function makeHud() {
  const d = document.createElement('div'); d.id = 'hud3d'; d.innerHTML = '<div id="h-score">0</div><div id="h-cap"></div><div id="h-hats"></div><div id="h-pop"></div><div id="h-tall"></div><div id="h-warn"></div>';
  const st = document.createElement('style'); st.textContent = `#hud3d{position:fixed;inset:0;pointer-events:none;z-index:20;font-family:Impact,sans-serif}#h-score{position:absolute;left:8px;top:8px;width:150px;height:84px;background:url(${new URL('../../volley/ui/plank.png', import.meta.url).href}) 0 0/100% 100% no-repeat;color:#fff2a0;font-size:30px;text-align:center;line-height:52px;-webkit-text-stroke:4px #14100c;paint-order:stroke fill}#h-cap{position:absolute;left:8px;top:56px;width:150px;text-align:center;font-size:15px;color:#fff2a0;-webkit-text-stroke:3px #14100c;paint-order:stroke fill;letter-spacing:.06em}#h-hats{position:absolute;right:64px;top:12px;display:flex;gap:6px}#h-hats svg{width:34px;height:24px}#h-warn{position:absolute;left:50%;top:104px;transform:translateX(-50%);font-size:22px;white-space:nowrap;color:#ffb0a0;-webkit-text-stroke:5px #14100c;paint-order:stroke fill;letter-spacing:.05em;opacity:0}@media (min-aspect-ratio:12/10){#h-warn{left:auto;right:24px;transform:none;top:24%;font-size:21px;text-align:right;max-width:44vw;white-space:normal;line-height:1.05}}#h-tall{position:absolute;display:none;transform:translate(-50%,-100%);font-size:26px;white-space:nowrap;color:#fff2a0;-webkit-text-stroke:5px #14100c;paint-order:stroke fill;letter-spacing:.05em;text-align:center;line-height:1}#h-tall small{display:block;font-size:15px;-webkit-text-stroke:3px #14100c}#h-pop{position:absolute;right:26px;top:34%;transform-origin:100% 50%;font-size:40px;white-space:nowrap;max-width:50vw;color:#fff2a0;-webkit-text-stroke:6px #14100c;paint-order:stroke fill;text-align:right;line-height:.9;opacity:0}#h-pop small{display:block;font-size:22px}`;
  document.head.appendChild(st); document.body.appendChild(d); return { el: d, score: d.querySelector('#h-score'), cap: d.querySelector('#h-cap'), hats: d.querySelector('#h-hats'), pop: d.querySelector('#h-pop'), tall: d.querySelector('#h-tall'), warn: d.querySelector('#h-warn') };
}
const HAT = (on) => `<svg viewBox="0 0 34 24"><path d="M3 20a14 14 0 0 1 28 0z" fill="${on ? '#f2c230' : '#3a3a3a'}" stroke="#14100c" stroke-width="3"/><rect x="1" y="19" width="32" height="4" fill="${on ? '#d9a420' : '#2a2a2a'}" stroke="#14100c" stroke-width="2"/></svg>`;
export function mount(cv, ctx) { S = createStage(cv, ctx.w, ctx.h); hud = makeHud(); window.__stage = S; }
export const resize = (ctx) => S?.fit(ctx.w, ctx.h);
export function event(ev, s, ctx) {
  if (!S) return; const n = s.xs.length, top = 0.7 + n * CH;
  if (ev.type === 'drop') lever = 1;
  if (ev.type === 'land' && warnHold && danger(s).m < 0.7) { warnHold = false; steadyPend = true; S.setMood('cheer', 0.7); }
  if (ev.type === 'topple') { warnHold = false; perfect = null; }
  if (ev.type === 'lean') S.setMood('nervous', 1.6);
  if (ev.type === 'land') { squash = 1; S.shake(ev.perfect ? 0.1 : 0.2 + ev.power * 0.25); for (const d of [-1, 1]) S.burst(ev.x + d * 1.1, top - 0.2, 0.9, 7, { speed: 2.2 + ev.power * 2, up: 1.2, life: 0.8 });
    if (ev.perfect) { S.setMood('cheer', 0.9); S.wave(1); S.burst(ev.x, top + 0.3, 0.5, 14, { color: 0xffe27a, speed: 3.5, up: 4, grav: 6, life: 0.7, size: 0.14 }); perfect = { t: 0, combo: ev.combo, wide: !!ev.glow }; if (ev.glow) { S.shake(0.3); S.burst(ev.x, top + 0.6, 0.5, 30, { color: 0xffd23a, speed: 4.5, up: 5, grav: 5, life: 1.0, size: 0.2 }); } } else if (n > 9) S.setMood('nervous', 1.0); }
  if (ev.type === 'slip') { S.shake(0.5); S.setMood('cover', 1.1); S.burst(ev.x + ev.dir, top, 0.8, 12, { color: 0x6a4420, speed: 3, up: 3, life: 0.9 }); }
  if (ev.type === 'topple') { S.shake(1.0); S.setMood('cover', 4); S.wave(1.4); let bad = n; for (let i = 1; i < n; i++) if (!stable(s.xs.slice(0, i + 1))) { bad = i; break; } if (bad >= n) { let b = 1, m = -1; for (let i = 1; i < n; i++) { let c = 0; for (let k = i; k < n; k++) c += s.xs[k]; const v = Math.abs(c / (n - i) - s.xs[i - 1]); if (v > m) { m = v; b = i; } } bad = Math.max(1, Math.min(b, n >> 2 || 1)); }
    const dir = Math.sign(s.xs[n - 1] - s.xs[Math.max(0, bad - 1)]) || -1, tm = S.setTower(Array.from({ length: n }, (_, i) => KIND[i % 4]));
    for (let i = bad; i < n; i++) { const m = tm[i]; S.tower.remove(m); S.world.add(m); bodies.push({ m, x: m.position.x, y: m.position.y, z: m.position.z, vx: dir * (2.4 + Math.random() * 2.2 + (i - bad) * 0.25), vy: 2.5 + Math.random() * 3, vz: (Math.random() - 0.5) * 4, wx: (Math.random() - 0.5) * 5, wy: (Math.random() - 0.5) * 4, wz: dir * -(2 + Math.random() * 4), sunk: 0, hit: false }); } tm.length = bad; S.flyHats(s.xs[n - 1], top + 1, 0, 4); }
}
export function draw(g, s, ctx) {
  if (!S) return; const dt = Math.min(0.05, ctx.dt || 0.016); t += dt; lever *= Math.exp(-4 * dt);
  const menu = ctx.phase === 'menu'; hud.el.style.display = menu ? 'none' : '';
  if (s !== last) { last = s; resOn = false; warnHold = false; steadyPend = false; hud.tall.style.display = 'none'; for (const b of bodies) { S.world.remove(b.m); b.m.visible = true; b.m.rotation.set(0, 0, 0); S.free(b.m); } bodies = []; S.setTower([]); S.setMood('work', 0); perfect = null; }
  const res = ctx.phase === 'results' && s.end; if (glowM?.parent) glowM.parent.remove(glowM); hud.score.style.display = hud.cap.style.display = hud.hats.style.display = res ? 'none' : '';
  if (res && !resOn) { resOn = true; resT = 0; for (const b of bodies) { S.world.remove(b.m); b.m.visible = true; b.m.rotation.set(0, 0, 0); S.free(b.m); } bodies = []; } if (!res) resOn = false;
  const n = s.xs.length, kinds = Array.from({ length: n }, (_, i) => KIND[i % 4]), have = bodies.length ? S.setTower(kinds.slice(0, Math.min(n, S.tower.children.length))) : S.setTower(kinds);
  const lean = s.topple || res ? 0 : topX(s) - s.xs[n - 1], sw = (i) => (i === 0 ? 0 : lean) * Math.pow(i / Math.max(1, n), 1.5);
  const dg = !s.topple && !res && !s.end && n > 3 ? danger(s) : { m: 0, side: 0 }, lv = Math.max(0, Math.min(1, (dg.m - 0.7) / 0.3));
  S.tower.rotation.z = s.topple || res ? 0 : - dg.side * Math.pow(lv, 0.8) * 0.09;
  if (lv > 0) { creakT -= dt; dustT -= dt; if (creakT <= 0) { creakT = 1.7 - 0.7 * lv; window.__sfx?.creak?.(0.35 + 0.5 * lv); S.shake(0.04 + 0.08 * lv); } if (dustT <= 0) { dustT = 0.22 - 0.1 * lv; const k = 1 + Math.floor(Math.random() * Math.min(n - 1, 8)); S.burst(s.xs[Math.max(0, n - k)] + (Math.random() - 0.5) * 1.4, wy(Math.max(0, n - k)), 0.9, 2, { color: 0xd9c49a, speed: 0.8, up: 0.4, grav: 5, life: 1.0, size: 0.1 }); } if (warnLv === 0) S.setMood('nervous', 1.2); } else creakT = Math.min(creakT, 0.3);
  if (n < 4) warnHold = false;
  if (lv > 0) { warnHold = true; warnSide = dg.side; if (perfect?.msg) perfect = null; }
  if (s.topple || s.end || res) { warnHold = false; if (perfect?.msg) perfect = null; }
  if (steadyPend) { steadyPend = false; if (lv === 0 && !s.topple && !(s.pre > 0)) perfect = { t: 0, combo: 0, msg: 'STEADY!' }; }
  warnLv = lv; hud.warn.style.opacity = n < 4 ? 0 : lv > 0 ? 0.6 + 0.4 * Math.abs(Math.sin(t * 6)) : warnHold ? 0.7 : 0; if (lv > 0 || warnHold) hud.warn.textContent = (lv > 0 ? dg.side : warnSide) > 0 ? 'LEANING RIGHT: DROP ON THE LEFT' : 'LEANING LEFT: DROP ON THE RIGHT';
  const swv = (i) => (s.topple || res ? 0 : sway(s, i + 1, s.t));   // a crate is drawn exactly where the rules have it: x = xs[i] + sway of its own level
  have.forEach((m, i) => { m.scale.x = (s.ws?.[i] ?? 2) / 2; m.scale.y = 1; const slope = swv(i + 1) - swv(i); m.position.set(s.xs[i] + swv(i), wy(i), (vr(i, 5) - 0.5) * 0.12); m.rotation.set(0, (vr(i, 3) - 0.5) * 0.05, -(slope * 0.2 + Math.sin(t * 5 + i * 0.7) * 0.004 * Math.min(1, n / 8)) + (vr(i, 4) - 0.5) * 0.02); });
  // the hand crate, cables, marker
  const h = s.hand, landY = n + 0.5, gap = Math.max(0, h.y - landY), topW = 0.7 + n * CH, handW = wy(n) + gap * CH;
  const hm = !s.topple && !s.end ? S.setHand(KIND[n % 4]) : S.setHand(null); if (hm) { const wd = h.fall ? h.wide : s.glow === 2; hm.scale.x = wd ? 1.5 : 1; S.marker.scale.x = wd ? 1.5 : 1; hm.position.set(h.x, handW, 0); hm.rotation.set(0, 0, h.fall ? 0 : Math.sin(t * 3) * 0.03); }
  const headY = wy(n) + HOLD_Y * CH * 0.7 + 4.4; S.head.position.y = S.head.position.y || headY; S.trolley.position.x = h.x;
  const len = Math.max(0.5, (S.head.position.y - 1.1) - (handW + CH / 2)); S.cable.forEach((b, i) => { b.scale.y = len / 1.2; b.position.set(0, -len, 0); b.rotation.z = (i ? -1 : 1) * Math.atan(0.6 / len); b.visible = !!hm; });
  S.marker.visible = !!hm && !h.fall; S.marker.position.set(h.x, topW + 0.03, 0); { const inZone = Math.abs(h.x - topX(s)) < MAGNET; S.marker.children[1].material.color.setHex(inZone ? 0x45e06a : 0xffd23a); }
  squash *= Math.exp(-14 * dt); if (squash > 0.01 && have[n - 1]) { have[n - 1].scale.y = 1 - 0.14 * squash; have[n - 1].scale.x *= 1 + 0.07 * squash; }
  { const tgt = !s.topple && !s.end ? (s.glow === 2 && hm ? hm : s.glow === 1 ? have[n - 1] : null) : null; if (tgt) { if (!glowM) glowM = new T.Mesh(new T.BoxGeometry(CW * 1.12, CH * 1.12, CW * 1.12), new T.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false })); glowM.material.opacity = 0.3 + 0.15 * Math.sin(t * 7); tgt.add(glowM); } }
  // tumbling crates: gravity, bounce on the slab / sand, splash in the sea
  const slow = s.topple && s.topple < 1.6 ? 0.55 : 1;
  for (const b of bodies) { const d = dt * slow; b.vy -= 18 * d; b.x += b.vx * d; b.y += b.vy * d; b.z += b.vz * d; b.m.rotation.x += b.wx * d; b.m.rotation.y += b.wy * d; b.m.rotation.z += b.wz * d;
    const inSea = b.x < S.SHORE - 0.5, slab = Math.abs(b.x) < 8.5 && Math.abs(b.z) < 5.5, floor = inSea ? -0.6 : slab ? 0.7 + CH / 2 : CH / 2;
    if (inSea && b.y < 0.2 && !b.hit) { b.hit = true; S.burst(b.x, 0.3, b.z, 22, { color: 0xbff3ee, speed: 3.6, up: 6, grav: 12, life: 1.1, size: 0.22 }); S.shake(0.4); }
    if (b.y < floor) { b.y = floor; if (b.vy < -3 && !inSea) { S.burst(b.x, floor, b.z, 9, { speed: 3, up: 2, life: 0.8 }); S.shake(0.25); } b.vy *= inSea ? 0.1 : -0.3; b.vx *= 0.7; b.vz *= 0.7; b.wx *= 0.6; b.wy *= 0.6; b.wz *= 0.6; if (inSea) b.sunk += d; }
    b.m.position.set(b.x, b.y, b.z); b.m.visible = b.sunk < 1.6; }
  let top = s.topple ? 0.7 + CH * Math.max(1, have.length) : topW, hy = handW, sk = 0;
  if (s.topple && bodies.length) { const live = bodies.filter((b) => b.sunk < 1.2), my = live.length ? live.reduce((a, b) => a + b.y, 0) / live.length : 1.5; top = Math.max(2.2, my + 1.5); hy = top + 1.2; sk = Math.min(0.5, 0.12 * live.filter((b) => b.y < 2.5).length); }   // the camera follows the falling crates down and shakes when they land
  if (S.scene.fog) { S.scene.fog.near = res ? 600 : 70; S.scene.fog.far = res ? 1600 : 230; }
  if (res) { S.frameAll(topW, dt); resT += dt; if (resT < 3 && n > 1) { const cols = [0xffd23a, 0xe5412d, 0x2f8bff, 0x37d67a, 0xff6ec7, 0xffffff]; for (let q = 0; q < 2; q++) S.burst((Math.random() - 0.5) * 7, topW + 3 + Math.random() * 3, (Math.random() - 0.5) * 3, 5, { color: cols[(Math.random() * cols.length) | 0], speed: 2.2, up: 1.5, grav: 3.2, life: 2.4, size: 0.2 }); } const v = new T.Vector3(s.xs[n - 1], topW + 0.9, 0).project(S.camera), r = S.renderer.domElement.getBoundingClientRect(); hud.tall.style.display = 'block'; hud.tall.style.left = (v.x * 0.5 + 0.5) * r.width + r.left + 'px'; hud.tall.style.top = (-v.y * 0.5 + 0.5) * r.height + r.top + 'px'; hud.tall.innerHTML = (n - 1) + ' CRATES TALL<small>' + Math.round((n - 1) * 0.5 * 10) / 10 + ' M</small>'; } else S.follow(top, hy, dt, { shake: sk }); S.drv.g.visible = true;
  S.frame(t, dt, { headY, lookX: Math.max(-1, Math.min(1, (topX(s) - h.x))), lever, crates: n - 1 });
  const wob = Math.abs(lean); if (n > 8 && wob > 0.75 && !gasp.on && t - gasp.t > 4 && !s.topple) { gasp.on = true; gasp.t = t; window.__sfx?.gasp(); } if (wob < 0.45) gasp.on = false; window.__sfx?.wind(Math.min(1, (n - 1) / 28));
  // hud
  if (!menu) { hud.score.textContent = s.score.reduce((a, b) => a + b, 0); hud.cap.textContent = (n - 1) + (n - 1 === 1 ? ' CRATE' : ' CRATES'); const hh = Array.from({ length: 3 }, (_, i) => HAT(i < s.helmets)).join(''); if (hud.hats.dataset.v !== hh) { hud.hats.innerHTML = hh; hud.hats.dataset.v = hh; }
    if (perfect) { perfect.t += dt; const u = perfect.t / 1.1; hud.pop.style.opacity = u < 1 ? Math.min(1, (1 - u) * 2.4) : 0; hud.pop.style.transform = `translateY(${-u * 40}px) scale(${1 + Math.max(0, 0.3 - perfect.t) * 2})`; hud.pop.style.top = perfect.wide && ctx.h > ctx.w ? '52%' : ''; hud.pop.innerHTML = perfect.msg ? perfect.msg : perfect.wide ? 'WIDE CRATE!<small>THE NEXT ONE IS BIGGER</small>' : (perfect.combo > 1 ? 'x' + perfect.combo : 'PERFECT') + (perfect.combo > 1 ? '<small>PERFECT</small>' : ''); if (u >= 1) perfect = null; } else hud.pop.style.opacity = 0; }
}
