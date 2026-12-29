// clear view: nothing stands between the camera and the player. A door frame, a machine on the open floor or a board that comes between
// them fades out and comes back once the player has walked on. No import of three (node tests load the hall's modules).
//   const c = createClearView();  c.add(spot, object, halfWidth, height)  c.tick(dt, player, camera)  c.k(spot) -> 1 solid .. 0 gone
// player and camera are in the hall's own coordinates ({x, z} and {x, y, z}).
export function between(o, p, cam) {
  if (Math.hypot(o.x - p.x, o.z - p.z) < 3.6) return true;   // the player stands in or at a door (or between two): their frames are out of the picture, whichever side of them the camera is on
  if (o.z < p.z + 0.35 || o.z > cam.z + 0.6 || cam.z - p.z < 0.5) return false;
  const t = Math.min(1, (o.z - p.z) / (cam.z - p.z)), x = p.x + (cam.x - p.x) * t, feet = 0.1 + (cam.y - 0.1) * t;   // the lowest line of sight: from the camera to the feet
  return Math.abs(x - o.x) < o.half + 0.7 && feet < o.h + 0.35;
}
export function createClearView() {
  const all = new Map();
  function add(spot, obj, half, h) {
    let o = all.get(spot); if (!o) all.set(spot, o = {x: spot.x, z: spot.z, half, h, k: 1, objs: [], mats: []});
    // its own copy of each material, see-through from the start: switching that on later would rebuild the shader in the middle of a walk
    const own = new Map();
    obj.traverse((n) => { if (!n.isMesh || Array.isArray(n.material)) return;
      if (!own.has(n.material)) { const m = n.material.clone(); m.onBeforeCompile = n.material.onBeforeCompile; m.customProgramCacheKey = n.material.customProgramCacheKey; m.transparent = true; own.set(n.material, m); o.mats.push([m, m.opacity]); }
      n.material = own.get(n.material); });
    o.objs.push(obj); show(o);
  }
  function show(o) { for (const g of o.objs) g.visible = o.k > 0.02; for (const [m, base] of o.mats) m.opacity = base * o.k; }
  return {add, k: (spot) => all.has(spot) ? all.get(spot).k : 1,
    tick(dt, p, cam) {
      for (const o of all.values()) {
        const to = between(o, p, cam) ? 0 : 1; if (o.k === to) continue;
        o.k += (to - o.k) * Math.min(1, dt * 9); if (Math.abs(to - o.k) < 0.02) o.k = to; show(o);
      }
    }};
}
