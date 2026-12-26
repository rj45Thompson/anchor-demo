// The renderer both stages use (the full one in stage3d.js and the level 4 one in stagelite.js), in a file of its own so that one failing to load does not take the other with it.
import * as THREE from "three/webgpu";

// `forceWebGL` keeps the band on WebGL 2 when the highway was asked to be (?backend=gl).
export async function startRenderer(canvas, forceWebGL) {
  const make = (gl) => new THREE.WebGPURenderer({ canvas, alpha: true, antialias: true, forceWebGL: gl, powerPreference: "high-performance" });
  let renderer = make(forceWebGL);
  try {
    await renderer.init();
  } catch (e) {
    if (forceWebGL) throw e;
    renderer.dispose();
    renderer = make(true);
    await renderer.init();
  }
  return renderer;
}

