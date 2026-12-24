import {Crowd} from './crowd.js';
let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const DT = 1 / 60;
function world(n, opts = {}, hero = {x: 0, z: 0, face: 1}) {
  const crowd = new Crowd(opts), foes = Array.from({length: n}, (_, i) => ({id: i + 1, x: 6 + (i % 3) * 0.2, z: (i - n / 2) * 0.4, attacking: 0, speed: 2.4}));
  return {crowd, foes, hero};
}
function run(w, secs, onFrame) {
  for (let t = 0; t < secs; t += DT) {
    w.crowd.update(DT, w.hero, w.foes);
    for (const f of w.foes) {
      const o = w.crowd.of(f.id);
      if (f.attacking > 0) { f.attacking -= DT; continue; }
      if (o.mayAttack) { f.attacking = 0.7; w.crowd.started(f.id); f.attacks = (f.attacks || 0) + 1; f.log = [...(f.log || []), {t, behind: o.behind}]; continue; }
      const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz);
      if (d > 0.05) { const s = Math.min(f.speed * DT, d); f.x += dx / d * s; f.z += dz / d * s; }
    }
    if (onFrame) onFrame(t);
  }
}
{ // eight foes end in eight different places, none touching, all round the hero
  const w = world(8); run(w, 8);
  let minGap = 9; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) minGap = Math.min(minGap, Math.hypot(w.foes[i].x - w.foes[j].x, w.foes[i].z - w.foes[j].z));
  const ang = w.foes.map((f) => Math.atan2(f.z, f.x)).sort((a, b) => a - b), gaps = ang.map((a, i) => (i + 1 < 8 ? ang[i + 1] - a : ang[0] + 2 * Math.PI - a));
  check(minGap > 0.6 * 1.0 && Math.max(...gaps) < 1.0, `ring: 8 foes spread round the hero (closest pair ${minGap.toFixed(2)} m, widest gap ${(Math.max(...gaps) * 57.3).toFixed(0)} degrees)`);
}
{ // never more than maxAttackers, never two starts closer than gap
  const w = world(8, {maxAttackers: 2, gap: 0.6}); let most = 0, starts = []; const t0 = [];
  run(w, 20, (t) => { most = Math.max(most, w.foes.filter((f) => f.attacking > 0).length); });
  for (const f of w.foes) for (const l of f.log || []) starts.push(l.t); starts.sort((a, b) => a - b);
  let minStart = 9; for (let i = 1; i < starts.length; i++) minStart = Math.min(minStart, starts[i] - starts[i - 1]);
  check(most <= 2 && starts.length > 8 && minStart >= 0.59, `tokens: at most 2 attack at once (${most}), ${starts.length} attacks in 20 s, closest two starts ${minStart.toFixed(2)} s apart`);
}
{ // a foe behind the hero waits: no attack from behind in the first behindWait seconds, and everyone still gets to attack in the end
  const w = world(8, {maxAttackers: 1, behindWait: 3}); run(w, 30);
  const logs = w.foes.flatMap((f) => f.log || []), behind = logs.filter((l) => l.behind);
  const front = logs.filter((l) => !l.behind);
  check(front.length > behind.length * 2, `behind: attacks from the front ${front.length}, from behind ${behind.length} (only after waiting 3 s with nobody in front ready)`);
}
{ // a hero against a wall is not surrounded by foes standing in the wall
  const w = world(8, {bounds: {minX: -1, maxX: 40, minZ: -2, maxZ: 2}}, {x: -0.6, z: 0, face: 1}); run(w, 12);
  const out = w.foes.filter((f) => f.x < -1 + 0.29 || f.z < -2 + 0.29 || f.z > 2 - 0.29).length;
  check(out === 0, `walls: no foe stands outside the room with the hero against the wall (${out} outside)`);
}
{ // the hero walks about: foes keep their slots (no swapping when the hero shifts a little)
  const w = world(6); run(w, 4); const before = new Map(w.foes.map((f) => [f.id, w.crowd.slotOf.get(f.id)]));
  let swaps = 0; for (let i = 0; i < 120; i++) { w.hero.x += 0.01; w.crowd.update(DT, w.hero, w.foes); }
  for (const f of w.foes) if (w.crowd.slotOf.get(f.id) !== before.get(f.id)) swaps++;
  check(swaps === 0, `stable: a hero shifting 1.2 m makes no foe change slot (${swaps} changed)`);
}
{ // determinism and speed
  const a = world(8), b = world(8); run(a, 5); run(b, 5);
  check(a.foes.every((f, i) => f.x === b.foes[i].x && f.z === b.foes[i].z), 'determinism: same inputs, same positions');
  const big = world(40); big.crowd.update(DT, big.hero, big.foes); const t0 = performance.now(); for (let i = 0; i < 600; i++) big.crowd.update(DT, big.hero, big.foes); const us = (performance.now() - t0) / 600 * 1000;
  check(us < 400, `speed: 40 foes ${us.toFixed(0)} us per update here (x4 = ${(us * 4).toFixed(0)})`);
}
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
