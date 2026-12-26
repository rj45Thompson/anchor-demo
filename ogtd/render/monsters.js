// The painted monsters: SDXL sprites (assets/monsters/, see assets/art/SOURCES.txt) drawn as upright billboards with
// squash-and-stretch, a hit flash and a soft contact shadow. Reads nothing from the rules but the creep's type and rank.
import * as THREE from 'three';

// height in tiles (a tower tile = 1), gait: how hard it bobs and squashes, hop: seconds per hop at road speed
export const LOOK = {
  runner:   { h: 0.9, bob: 0.10, sq: 0.14, hop: 0.16 },
  brute:    { h: 1.3, bob: 0.05, sq: 0.07, hop: 0.42 },
  flyer:    { h: 0.95, bob: 0.0,  sq: 0.10, hop: 0.2, air: 0.95 },
  medic:    { h: 1.1, bob: 0.07, sq: 0.08, hop: 0.34 },
  splitter: { h: 1.15, bob: 0.04, sq: 0.16, hop: 0.30 },
  burrower: { h: 1.0, bob: 0.06, sq: 0.10, hop: 0.26 },
  warden:   { h: 1.2, bob: 0.04, sq: 0.06, hop: 0.40 },
  mini:     { h: 0.6, bob: 0.10, sq: 0.18, hop: 0.18 },
  thief:    { h: 0.8, bob: 0.12, sq: 0.16, hop: 0.10 },       // the gold thief: the Zippit picture, small and golden
  bossBrute:   { h: 2.5, bob: 0.03, sq: 0.04, hop: 0.6 },
  bossQueen:   { h: 2.5, bob: 0.03, sq: 0.05, hop: 0.55 },
  bossWyrm:    { h: 2.4, bob: 0.0,  sq: 0.06, hop: 0.3, air: 1.1 },
  bossWarlord: { h: 2.4, bob: 0.04, sq: 0.05, hop: 0.5 },
  bossTitan:   { h: 2.7, bob: 0.02, sq: 0.03, hop: 0.7 },
};
export const isSprite = (c) => !!(c.type && LOOK[c.type]);

export class Monsters {
  constructor(touch) { this.touch = touch; this.mats = {}; this.ready = false; this.meta = null; this.img = null; this.shadowTex = this.blob(); }
  url(n) { return new URL(`../assets/monsters/${n}`, import.meta.url).href; }
  async load() {
    try {
      this.meta = await (await fetch(this.url('monsters.json'))).json();
      const sheet = this.touch ? 'monsters_low.webp' : 'monsters.webp';
      const tex = await new THREE.TextureLoader().loadAsync(this.url(sheet));
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      this.tex = tex; this.img = tex.image;
      const cols = this.meta.cols;
      for (const [id, [cx, cy]] of Object.entries(this.meta.cells)) {
        const t = tex.clone(); t.needsUpdate = true; t.repeat.set(1 / cols, 1 / cols); t.offset.set(cx / cols, 1 - (cy + 1) / cols);
        this.mats[id] = new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: 0.3, depthWrite: false });
      }
      this.flashMats = {};
      if (this.mats.runner) this.mats.thief = new THREE.SpriteMaterial({ map: this.mats.runner.map, color: 0xffcf3a, transparent: true, alphaTest: 0.3, depthWrite: false });    // the same painted Zippit, tinted gold
      for (const [id, m] of Object.entries(this.mats)) this.flashMats[id] = new THREE.SpriteMaterial({ map: m.map, color: 0xffffff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.3 });
      if (this.flashMats.runner) this.flashMats.thief = this.flashMats.runner;
      this.ready = true;
    } catch (e) { console.warn('monster sheet', e.message); }
  }
  // a plain soft dark spot for the contact shadow (a shadow, not art)
  blob() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(20,12,4,.55)'); g.addColorStop(1, 'rgba(20,12,4,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // cell rectangle on the 2D sheet (for the overlay's puffs and coins and the banner portraits)
  cell(id) {
    const m = this.meta; if (!m || !m.cells[id] || !this.img) return null;
    const k = this.img.width / m.cols; const [cx, cy] = m.cells[id];
    return [cx * k, cy * k, k, k];
  }
  make(c) {
    const look = LOOK[c.type], mat = this.mats[c.type];
    if (!mat) return null;
    const g = new THREE.Group();
    const size = look.h * (c.rank === 'elite' ? 1.32 : 1);
    const sp = new THREE.Sprite(mat); sp.center.set(0.5, 0.04); sp.scale.set(size, size, 1); sp.renderOrder = 5;
    const fl = new THREE.Sprite(this.flashMats[c.type]); fl.center.set(0.5, 0.04); fl.scale.set(size, size, 1); fl.renderOrder = 6;
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; sh.scale.setScalar(size * 0.85); sh.renderOrder = 1;
    g.add(sh, sp, fl);
    g.userData = { sprite: sp, flash: fl, shadow: sh, size, look, height: size, phase: (c.id * 0.37) % 6.28 };
    return g;
  }
  // per frame: hop, squash, hit flash; moveK = how fast it is going relative to road speed, face = +1/-1 on screen
  animate(e, c, t, flashK, moveK, face, dive) {
    const u = e.obj.userData, L = u.look, sp = u.sprite, ph = u.phase + t / Math.max(0.08, L.hop) * Math.max(0.3, moveK) * Math.PI;
    const s = Math.sin(ph), hop = Math.abs(s);
    const k = c.down > 0 ? 0 : 1;
    let sx = 1 + L.sq * s * 0.5, sy = 1 - L.sq * s * 0.5 + L.sq * 0.4 * hop;
    sp.position.y = (L.air ? (L.air - 0.9 + Math.sin(ph * 0.5) * 0.08) * u.size * 0.4 : 0) + hop * L.bob * u.size * k;
    if (flashK > 0) { sx *= 1 + 0.18 * flashK; sy *= 1 - 0.14 * flashK; }
    if (dive > 0) { sy *= 1 - 0.62 * dive; sx *= 1 + 0.2 * dive; }
    sp.scale.set(u.size * sx * face, u.size * sy, 1);
    u.flash.position.copy(sp.position); u.flash.scale.copy(sp.scale);
    if (u.sil) { u.sil.position.copy(sp.position); u.sil.scale.copy(sp.scale); }
    u.flash.material.opacity = Math.max(0, flashK) * 0.75;
    u.shadow.scale.setScalar(u.size * (0.85 + (L.air ? 0.15 : 0) - hop * 0.12));
    u.shadow.material.opacity = L.air ? 0.5 : 1;
  }
}
