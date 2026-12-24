// core/cloth/three.js: draws a Cloth with three.js. It is given THREE rather than importing it, so it works with whichever
// three.js the game already loads (r128 as a global, 0.175 or 0.182 as a module). It only uses what r128 has.
//
//   import {Cloth} from '../core/cloth/cloth.js';
//   import {makeClothMesh} from '../core/cloth/three.js';
//   const cloth = new Cloth({cols: 12, rows: 16, width: 0.6, height: 0.9});
//   const cape = makeClothMesh(THREE, cloth, new THREE.MeshStandardMaterial({map, side: THREE.DoubleSide}));
//   scene.add(cape);
//   // every frame, after pins and colliders have moved:  cloth.step(dt); cape.update();
//   // when it is no longer needed:                          cape.dispose();

export function makeClothMesh(THREE, cloth, material) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(cloth.positions, 3);   // the cloth's own drawing copy: no copy each frame
  const normal = new THREE.BufferAttribute(new Float32Array(cloth.count * 3), 3);
  if (THREE.DynamicDrawUsage !== undefined) { position.setUsage(THREE.DynamicDrawUsage); normal.setUsage(THREE.DynamicDrawUsage); }
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setAttribute('uv', new THREE.BufferAttribute(cloth.uvs(), 2));
  geometry.setIndex(new THREE.BufferAttribute(cloth.indices(), 1));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;   // the box it started in is wrong the moment it moves
  mesh.update = () => {
    cloth.sync();
    cloth.computeNormals(normal.array);
    position.needsUpdate = true; normal.needsUpdate = true;
  };
  mesh.dispose = () => geometry.dispose();
  mesh.update();
  return mesh;
}
