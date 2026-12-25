"""The marks on the aeroplanes, painted by this checkout and by another commit: every decal must be the same to the last number, and how long each took.
py -3 dday/tests/markings.py [commit be348a80]   (needs a turn)"""
import sys, functools, http.server, threading, pathlib, subprocess, os
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; OLD = sys.argv[1] if len(sys.argv) > 1 else 'be348a80'
env = {k: v for k, v in os.environ.items() if k != 'GIT_EXEC_PATH'}
old = subprocess.run(['git', 'show', OLD + ':dday/js/markings.js'], cwd=ROOT, env=env, capture_output=True, check=True).stdout.decode('utf8')
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """async (old) => {
  const THREE = await import('three'), {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js'), {MeshoptDecoder} = await import('three/addons/libs/meshopt_decoder.module.js');
  const was = await import(URL.createObjectURL(new Blob([old], {type: 'text/javascript'}))), now = await import('/dday/js/markings.js'), out = [];
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  for (const [kind, file, span, yaw] of [['b17', 'dday-b17-1k', 31.6, -Math.PI / 2], ['b17', 'dday-b17', 31.6, -Math.PI / 2], ['bf109', 'dday-enemy-fighter-a', 9.9, -Math.PI / 2], ['fw190', 'dday-enemy-fighter-b', 10.5, -Math.PI / 2], ['p47', 'dday-escort-fighter', 12.4, -Math.PI / 2]]) {
    const r = {kind: file, ms: [], marks: [], tris: 0}, made = [];
    const scene = (await loader.loadAsync('/dday/models/' + file + '.glb')).scene;
    const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()); scene.scale.multiplyScalar(span / Math.max(size.x, size.z)); scene.rotation.y = yaw;
    for (const m of [was, now]) {
      const root = new THREE.Group(); root.add(scene); const t = performance.now(); m.paintMarkings(kind, root, span); r.ms.push(Math.round(performance.now() - t));
      const d = root.children.filter((c) => c !== scene); made.push(d.map((c) => ['position', 'normal', 'uv'].map((k) => [...(c.geometry.attributes[k]?.array || [])]))); r.marks.push(d.length);
    }
    scene.traverse((n) => { if (n.isMesh) r.tris += (n.geometry.index || n.geometry.attributes.position).count / 3; });
    r.numbers = made[0].flat(2).length; r.same = r.numbers > 0 && JSON.stringify(made[0]) === JSON.stringify(made[1]); out.push(r);
  }
  return out;
}"""
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True); g = b.new_page()
    g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/', wait_until='commit'); g.wait_for_selector('#ageYes', state='attached')   # the age question: the import map is there, the game is not
    for r in g.evaluate(JS, old):
        bad += not r['same']; print('ok  ' if r['same'] else 'FAIL', r['kind'], f"{r['tris']:.0f} triangles, marks {r['marks']}, {r['numbers']} numbers compared, painted in {r['ms'][0]} ms before, {r['ms'][1]} ms now", flush=True)
    b.close()
sys.exit(bad)
