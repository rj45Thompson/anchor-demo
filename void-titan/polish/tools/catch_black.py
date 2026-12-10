"""Churn limb severs until the frame goes black, then find which chunk does it and what its skeleton holds. One fresh browser per attempt."""
import sys, io, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
SEED = "let s=%d;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};"
CHURN = """()=>{for(const h of __sbf.app.S.heroes){h.hp=h.maxHp;try{__sbfGore.debug.regrow(h.id)}catch(e){}}
  for(const h of __sbf.app.S.heroes){const ps=__sbfGore.debug.parts(h.id).sort(()=>Math.random()-.5);for(const p of ps.slice(0,3)){try{__sbfGore.debug.sever(h.id,p)}catch(e){}}}}"""
PROBE = """()=>{const sc=__sbf.view.showcase.scene,out=[];const ch=__sbfGore.debug.chunks;
 ch.forEach((c,i)=>{let sk=null;c.g.traverse(n=>{if(n.isSkinnedMesh){n.skeleton.update();const a=n.skeleton.boneMatrices;let bad=0,mx=0;for(let k=0;k<a.length;k++){if(!Number.isFinite(a[k]))bad++;else mx=Math.max(mx,Math.abs(a[k]))}
   const g=n.geometry;g.computeBoundingSphere();sk={bones:n.skeleton.bones.length,bad,mx,bs:g.boundingSphere.radius,tris:g.index.count/3,vis:n.visible,ms:n.matrixWorld.elements.slice(0,3).map(x=>+x.toFixed(3)),sc:n.scale.toArray()}}});out.push([i,c.part,c.rest,sk])});return out}"""
def black(pg):
    im = Image.open(io.BytesIO(pg.screenshot())).convert("L").crop((300, 150, 1000, 500)); px = im.tobytes(); return sum(1 for v in px if v < 4) / len(px)
def main():
    seed = int(sys.argv[1]) if len(sys.argv) > 1 else 7
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        pg = br.new_page(viewport={"width": 1280, "height": 720}); pg.add_init_script(SEED % seed)
        if "--gore-file" in sys.argv:
            gf = Path(sys.argv[sys.argv.index("--gore-file") + 1]).read_text(encoding="utf8")
            pg.route("**/void-titan/gore.js", lambda r: r.fulfill(body=gf, content_type="text/javascript"))
        pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=2"); pg.wait_for_function("window.__sbfGore")
        pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([__sbf.ROSTER.findIndex(r=>r.n==='Blade')],2);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');m.pickBoss(A.S,'champion')}""")
        pg.wait_for_timeout(2500)
        for i in range(40):
            pg.evaluate(CHURN); pg.wait_for_timeout(700)
            b = black(pg)
            if b > .6:
                print("BLACK at churn", i, "fraction", round(b, 2), flush=True)
                for r in pg.evaluate(PROBE): print(" ", r, flush=True)
                n = pg.evaluate("()=>__sbfGore.debug.chunks.length")
                for k in range(n):
                    pg.evaluate("k=>{__sbfGore.debug.chunks.forEach((c,i)=>c.g.visible=(i!==k))}", k); pg.wait_for_timeout(250)
                    print("  hide only chunk", k, "->", round(black(pg), 2), flush=True)
                break
        else: print("no black in 40 churns")
        br.close()
if __name__ == "__main__": main()
