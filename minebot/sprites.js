// The game's art: the models in models/, photographed once at load from above and a little in front, then drawn on the 2D field like any
// sprite. If they cannot load (no WebGL, offline) the field keeps its plain shapes. ready() is null until they are in.
let art = null;
export const ready = () => art;
export async function load() {
  const [THREE, {GLTFLoader}, {MeshoptDecoder}, {RoomEnvironment}] = await Promise.all([import('three'), import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'), import('three/addons/environments/RoomEnvironment.js')]);
  const S = 128, r = new THREE.WebGLRenderer({alpha: true, antialias: true, preserveDrawingBuffer: true}); r.setSize(S, S, false); r.setPixelRatio(1);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.35;
  const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment()).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-2, 5, 3); scene.add(sun);
  const cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.01, 20);
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const shoot = async (file, frames = 1) => {
    const o = (await loader.loadAsync(new URL('./models/' + file, import.meta.url).href)).scene, spin = new THREE.Group();
    const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2;
    o.position.sub(c); spin.add(o); scene.add(spin);
    const k = R * 0.92; Object.assign(cam, {left: -k, right: k, top: k, bottom: -k}); cam.position.set(0, R * 3.2, R * 2.1); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    const out = [];
    for (let i = 0; i < frames; i++) {
      spin.rotation.y = i / frames * Math.PI * 2; r.render(scene, cam);
      const cv = document.createElement('canvas'); cv.width = cv.height = S; cv.getContext('2d').drawImage(r.domElement, 0, 0); out.push(cv);
    }
    scene.remove(spin); return out;
  };
  const got = {drone: await shoot('mining-drone-you.glb', 16), turret: (await shoot('defence-turret.glb'))[0],
    pirate: await shoot('pirate-raider.glb', 16), armoured: await shoot('armoured-pirate.glb', 16), base: (await shoot('base-station.glb'))[0],
    rocks: [(await shoot('asteroid-small.glb'))[0], (await shoot('asteroid-medium.glb'))[0], (await shoot('asteroid-large.glb'))[0]]};
  r.dispose(); r.forceContextLoss();
  art = got;
}
