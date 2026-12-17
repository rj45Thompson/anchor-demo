// The lab's props, each a slot. null: the stand-in that school/lab.js draws. To swap one in, put its .glb beside the hall's models and
// name it here, e.g.  coil: {glb: 'tesla-coil.glb', h: 5.9}   (arcade/models/tesla-coil.glb, scaled to h metres high). Nothing else changes.
// Optional: yaw (radians, added to each place's own turn).
export const PROPS_3D = {
  coil: null,         // the two Tesla coils in the back corners
  flask: null,        // the eight flasks on the benches
  bench: null,        // the two benches down the side walls
  chalkboard: null,   // on the back wall, right of the sign
};
