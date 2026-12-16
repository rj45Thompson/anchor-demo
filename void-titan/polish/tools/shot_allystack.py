"""Frames of standing allies on one spot (allies-stack-one-body). Heroes are pinned on the live sim state; prints each body's drawn x.

    py void-titan/polish/tools/shot_allystack.py <boss> <out_prefix>
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


def main():
    boss, prefix = sys.argv[1], sys.argv[2]

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            r = pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],2);
                await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(!m.pickBoss(A.S,id))return 'pick failed';
                window.__pin=[-10,-5,-5];const f=()=>{const S=A.S;Object.assign(S.boss,{state:'idle',st:0,next:999,supT:999});
                  S.heroes.forEach((h,i)=>Object.assign(h,{x:__pin[i],y:0,vx:0,vy:0,ground:true,hp:h.max||h.hp,act:null,sup:null}));requestAnimationFrame(f)};f();
                await new Promise(r=>setTimeout(r,6000));return 'ok'}""", boss)
            if r != "ok":
                print("FAILED:", r); sys.exit(2)
            for name, pin in (("two", [-10, -5, -5]), ("mine", [-5, -5, -5]), ("apart", [-10, -7, -3])):
                pg.evaluate("p=>{window.__pin=p}", pin); pg.wait_for_timeout(1800)
                out = Path(f"{prefix}_{name}.png"); out.parent.mkdir(parents=True, exist_ok=True)
                pg.screenshot(path=str(out), scale="css", clip={"x": 0, "y": 230, "width": 780, "height": 350}); print(out)
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
