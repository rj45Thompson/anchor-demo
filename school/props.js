// The lab's props, each a slot. null: the stand-in that school/lab.js draws. To swap one in, put its .glb beside the hall's models and
// name it here, e.g.  coil: {glb: 'tesla-coil.glb', h: 5.9}   (arcade/models/tesla-coil.glb, scaled to h metres high). Nothing else changes.
// Optional: yaw (radians, added to each place's own turn).
export const PROPS_3D = {
  coil: {glb: 'tesla-coil.glb', h: 6.1},         // the two Tesla coils in the back corners
  flask: {glb: 'flask-set.glb', h: 1.0},        // the eight flasks on the benches
  bench: {glb: 'lab-bench.glb', h: 1.3},        // the two benches down the side walls
  chalkboard: {glb: 'chalkboard.glb', h: 5.0, yaw: -1.5708},   // on the back wall, right of the sign
};
