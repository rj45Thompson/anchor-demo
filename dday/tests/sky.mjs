// How full is the sky? Share of the run with a fighter big on the screen for the gunner, who turns toward what he fights: wingspan over 40 px on a 720 px tall PC screen and on a 412 px phone,
// and within 45 degrees of where the gun looks. A player who hits nothing and one who shoots down what stays near for 2.5 s.   node dday/tests/sky.mjs
import * as R from '../js/rules.js';
const f = (H) => H / (2 * Math.tan(27 * R.D2R)), px = (d, H, small) => 10.5 * Math.min(7, Math.max(1, d * (small ? 0.046 : 0.015) / 10.5) * (small ? 1.25 : 1)) / d * f(H), len = (v) => Math.hypot(...v);
for (const sky of R.stepSky ? [false, true] : [false]) for (const kills of [false, true]) {
  let s = 0, pc = 0, ph = 0, reach = 0, dmg = 0, n = 0, longest = 0, dead = 0, near = [];
  for (let run = 0; run < 20; run++) {
    const b = R.newBattle(300 + run * 31), look = {az: 0, el: 0.3}; let gap = 0, on = new Map();
    while (b.phase === 'run' && b.t < R.TARGET_AT - 1) {
      const dt = 1 / 30; R.stepBattle(b, dt); R.stepLull(b, dt); if (sky) R.stepSky(b, dt, look); if (b.damage > 95) { b.damage = 0; dead++; }
      const live = b.enemies.filter((e) => e.state !== 'down').sort((x, y) => len(x.p) - len(y.p)), t = live[0]; s += dt;
      if (t) { const az = Math.atan2(t.p[0], -t.p[2]), el = Math.asin(t.p[1] / len(t.p)); let da = az - look.az; da = Math.atan2(Math.sin(da), Math.cos(da)); look.az += Math.max(-1.2 * dt, Math.min(1.2 * dt, da)); look.el += Math.max(-dt, Math.min(dt, el - look.el)); }
      const L = R.dirOf(look.az, look.el), seen = live.filter((e) => (e.p[0] * L[0] + e.p[1] * L[1] + e.p[2] * L[2]) / len(e.p) > 0.707);
      const a = seen.some((e) => px(len(e.p), 720, false) > 40), c = seen.some((e) => px(len(e.p), 412, true) > 40), z = seen.some((e) => len(e.p) < 600); pc += a * dt; ph += c * dt; reach += z * dt; gap = z ? 0 : gap + dt; longest = Math.max(longest, gap);
      if (kills && t && len(t.p) < 420) { on.set(t.id, (on.get(t.id) || 0) + dt); if (on.get(t.id) > 2.5) { t.state = 'down'; t.fallT = 0; b.kills++; n++; } }
    }
    dmg += b.damage;
  }
  const P = (x) => (x / s * 100).toFixed(0) + '%';
  console.log(`${sky ? 'full sky' : 'as it was'}, ${kills ? 'a gunner who hits' : 'nobody hit'}: over 40 px on a PC ${P(pc)}, on a phone ${P(ph)}, within 600 m ${P(reach)}, longest wait ${longest.toFixed(0)} s, ${(n / 20).toFixed(1)} kills, ${(dead / 20 * 95 + dmg / 20).toFixed(0)} damage, ${(s / 20).toFixed(0)} s played`);
}
