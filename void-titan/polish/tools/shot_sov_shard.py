"""sovereign-black-shard-at-edge: finds a Void Sovereign background crystal that straddles the right screen edge and shoots it with and without the crystals.

    py void-titan/polish/tools/shot_sov_shard.py <out_prefix>
One headless browser. Places one dark crystal at the same screen spot (right edge, under MENU) so a before and an after run are comparable.
Writes <prefix>_shown.png and <prefix>_hidden.png (crop of the top right) and prints the darkest luminance inside the crystal.
"""
import sys, io, threading, functools, http.server, socketserver
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
prefix = sys.argv[1]
Path(prefix).parent.mkdir(parents=True, exist_ok=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        pg = br.new_page(viewport={"width": 1280, "height": 640})
        pg.add_init_script("let s=7;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}")
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
        r = pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
            await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('sovereign');if(!m.pickBoss(A.S,'sovereign'))return 'pick failed';
            await new Promise(r=>setTimeout(r,11000));Object.assign(A.S.boss,{state:'idle',st:0,next:999,supT:999});const h=A.S.heroes[0];h.x=-3.2;h.inv=999;return 'ok'}""")
        if r != "ok": sys.exit("FAILED: " + r)
        pg.wait_for_timeout(2500)
        info = pg.evaluate("""()=>{const V=__sbf.view.showcase,T=V.THREE;let g=null;V.scene.traverse(o=>{if(o.userData&&o.userData.shards&&o.visible)g=o});if(!g)return null;
            const list=g.userData.shards,dark=list.filter((s,i)=>i%3);window.__list=list;
            const s=dark[0],c=V.camera;c.updateMatrixWorld();g.updateWorldMatrix(true,false);
            const v=new T.Vector3(.985,.62,.5).unproject(c),o=c.position.clone(),d=v.sub(o).normalize(),k=(-120-o.z)/d.z;
            const w=o.add(d.multiplyScalar(k));g.worldToLocal(w);
            Object.defineProperty(s,'__pin',{value:w});s.scale.setScalar(5.5/s.geometry.parameters.radius);
            const pin=()=>{s.position.copy(w);s.rotation.set(.3,.6,0);window.__raf=requestAnimationFrame(pin)};pin();
            s.onBeforeRender=()=>{};s.updateMatrixWorld=function(f){this.position.copy(w);this.rotation.set(.3,.6,0);T.Object3D.prototype.updateMatrixWorld.call(this,f)};
            for(const x of list)if(x!==s)x.visible=false;window.__s=s;
            return {n:list.length,col:s.material.color.getHexString()}}""")
        if not info: sys.exit("FAILED: no shard group")
        pg.wait_for_timeout(900)
        a = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
        pg.evaluate("()=>{window.__s.visible=false}")
        pg.wait_for_timeout(900)
        b = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
        box = (960, 0, 1280, 280)
        a.crop(box).save(prefix + "_shown.png"); b.crop(box).save(prefix + "_hidden.png")
        print(info)
    finally:
        br.close()
srv.shutdown()