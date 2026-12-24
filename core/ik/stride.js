// core/ik/stride.js: how fast the animation's own feet move over the ground. A walk clip carries a speed number, but it is an estimate; if the root moves at
// a different speed than the planted foot moves BACK under the body, the foot slides. This measures the real number from the clip itself, so the game can set
// the playback speed to rootSpeed / footSpeed and the planted foot stands still in the world.
//
//   const footSpeed = measureFootSpeed(THREE, root, actor, 'walk');         // metres per second at the character's size, once per clip (cache it)
//   actor.play('walk', {speed: rootSpeed / footSpeed});                     // playback faster or slower so the feet match the ground speed
// Needs a fresh actor in its bind pose standing at the origin facing +z (do it right after creating the Actor, before the game moves the root).

export function measureFootSpeed(THREE, root, actor, clip, {seconds = 4, groundFrac = 0.3} = {}) {
  const feet = []; root.traverse((o) => { if (o.name && /(Left|Right)Foot$/.test(o.name)) feet.push(o); });
  if (feet.length < 2) throw new Error('measureFootSpeed: needs LeftFoot and RightFoot bones');
  const savedPos = root.position.clone(), savedRot = root.rotation.y; root.position.set(0, 0, 0); root.rotation.y = 0;
  actor.play(clip); const v = new THREE.Vector3(), DT = 1 / 60, n = Math.round(seconds / DT), z = [[], []], y = [[], []];
  for (let i = 0; i < n; i++) { actor.update(DT); root.updateMatrixWorld(true); feet.slice(0, 2).forEach((f, k) => { v.setFromMatrixPosition(f.matrixWorld); z[k].push(v.z); y[k].push(v.y); }); }
  const speeds = [];
  for (let k = 0; k < 2; k++) {
    const sorted = [...y[k]].sort((a, b) => a - b), limit = sorted[Math.floor(sorted.length * groundFrac)];   // the lowest 30% of the heights: the foot is on the ground
    for (let i = 1; i < n; i++) if (y[k][i] <= limit && y[k][i - 1] <= limit) speeds.push(-(z[k][i] - z[k][i - 1]) / DT);   // backwards under the body = forward ground speed
  }
  speeds.sort((a, b) => a - b); const speed = speeds.length ? speeds[Math.floor(speeds.length / 2)] : 0;
  actor.tracks.length = 0; root.position.copy(savedPos); root.rotation.y = savedRot; root.updateMatrixWorld(true);
  return Math.abs(speed);
}
