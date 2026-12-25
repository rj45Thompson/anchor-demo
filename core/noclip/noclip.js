// core/noclip: the CHECKER. Counts, frame by frame, the body parts that are inside a wall, the floor, the ceiling, the camera
// or another body, and says which creature, in which animation state, where. It knows nothing about any one game: the game hands it
//   world: { push(x, z, r, out) -> out.x/out.z = how far the ball has to move to be clear of the walls, floorY, ceilY }
//   camera: { x, y, z, near }
//   bodies: [{ id, label, state, points: [{ x, y, z, r, part, vis }]   (vis = the part is in the picture: the number that counts is the visible one), solid: true|false }]   (solid false = a hand or a weapon: walls and floor only)
// and calls sample() once per frame. report() gives the worst rows first.
const TOL = { wall: 0.03, floor: 0.04, ceiling: 0.04, camera: 0.0, body: 0.04 };

export function createNoclip(opts = {}) {
  const rows = new Map(), out = { x: 0, z: 0 };
  let frames = 0, hitFrames = 0, visHitFrames = 0, frameVis = false;
  const byLabel = new Map();
  const pending = [];
  const note = (kind, b, p, depth, t) => {
    const key = `${b.label}|${b.state}|${kind}`;
    let r = rows.get(key);
    if (!r) { r = { label: b.label, state: b.state, kind, frames: 0, max: 0, part: '', firstT: t }; rows.set(key, r); }
    r.frames++; r.vis = (r.vis || 0) + (p.vis ? 1 : 0); if (p.vis) frameVis = true;
    const L = byLabel.get(b.label) || { label: b.label, frames: 0, visFrames: 0, max: 0 }; byLabel.set(b.label, L); L.frames++; if (p.vis) L.visFrames++; if (depth > L.max) L.max = depth;
    if (depth > r.max) { r.max = depth; r.part = p.part; if (depth > (opts.shotDepth ?? 0.1) && !r.shot) { r.shot = true; pending.push(key); } }
  };
  function sample({ world, camera, bodies, t = 0 }) {
    frames++; let hit = false; frameVis = false;
    const near = (camera?.near ?? 0.1) + 0.12;
    for (const b of bodies) {
      let was = false;
      for (const p of b.points) {
        out.x = 0; out.z = 0; world.push(p.x, p.z, p.r, out);
        const w = Math.hypot(out.x, out.z);
        if (w > TOL.wall) { note('wall', b, p, w, t); was = true; }
        if (world.floorY != null && world.floorY - (p.y) > TOL.floor) { note('floor', b, p, world.floorY - p.y, t); was = true; }
        if (world.ceilY != null && p.y + p.r - world.ceilY > TOL.ceiling) { note('ceiling', b, p, p.y + p.r - world.ceilY, t); was = true; }
        if (b.solid !== false && camera) {
          const d = Math.hypot(p.x - camera.x, p.y - camera.y, p.z - camera.z);
          if (d < p.r + near) { note('camera', b, p, p.r + near - d, t); was = true; }
        }
      }
      if (b.solid !== false) for (const o of bodies) {
        if (o === b || o.solid === false || o.id >= b.id) continue;   // each pair once
        let worst = 0, wp = null;
        for (const p of b.points) for (const q of o.points) { const pen = (p.r + q.r) * 0.9 - Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); if (pen > worst) { worst = pen; wp = p; } }
        if (worst > TOL.body) { note('body', b, wp, worst, t); was = true; }
      }
      hit ||= was;
    }
    if (hit) hitFrames++;
    if (frameVis) visHitFrames++;
  }
  const report = (n = 10) => ({
    frames, hitFrames, visHitFrames, byLabel: [...byLabel.values()].sort((a, b) => b.visFrames - a.visFrames),
    top: [...rows.values()].sort((a, b) => b.frames * (1 + b.max) - a.frames * (1 + a.max)).slice(0, n),
    all: rows.size,
  });
  return { sample, report, takePending: () => pending.splice(0), rows };
}
