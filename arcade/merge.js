// phone-speed: many small static pieces, one draw. The hall's neon tubes and glows and each cabinet's screen backs, lit edges and floor
// glows differ only in colour and opacity, so the pieces with one look are baked into one mesh, the colour and opacity carried in the
// vertices (RJ 12-15 "the arcade is laggy on phone": 154 draw calls a frame, most of them these). The picture is the same; three.js just
// walks, sorts and draws ~80 fewer objects a frame, which is what a phone's CPU was spending its frame on.
// No import of three here (node tests load the hall's modules): T is the THREE namespace.
//   mergeStatic(T, into, from[]) -> number of meshes removed. Takes every visible plain Mesh under the groups in `from` (not a loaded model:
//   call it before those are added), except one marked userData.keep (it is animated), and adds the baked meshes to `into`.
function* mergeSteps(T, into, from) {   // yields between the pieces: mergeStatic runs it through at once, mergeStaticAsync gives a frame back between them
  into.updateWorldMatrix(true, false); for (const top of from) top.updateWorldMatrix(true, true);   // parents too: a group just built has none yet
  const inv = new T.Matrix4().copy(into.matrixWorld).invert(), buckets = new Map();
  for (const top of from) top.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.userData.keep || Array.isArray(o.material)) return;
    for (let p = o; p; p = p.parent) { if (!p.visible) return; if (p === top) break; }
    const m = o.material;
    // a basic material's look without its colour and opacity; a lit (standard) material only merges with itself
    const key = m.isMeshBasicMaterial ? ['b', m.map ? m.map.uuid : '-', m.blending, m.transparent, m.depthWrite, m.depthTest, m.colorWrite, m.fog, m.side, o.renderOrder].join()
      : m.isMeshStandardMaterial ? 's' + m.uuid + ',' + o.renderOrder : null;
    if (!key) return;
    if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(o);
  });
  let gone = 0;
  for (const [key, list] of buckets) {
    if (list.length < 2) continue;
    const basic = key[0] === 'b', first = list[0].material, alpha = basic && first.transparent;
    const pos = [], nrm = [], uv = [], col = [], mtx = new T.Matrix4();
    for (const o of list) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(mtx.multiplyMatrices(inv, o.matrixWorld));
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, c = o.material.color, a = o.material.opacity;
      for (let i = 0; i < P.count; i++) {
        pos.push(P.getX(i), P.getY(i), P.getZ(i));
        if (N) nrm.push(N.getX(i), N.getY(i), N.getZ(i)); else nrm.push(0, 1, 0);
        uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
        if (basic) { col.push(c.r, c.g, c.b); if (alpha) col.push(a); }
      }
      g.dispose(); o.parent.remove(o); gone++; yield;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    let mat = first;
    if (basic) { geo.setAttribute('color', new T.Float32BufferAttribute(col, alpha ? 4 : 3)); mat = first.clone(); mat.color.set(0xffffff); mat.opacity = 1; mat.vertexColors = true; }
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, mat); mesh.renderOrder = list[0].renderOrder; mesh.name = 'merged'; mesh.matrixAutoUpdate = false; into.add(mesh);
    gone--; yield;
  }
  return gone;
}
export function mergeStatic(T, into, from) { const it = mergeSteps(T, into, from); for (let r = it.next(); ; r = it.next()) if (r.done) return r.value; }
export async function mergeStaticAsync(T, into, from, slice) { const it = mergeSteps(T, into, from); for (let r = it.next(); ; r = it.next()) { if (r.done) return r.value; await slice(); } }
