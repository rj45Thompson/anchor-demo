// core/punch/shake.js: screen shake for a three.js camera without moving the camera: the picture is shifted by a few pixels that die away. Nothing imported, `three` not needed.
// const shake = new Shake(); shake.add(px); each frame: shake.draw(camera, width, height, dt, () => renderer.render(scene, camera));   (px: the first swing, in page pixels)
// The shift is there only while the picture is drawn, so touches, signs and things placed from screen positions stay where they are.
export class Shake {
  constructor({ life = 0.28, hz = 17, most = 16 } = {}) { this.life = life; this.hz = hz; this.most = most; this.px = 0; this.t = 0; this.n = 0; }
  /** A hit of so many pixels; hits in one moment do not add up, the strongest counts. dir {x, y}: the way of the blow (y up), otherwise it alternates. */
  add(px, dir = null) { px = Math.min(this.most, px); if (px <= this.now()) return; this.px = px; this.t = 0; this.n++; const a = dir && (dir.x || dir.y) ? Math.atan2(-dir.y, dir.x) : this.n * 2.4; this.dx = Math.cos(a); this.dy = Math.sin(a); }
  now() { return this.px * Math.max(0, 1 - this.t / this.life) ** 2; }
  step(dt) { this.t += dt; const a = this.now(); if (a < 0.2) { this.px = 0; return [0, 0]; } const w = Math.cos(this.t * this.hz * 6.2832), v = Math.sin(this.t * this.hz * 5.1) * 0.4; return [a * (this.dx * w - this.dy * v), a * (this.dy * w + this.dx * v)]; }
  draw(camera, w, h, dt, render) { const [x, y] = this.step(dt); if (!x && !y) return render(); camera.setViewOffset(w, h, x, y, w, h); try { return render(); } finally { camera.clearViewOffset(); } }
}
