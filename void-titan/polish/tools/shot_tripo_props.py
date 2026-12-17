"""rj-tripo-8 evidence: the hero select pedestal and the versus respawn perch.
    py void-titan/polish/tools/shot_tripo_props.py --tag before|after
At 1280x640 and 800x400 touch: opens hero select and shoots it, then starts a versus match, throws a fighter out and shoots the perch
they come back on. Writes crops-friendly PNGs to polish/out/tripo-props/. Fails on any page error or console.error. One headless Chromium."""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); import hub_route as HR
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
TAG = sys.argv[sys.argv.index("--tag") + 1] if "--tag" in sys.argv else "now"
OUT = ROOT / "void-titan" / "polish" / "out" / "tripo-props"; OUT.mkdir(parents=True, exist_ok=True)
MEASURE = """async()=>{const V=__sbf.view.showcase,T=V.THREE,out={};for(const n of ['hero-select-pedestal','versus-respawn-perch']){
 let gl;try{gl=await V.loader.loadAsync('props/'+n+'.glb')}catch(e){out[n]='not in props';continue}
 const m=gl.scene;m.updateMatrixWorld(true);const b=new T.Box3().setFromObject(m),ray=new T.Raycaster(),tops=[];
 for(const [fx,fz] of [[.5,.5],[.35,.5],[.65,.5],[.5,.35],[.5,.65],[.15,.5]]){ray.set(new T.Vector3(b.min.x+(b.max.x-b.min.x)*fx,b.max.y+1,b.min.z+(b.max.z-b.min.z)*fz),new T.Vector3(0,-1,0));
  const h=ray.intersectObject(m,true)[0];tops.push(h?+((h.point.y-b.min.y)/(b.max.y-b.min.y)).toFixed(3):null)}
 let tris=0;m.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3});
 out[n]={size:b.getSize(new T.Vector3()).toArray().map(x=>+x.toFixed(3)),tops,tris}}return out}"""

def main():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for name, w, h, phone in (("1280x640", 1280, 640, False), ("800x400", 800, 400, True)):
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=phone, is_mobile=phone); pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append("pageerror " + str(e)[:300]))
                pg.on("console", lambda m: errors.append("console " + m.text[:300]) if m.type == "error" else None)
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                pg.wait_for_function("!document.querySelector('#load')", timeout=30000); pg.wait_for_timeout(2000)
                if not phone: print(pg.evaluate(MEASURE))
                pg.evaluate("document.querySelector('#bSolo').click()")
                pg.wait_for_function("(()=>{const s=window.__sbfSelect3d;return !!(s&&s.probe().ready)})()", timeout=15000); pg.wait_for_timeout(2500)
                pg.screenshot(path=str(OUT / f"{TAG}_select_{name}.png"))
                ctx.close(); ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=phone, is_mobile=phone); pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append("pageerror " + str(e)[:300]))
                pg.on("console", lambda m: errors.append("console " + m.text[:300]) if m.type == "error" else None)
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(1500)
                pg.wait_for_function("!!(document.querySelector('#bVersus')&&document.querySelector('#bVersus').onclick)", timeout=20000); pg.evaluate("document.querySelector('#bVersus').click()"); pg.wait_for_selector("#vsset:not([hidden])"); pg.wait_for_timeout(700)
                for _ in range(3): pg.click("#vsAddC")
                pg.click("#vsGo"); pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'&&document.body.classList.contains('vs')", timeout=15000); pg.wait_for_timeout(3500)
                pg.evaluate("""()=>{const S=__sbf.app.S;const h=S.heroes.find(h=>h.team===1&&!h.gone);h.x=S.vs.bx-.5;h.vx=30;h.fling=1;h.lastHit={id:S.heroes[0].id,t:S.vs.t}}""")
                pg.wait_for_function("(__sbf.app.S.vs.pads||[]).length>0||__sbf.app.S.heroes.some(h=>h.spawnT>0)", timeout=15000); pg.wait_for_timeout(650)
                pg.screenshot(path=str(OUT / f"{TAG}_perch_{name}.png"))
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors[:8]: print("ERR", e)
    print("shots in", OUT); return 1 if errors else 0

sys.exit(main())