// core/crowd against Suds & Thunder's own foe AI, same situation: one hero standing still facing right (a punching bag), 8 foes, 40 s, depth 4.2 m.
// Suds numbers come from running brawler/core.js itself; the crowd numbers from this module with the same speed and attack length.
import {Crowd} from './crowd.js';
const DT = 1 / 60, N = +process.argv[2] || 8, SECS = 40, SPEED = 2.4;
const hero = {x: 20, z: 2, face: 1}, foes = Array.from({length: N}, (_, i) => ({id: i + 1, x: 20 + (i % 2 ? 1 : -1) * (3 + i), z: 0.5 + (i % 4), attacking: 0, y: 0}));
const crowd = new Crowd({ring: 1.2, maxAttackers: 1, gap: 0.5, bounds: {minX: 0, maxX: 40, minZ: 0.3, maxZ: 4.2}, foeRadius: 0.25});
let overlapFrames = 0, frames = 0, attacks = 0, behind = 0, most = 0;
for (let t = 0; t < SECS; t += DT) {
  crowd.update(DT, hero, foes); frames++;
  for (const f of foes) {
    const o = crowd.of(f.id);
    if (f.attacking > 0) { f.attacking -= DT; if (f.attacking <= 0) f.attacking = 0; continue; }
    if (o.mayAttack) { f.attacking = 0.7; crowd.started(f.id); attacks++; if (Math.sign(f.x - hero.x) !== hero.face && Math.abs(f.x - hero.x) > 0.3) behind++; continue; }
    const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz); if (d > 0.05) { const s = Math.min(SPEED * DT, d); f.x += dx / d * s; f.z += dz / d * s * 0.8; }
  }
  let ov = 0; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (Math.abs(foes[i].x - foes[j].x) < 0.45 && Math.abs(foes[i].z - foes[j].z) < 0.45) ov++;
  if (ov) overlapFrames++; most = Math.max(most, foes.filter((f) => f.attacking > 0).length);
}
console.log(JSON.stringify({n: N, attacks, attacks_from_behind: behind, frames_with_overlap_pct: +(overlapFrames / frames * 100).toFixed(1), max_attacking_at_once: most}));
