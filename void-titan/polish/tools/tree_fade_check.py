"""Platform fade check: a hero stands under a platform slab and the slab must be see-through; the other slab stays opaque.
py void-titan/polish/tools/tree_fade_check.py OUTDIR [QUERY]   (QUERY default '' = merges on; '?nomerge' = merges off, for a before frame)
Reads each visible slab's own material opacities (side, face, top) and writes a crop PNG of the platforms."""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).parent)); from perf_profile import START, IMMORTAL, ROOT
READ = """()=>{const sc=__sbf.view.showcase.scene,out=[];sc.traverse(o=>{if(o.isMesh&&Array.isArray(o.material)&&o.material.every(m=>m.transparent)&&o.parent&&o.parent.visible){const g=o.geometry;out.push({x:+o.position.x.toFixed(2),y:+o.position.y.toFixed(2),
 ops:[...new Set(o.material.map(m=>+m.opacity.toFixed(2)))],mats:o.material.length,groups:g.groups.length,draws:g.groups.length})}});return out}"""
def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); query = sys.argv[2] if len(sys.argv) > 2 else ""
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"]); errors = []
        try:
            pg = br.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1).new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}))")
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html" + query); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfFx&&window.__sbfFx.doc&&window.__sbfWarm", timeout=90000)
            if pg.evaluate(START) != "ok": print("FAILED start"); sys.exit(2)
            for _ in range(8): pg.wait_for_timeout(500); pg.evaluate(IMMORTAL)
            pg.evaluate("()=>{__sbf.app.paused=true}"); pg.wait_for_timeout(1500)
            # hero 0 under the left platform (x -5.4), everyone else far right on the ground: the left slab must fade, the right one stay solid
            pg.evaluate("()=>{const S=__sbf.app.S;S.heroes.forEach((h,i)=>{h.x=i===0?-5.4:0;h.y=0;h.vx=0;h.vy=0})}")
            res = {"query": query, "errors": errors}
            for tag, setup in (("under", "()=>{__sbf.app.paused=false}"), ):
                pg.evaluate(setup); pg.wait_for_timeout(250); pg.evaluate("()=>{const S=__sbf.app.S;S.heroes.forEach((h,i)=>{h.x=i===0?-5.4:2;h.y=0;h.vx=0;h.vy=0});__sbf.app.paused=true}"); pg.wait_for_timeout(1500)
                res[tag] = pg.evaluate(READ); pg.screenshot(path=str(out / f"fade_{tag}.png"), clip={"x": 0, "y": 0, "width": 1600, "height": 900})
            pg.evaluate("()=>{__sbf.app.paused=false}"); pg.wait_for_timeout(250); pg.evaluate("()=>{const S=__sbf.app.S;S.heroes.forEach((h,i)=>{h.x=2+i;h.y=0;h.vx=0;h.vy=0});__sbf.app.paused=true}"); pg.wait_for_timeout(1500)
            res["clear"] = pg.evaluate(READ); pg.screenshot(path=str(out / "fade_clear.png"), clip={"x": 0, "y": 0, "width": 1600, "height": 900})
            print(json.dumps(res))
        finally:
            br.close(); srv.shutdown()
main()
