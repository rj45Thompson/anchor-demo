// UC-SBF23: the TRAINER backdrop (spend coins to level a hero): a Meshy training yard with practice dummies, a weapon rack, weights and a sandbag,
// and a gruff veteran trainer who idles, nods and cheers. Mount: mountTrainer(view, el).
//   shop/trainer.glb        training-yard diorama, Meshy, remeshed to 30k triangles, meshopt + webp 1024
//   shop/trainer_coach.glb  the trainer, Meshy character rigged Humanoid, clips from clips/
import { createDiorama3d } from './diorama3d.js';

export const TRAINER_P = {
  w: 11, depth: 2.5, margin: 1.16, bg: ['#6a4a2a', '#2c1c10', '#0b0709', '#040208'], bgY: 8, bgZ: 16, rotY: 0, fitH: 9.2, bloom: 0.3, stackEyeY: 5.0, stackLookY: 3.8, stackMargin: 1.2,
  keeper: { x: -1.2, y: 1.02, z: 3.4, h: 4.4, rotY: 0.25 },
  cam: { x: 0, y: 5.2, z: 9.6, ly: 2.4, lz: 0, fov: 40 },
};
export function createTrainer3d({ view }) {
  const api = createDiorama3d({
    view, name: 'trainer3d', org: [900, 0, 240], P: TRAINER_P,
    files: { scene: 'shop/trainer.glb', keeper: 'shop/trainer_coach.glb' },
    clips: { idle: 'combat_stance-v6', greet: 'sword_shout-v6', win: 'cheer_with_one_hand_up-v6', lose: 'agree_gesture-v6' },
    lights: [{ color: 0xffc27a, i: 70, d: 22, p: [0, 9, 1], f: 2.1 }, { color: 0xff9a4a, i: 10, d: 12, p: [-1, 5, 7], f: 1.9 }],
  });
  window.__sbfTrainer3d = api; return api;
}
export function mountTrainer(view, el) { const s = window.__sbfTrainer3d || createTrainer3d({ view }); s.show(el); return s; }
