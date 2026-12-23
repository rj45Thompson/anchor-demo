// arcade-hall: the Tripo furniture of the zones (decor/, the phone's lighter copies in decor/low/). It joins after the machines, one piece
// at a time as each file arrives. Everything stands outside the walk area (places.js WALK), and nothing tall stands close enough in front
// of it to hide a player from the camera (which is why the delivered entrance arch is not here: at the door it covered the player or filled the view).
import {SMALL, HALL, PLACED, FEATURED_ID, BOSS_ID} from './places.js';
import {DETAIL} from '../void-titan/detail.js';
import {loadOnce, stand} from './hall.js';

const Q = Math.PI / 2;
// file, size in metres ({h} height or {w} width), x, z, turn; y: off the floor; flat: depth squeezed to this share; glow: how much of its paint it gives off
// Boss Ripper's skull gate goes where its cabinet goes: full size on the dais, cut to one place's width in the row
const THRONE = SMALL ? null : FEATURED_ID === BOSS_ID ? {h: 6.2, x: 0} : {h: 4.4, x: PLACED.find((s) => s.cab.id === BOSS_ID).x};
export const DRESSING = SMALL ? [] : [
  {file: 'boss-throne-gate', ...THRONE, z: -7.5, flat: 0.45, glow: 0.3},
  {file: 'token-change-machine', h: 1.9, x: -18.92, z: -6.7, glow: 0.35},
  ...[-18.92, -3.3, 3.3].map((x) => ({file: 'zone-divider-pillar', h: 6, x, z: -7.75, glow: 0.6})),
  {file: 'back-room-doorframe', h: 4.45, x: HALL.x - 0.9, z: -3.3, ry: -Q, glow: 0.3},
  {file: 'prize-counter', h: 2.25, x: 20.4, z: 10.0, ry: -Q - 0.25, glow: 0.3},
  {file: 'new-games-hologram', w: 1.62, x: 12.42, z: -6.75, glow: 0.55, holo: true},
  {file: 'classics-shelf', h: 3.0, x: -(HALL.x - 0.45), z: 4.85, ry: Q, glow: 0.22},
  {file: 'vending-duo', h: 2.3, x: HALL.x - 0.5, z: 4.6, ry: -Q, glow: 0.3},
  {file: 'out-of-order-clutter', w: 1.7, x: HALL.x - 1.05, z: 0.55, ry: -Q + 0.35, glow: 0.18},
  {file: 'party-booth', w: 3.5, x: -20.6, z: 9.8, ry: 0.3, glow: 0.22},
  {file: 'ticket-wheel', h: 3.3, x: -13.5, z: 12.4, ry: 0.3, glow: 0.3},
  {file: 'lounge-couch-set', w: 3.6, x: 9.0, z: 10.6, ry: -0.35, glow: 0.25},
  ...[-31, -21, -11, 11, 21, 31].map((x) => ({file: 'ceiling-truss-lights', w: 9.6, x, y: 7.0, z: -4.4, glow: 0.7, hung: true})),
];

export function dress(V, group, high) {
  const T = V.THREE;
  for (const d of DRESSING) {
    const url = new URL('./decor/' + (DETAIL === 'low' ? 'low/' : '') + d.file + '.glb', import.meta.url).href;
    loadOnce(V, url).then((got) => {
      const size = new T.Box3().setFromObject(got.scene).getSize(new T.Vector3()), h = d.h || d.w * size.y / size.x;
      const o = stand(T, got.scene, h, d.x, d.z, d.ry || 0, high && !d.hung); o.name = d.file; o.position.y = d.y || 0;
      if (d.flat) o.scale.z = d.flat;
      // the hall is dark: like the machines, the paint gives off a little of itself
      o.traverse((n) => { if (n.isMesh) {
        n.material = n.material.clone(); const m = n.material;
        if (m.map && !m.emissiveMap) { m.emissiveMap = m.map; m.emissive.set(0xffffff); m.emissiveIntensity = d.glow; }
        if (d.holo) hologram(m, h);
      } });
      if (d.hung) {   // two drop rods up into the dark, so the truss hangs from something
        const rod = new T.MeshBasicMaterial({color: 0x07050c}), up = 16 - d.y - h;
        for (const k of [-1, 1]) { const r = new T.Mesh(new T.BoxGeometry(0.06, up, 0.06), rod); r.position.set(k * d.w * 0.4, h + up / 2, 0); o.add(r); }
      }
      group.add(o);
    }).catch((e) => console.error('arcade hall: ' + d.file + ' did not load', e));
  }
}

// the rocket over the plinth is delivered solid: above the plinth it turns see-through and lights up, like a projection
function hologram(m, h) {
  const cut = {value: h * 0.385};
  m.transparent = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.uCut = cut;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHoloY;').replace('#include <project_vertex>', '#include <project_vertex>\nvHoloY = (modelMatrix * vec4(transformed, 1.0)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHoloY;\nuniform float uCut;').replace('#include <opaque_fragment>', `float holo = smoothstep(uCut, uCut + 0.12, vHoloY);
      outgoingLight = mix(outgoingLight, outgoingLight * 0.8 + vec3(0.05, 0.75, 1.0) * 0.55, holo);
      diffuseColor.a *= mix(1.0, 0.58 + 0.12 * sin(vHoloY * 70.0), holo);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'arcade-hologram';
}
