"""The PC quality test (RJ 12-14: "for PC ... I want to have a dedicated test"). A 1920x1080 solo fight: the triangles and texture sizes
of everything drawn, how many animation clips the hero model carries, and the frame time. Fails when a number drops under the floor in
pc_floor.json (raise the floors as ULTRA improves things). --write records today's numbers as the floor; --plant proves it can fail."""
import http.server, socketserver, threading, functools, pathlib, json, sys, struct
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]; FLOOR = HERE / 'pc_floor.json'
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
def clips(f):
    b = f.read_bytes(); n = struct.unpack('<I', b[12:16])[0]; return len(json.loads(b[20:20 + n]).get('animations', []))
def measure():
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width': 1920, 'height': 1080})
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/?offline'); pg.wait_for_function('window.__sbfHub', timeout=60000); pg.wait_for_timeout(2500)
        for _ in range(12):
            if not pg.evaluate("document.querySelector('#lobby').hidden"): break
            pg.keyboard.press('KeyE'); pg.wait_for_timeout(1500)
        pg.wait_for_timeout(3000); pg.evaluate("__sbfHub.open('gate')"); pg.wait_for_timeout(2500); pg.click('#bSolo'); pg.wait_for_timeout(2500); pg.click('#bFight'); pg.wait_for_timeout(2500)
        pg.evaluate("document.querySelector('#bsFight').click()"); pg.wait_for_timeout(9000)
        r = pg.evaluate("""async()=>{const sc=__sbf.view.showcase.scene;let tris=0,tex=0;sc.traverse(o=>{if(!o.isMesh)return;let v=o,on=true;while(v){if(!v.visible)on=false;v=v.parent}if(!on)return;const g=o.geometry,n=g.index?g.index.count:g.attributes.position.count;tris+=n/3*(o.isInstancedMesh?o.count:1);for(const m of [].concat(o.material))if(m&&m.map&&m.map.image)tex=Math.max(tex,m.map.image.width||0)});
          const t=[];let last=performance.now();await new Promise(res=>{const f=(n)=>{t.push(n-last);last=n;t.length<150?requestAnimationFrame(f):res()};requestAnimationFrame(f)});t.sort((a,b)=>a-b);
          return {triangles:Math.round(tris),largest_texture:tex,frame_ms:+t[75].toFixed(1),pixel_ratio:__sbf.view.renderer?__sbf.view.renderer.getPixelRatio():devicePixelRatio}}""")
        b.close()
    srv.shutdown()
    r['hero_clips'] = clips(ROOT / 'void-titan' / 'heroes' / 'storm.meshy.glb')
    return r
now = measure(); print('measured', now)
if '--write' in sys.argv: FLOOR.write_text(json.dumps({k: now[k] for k in ('triangles', 'largest_texture', 'hero_clips')} | {'frame_ms_max': 20}, indent=1) + '\n'); print('floor written'); sys.exit(0)
floor = json.loads(FLOOR.read_text())
if '--plant' in sys.argv: floor['largest_texture'] *= 4
bad = [f'{k} {now[k]} < {floor[k]}' for k in ('triangles', 'largest_texture', 'hero_clips') if now[k] < floor[k] * (0.75 if k == 'triangles' else 1)]
if now['frame_ms'] > floor['frame_ms_max']: bad.append(f"frame {now['frame_ms']} ms > {floor['frame_ms_max']}")
print(('ok   PC quality holds' if not bad else 'FAIL PC quality: ' + '; '.join(bad))); sys.exit(1 if bad else 0)
