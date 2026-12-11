// UC-SBF23: the GAME HALL backdrop (the gambling corner of the fighting pit): a Meshy diorama with a slot machine, a dice and coin-flip table,
// the bookie's chalk odds board, coin piles and oil lanterns, and a bookie who idles and reacts (win / lose). Mount: mountHall(view, el).
//   shop/hall.glb        "gambling corner" diorama, Meshy (this account's own generation), remeshed to 30k triangles, meshopt + webp 1024
//   shop/hall_bookie.glb the bookie, Meshy character rigged Humanoid (Mixamo skeleton), clips from clips/ retargeted by view.js
import { createDiorama3d } from './diorama3d.js';

export const HALL_P = {
  w: 11, depth: 2.5, margin: 1.22, bg: ['#5a3216', '#2a160a', '#0a0508', '#040208'], bgY: 8, bgZ: 16, rotY: 0, fitH: 9.4, bloom: 0.3, stackEyeY: 5.2, stackLookY: 4.1, stackMargin: 1.2,
  keeper: { x: 3.4, y: 0.45, z: 2.8, h: 4.2, rotY: -0.7 },
  cam: { x: 0, y: 5.4, z: 9.6, ly: 2.6, lz: 0, fov: 40 },
};
export function createHall3d({ view }) {
  const api = createDiorama3d({
    view, name: 'hall3d', org: [900, 0, 120], P: HALL_P,
    files: { scene: 'shop/hall.glb', keeper: 'shop/hall_bookie.glb' },
    clips: { idle: 'idle', greet: 'big_wave_hello-v6', win: 'cheer_with_one_hand_up-v6', lose: 'agree_gesture-v6' },
    lights: [{ color: 0xffb15c, i: 50, d: 16, p: [0, 4.2, 2.2], f: 2.3 }, { color: 0xff8a3c, i: 40, d: 12, p: [-3.2, 3.0, 1.6], f: 1.7 }, { color: 0xffd27a, i: 30, d: 10, p: [3.4, 2.6, 2.2], f: 2.9 }],
  });
  window.__sbfHall3d = api; return api;
}
export function mountHall(view, el) { const s = window.__sbfHall3d || createHall3d({ view }); s.show(el); return s; }
