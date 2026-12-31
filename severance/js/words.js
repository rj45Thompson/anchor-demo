// The big moments, in real lettering (ui/words/, rendered in Blender by tools/make-letters.py) and staged: the picture
// letterboxes, the word slams in and then beats like a pulse.
const KEYS = ['dont-move', 'freeze', 'now', 'waking', 'leaving', 'above-you', 'you-moved', 'it-heard-you', 'it-reached-you', 'they-got-on-you'];
const out = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

export class Words {
  constructor(load = true) {
    this.img = {}; this.key = null; this.t = 0; this.held = false; this.bars = 0; this.hit = null;
    this.lit = {};   // the word with its red glow, drawn once: blurring it on every frame held the picture up for a quarter of a second
    if (load) for (const k of KEYS) { const i = new Image(); i.src = `ui/words/${k}.webp`; this.img[k] = i; i.decode?.().catch(() => {}); }
  }

  glow(key) {
    if (this.lit[key]) return this.lit[key];
    const im = this.img[key];
    if (!im || !im.complete || !im.naturalWidth) return null;
    const w = Math.min(1100, im.naturalWidth), h = Math.round(w * im.naturalHeight / im.naturalWidth), m = Math.round(w * 0.05);
    const c = document.createElement('canvas'); c.width = w + m * 2; c.height = h + m * 2;
    const x = c.getContext('2d');
    x.shadowColor = 'rgba(190,0,0,.85)'; x.shadowBlur = m * 0.8;
    x.drawImage(im, m, m, w, h);
    return (this.lit[key] = { c, w, h, m });
  }

  // one word a call, in the quiet of the title: made, and handed to the card with a drop of ink nobody sees
  warm(g) {
    const k = KEYS.find((q) => !this.lit[q]);
    const l = k && this.glow(k);
    if (l) { g.save(); g.globalAlpha = 0.004; g.drawImage(l.c, 0, 0, 2, 2); g.restore(); }
    return !!k;
  }

  // call every frame the word should be up. k: how much of the hold is left, 0..1, or null
  hold(key, k = null, sub = '') {
    if (this.key !== key) { this.key = key; this.t = 0; }
    this.held = true; this.k = k; this.sub = sub;
  }

  // once: a word that hits and fades by itself
  slam(key, life = 2.2) { this.hit = { key, t: 0, life }; }
  clear() { this.key = null; this.hit = null; this.bars = 0; }

  one(g, key, W, H, t, alpha, y) {
    const im = this.img[key];
    const l = this.glow(key);
    if (!l) return 0;
    const ar = im.naturalWidth / im.naturalHeight;
    let w = Math.min(W * 0.8, H * 0.34 * ar);
    // sideways the word is as high up as the life bars top left: it stays between them and the pause button
    const u = Math.min(W, H) / 100, life = 20 + u * 26;
    if (y - w / ar / 2 < 20 + u * 10) w = Math.min(w, W - life * 2);
    const slam = 1 + 0.6 * (1 - out(t / 0.2)), pulse = 1 + 0.02 * Math.pow(Math.max(0, Math.sin(t * 4.2)), 6);
    w *= slam * pulse;
    const h = w / ar, shake = t < 0.3 ? (1 - t / 0.3) * H * 0.012 : 0;
    const x = (W - w) / 2 + (Math.random() - 0.5) * shake, top = y - h / 2 + (Math.random() - 0.5) * shake;
    g.save();
    g.globalAlpha = alpha * Math.min(1, t / 0.07);
    const r = g.createRadialGradient(W / 2, y, 0, W / 2, y, w * 0.62);
    r.addColorStop(0, 'rgba(0,0,0,.72)'); r.addColorStop(0.6, 'rgba(30,0,0,.42)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, y - w * 0.62, W, w * 1.24);   // all of the shade, or it ends in a line across the picture
    const q = w / l.w;
    g.drawImage(l.c, x - l.m * q, top - l.m * q, l.c.width * q, l.c.height * q);
    g.restore();
    return h / slam;
  }

  draw(g, W, H, dt, u, text) {
    this.bars += ((this.held ? 1 : 0) - this.bars) * Math.min(1, dt * (this.held ? 14 : 5));
    if (this.bars > 0.01) {
      const b = H * 0.085 * this.bars;
      g.fillStyle = '#000'; g.fillRect(0, 0, W, b); g.fillRect(0, H - b, W, b);
    }
    const y = H * 0.24;
    if (this.held && this.key) {
      this.t += dt;
      const h = this.one(g, this.key, W, H, this.t, 1, y);
      if (this.sub) text(this.sub, W / 2, y + h / 2 + u * 6, u * 4.4, '#d9cfb8', W * 0.8);
      if (this.k !== null && this.k > 0) {
        const lw = W * 0.34 * Math.min(1, this.k);
        g.fillStyle = 'rgba(232,220,190,.75)'; g.fillRect((W - lw) / 2, y + h / 2 + u * 9, lw, Math.max(2, u * 0.7));
      }
    } else this.key = null;
    if (this.hit) {
      const s = this.hit;
      s.t += dt;
      if (s.t > s.life) this.hit = null;
      else if (!this.held) this.one(g, s.key, W, H, s.t, Math.min(1, (s.life - s.t) * 2.2), H * 0.34);
    }
    this.held = false;
  }
}
