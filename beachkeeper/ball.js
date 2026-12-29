// The Beach Keeper volleyball: a cube blown up to a sphere, so every one of the six sides carries three clean panels like a real volleyball; the seams are pressed into the shape and stay sharp however close the ball comes.
import * as T from 'three';
const LOOK = {
  normal: { cols: ['#ffc81e', '#fffaf0', '#1f6fd8'], seam: '#5b3a1c' },
  heavy: { cols: ['#8a4a22', '#6d3717', '#a35c2c'], seam: '#2c1508' },
  golden: { cols: ['#ffd84a', '#fff1a6', '#ffb81e'], seam: '#a8650c' },
};
export function ballGeometry(r, n = 27) {
  const g = new T.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, uv = g.attributes.uv, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const f = (q) => Math.tan(q * Math.PI / 4); v.set(f(v.x), f(v.y), f(v.z)).normalize();   // even spacing over the sphere
    const side = Math.floor(i / (p.count / 6)), u = side > 3 ? uv.getY(i) : uv.getX(i), w = side > 3 ? uv.getX(i) : uv.getY(i), e = Math.min(u, 1 - u, w, 1 - w, Math.abs(u - 1 / 3), Math.abs(u - 2 / 3)); v.multiplyScalar(r * (e < 0.012 ? 0.968 : 1)); p.setXYZ(i, v.x, v.y, v.z);
  }
  const smooth = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); v.toArray(smooth, i * 3); } g.setAttribute('normal', new T.BufferAttribute(smooth, 3));
  // neighbouring sides turn their panels by a quarter, and start with another colour (one strip of three pictures)
  const at = g.attributes.uv, per = p.count / 6; for (let s = 0; s < 6; s++) for (let i = s * per; i < (s + 1) * per; i++) { const u = at.getX(i), w = at.getY(i), a = s > 3 ? [w, u] : [u, w]; at.setXY(i, (a[0] + (s >> 1)) / 3, a[1]); }
  g.clearGroups(); return g;
}
export function ballMaterial(kind) {
  const { cols, seam } = LOOK[kind], S = 384, c = document.createElement('canvas'); c.width = S * 3; c.height = S; const x = c.getContext('2d');
  for (let s = 0; s < 3; s++) for (let k = 0; k < 3; k++) {
    const x0 = s * S + k * S / 3, w = S / 3; x.fillStyle = cols[(k + s) % 3]; x.fillRect(x0, 0, w + 1, S);
    const sh = x.createLinearGradient(x0, 0, x0 + w, 0); sh.addColorStop(0, 'rgba(70,35,10,.38)'); sh.addColorStop(0.14, 'rgba(70,35,10,0)'); sh.addColorStop(0.86, 'rgba(70,35,10,0)'); sh.addColorStop(1, 'rgba(70,35,10,.38)'); x.fillStyle = sh; x.fillRect(x0, 0, w, S);   // the panels bulge a little
    x.strokeStyle = seam; x.lineWidth = 7; x.strokeRect(x0, 0, w, S);
  }
  if (kind === 'heavy') { x.fillStyle = '#ffe9b8'; for (let s = 0; s < 3; s++) for (const dx of [-44, 44]) { const cx = (s + 0.5) * S + dx, cy = S / 2 + 20; x.fillRect(cx - 28, cy - 6, 56, 48); for (let i = 0; i < 4; i++) x.fillRect(cx - 28 + i * 15, cy - 50, 11, 46); x.fillRect(cx + (dx < 0 ? 26 : -38), cy + 4, 12, 26); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return new T.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: kind === 'golden' ? 0.4 : 0.16 });
}
