"""Frames of a hero landing on a platform (plat-feel): the hero is dropped from above the Knight's left low platform (top 2.2) and
captured right after it lands, so the landing dust can be seen at the platform top (not on the walkway under it).

    py void-titan/polish/tools/shot_platland.py <out_prefix> [boss] [x]
One headless browser. Prints the hero's y at each frame so the picture and the sim agree.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


def main():
    prefix = sys.argv[1]; boss = sys.argv[2] if len(sys.argv) > 2 else "knight"; px = float(sys.argv[3]) if len(sys.argv) > 3 else -7.3

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            r = pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
                await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(!m.pickBoss(A.S,id))return 'pick failed';
                await new Promise(r=>setTimeout(r,4000));Object.assign(A.S.boss,{state:'idle',st:0,next:999,supT:999});return 'ok'}""", boss)
            if r != "ok":
                print("FAILED:", r); sys.exit(2)
            pg.wait_for_timeout(600)
            pg.evaluate("()=>{const F=__sbfFx,sp=F.spawn;window.__dust=[];F.spawn=(id,x,y,z,o)=>{if(id===\x27dust\x27)window.__dust.push([+x.toFixed(2),+y.toFixed(2),o&&+o.density.toFixed(2)]);const r=sp.call(F,id,x,y,z,o);if(id===\x27dust\x27)window.__dust.push(r?\x27spawned\x27:\x27NULL\x27);return r}}")
            pg.evaluate("(px)=>{const S=__sbf.app.S;S.boss.next=999;S.boss.state='idle';const h=S.heroes[0];h.inv=999;Object.assign(h,{x:px,y:4.2,vy:0,ground:false})}", px)
            pg.wait_for_function("()=>{const h=__sbf.app.S.heroes[0];return h.ground&&h.y>2}", timeout=5000, polling=16)
            for name, wait in (("land", 150), ("settle", 450)):
                pg.wait_for_timeout(wait)
                y = pg.evaluate("()=>__sbf.app.S.heroes[0].y")
                out = Path(f"{prefix}_{name}.png"); out.parent.mkdir(parents=True, exist_ok=True)
                pg.screenshot(path=str(out), clip={"x": 0, "y": 80, "width": 640, "height": 480}); print(out, "hero y", round(y, 2))
            print("dust puffs (x, y, density):", pg.evaluate("()=>window.__dust"))
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
