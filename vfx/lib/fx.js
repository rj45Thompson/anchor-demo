// fx.js - the shared effect library: particle effects baked from the owner's purchased VFX packs (see CREDITS.md).
//
//   import {loadFx} from '../vfx/lib/fx.js';
//   const fx = await loadFx(THREE, scene, ['fire', 'impact']);
//   fx.play('explosion', {position: p, scale: 4});      // scale 1 is about 2 world units across
//   const h = fx.play('smoke', {follow: enginePart}); h.stop();   // looping effects: stop them yourself
//   fx.update(dt, camera);                               // once a frame, after the camera has moved
//   await fx.warm(renderer, scene, camera);              // optional, behind the loading screen
//
// THREE is whatever the game already uses: r128 global, r175 module or three.webgpu.js. A game with classic scripts:
//   const {loadFx} = await import('../vfx/lib/fx.js');
import {Shuriken} from '../shuriken.js';

export const FAMILIES = {
  fire: ['explosion', 'explosion-small', 'flak', 'muzzle', 'fire', 'smoke'],
  impact: ['sparks', 'stars', 'blood', 'splash', 'dust'],
  shock: ['zap', 'discharge', 'tesla', 'orb'],
  magic: ['hit-water', 'hit-ice', 'hit-nature', 'hit-poison', 'hit-light', 'hit-dark'],
  reward: ['pickup', 'levelup', 'heal'],
  pixel: ['px-explosion', 'px-hit', 'px-splash', 'px-fire'],
};

const isPhone = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export class Fx extends Shuriken {
  constructor(T, opts = {}) {
    super(T, opts);
    this.phone = opts.phone ?? isPhone();
    // the WebGPU build blends additive light in linear space, which reads brighter
    this.baseGain = opts.gain ?? (T.TSL ? 0.8 : 1);
    this.families = new Map();
  }
  /** Load more families (each is one JSON and one image). Safe to call twice for the same family. */
  add(families) {
    return Promise.all([].concat(families).map((f) => {
      if (!FAMILIES[f]) throw new Error(`vfx: no family "${f}" (there are: ${Object.keys(FAMILIES).join(', ')})`);
      if (!this.families.has(f)) this.families.set(f, this._family(f));
      return this.families.get(f);
    })).then(() => this);
  }
  async _family(f) {
    const url = new URL(`./${f}.json`, import.meta.url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`vfx: ${res.status} for ${url}`);
    const doc = await res.json(), T = this.T;
    const map = await new T.TextureLoader().loadAsync(new URL(this.phone ? doc.atlas.phone : doc.atlas.file, url).href);
    if (doc.atlas.pixelated) { map.magFilter = map.minFilter = T.NearestFilter; map.generateMipmaps = false; }
    for (const [name, def] of Object.entries(doc.effects)) this.register(name, def, {atlas: map});
  }
  /** Start an effect. Options: position, scale (1 = about 2 world units), quaternion, follow, tint [r,g,b], gain, opacity, speed. */
  play(name, opts = {}) {
    const fx = this.effects.get(name);
    if (!fx) throw new Error(`vfx: no effect "${name}" (is its family loaded?)`);
    return super.play(name, {...opts, scale: (opts.scale ?? 1) * fx.def.unit, gain: (opts.gain ?? 1) * this.baseGain});
  }
}

/** One line: load the families you need and get a player whose batches live in `parent` (normally the scene). */
export function loadFx(THREE, parent, families = ['fire'], opts = {}) {
  return new Fx(THREE, {parent, ...opts}).add(families);
}
