"""Frame strip of the boss flinch (boss-hitreact): an idle boss, then a light, a medium and a heavy hit event, each captured right after.

    py void-titan/polish/tools/shot_hitreact.py <boss> <out_prefix>
The hit is the sim's own event ['k',0,0,w] (what hurtBoss emits for a hit of weight w); the view turns it into the flinch. One headless browser.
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
            for name, w in (("rest", None), ("light", 0), ("medium", 1), ("heavy", 2)):
                if w is not None:
                    pg.evaluate("w=>{const S=__sbf.app.S;S.boss.state='idle';S.boss.next=999;S.fx.push(['k',0,0,w])}", w)
                out = Path(f"{prefix}_{name}.png"); out.parent.mkdir(parents=True, exist_ok=True)
                pg.screenshot(path=str(out)); print(out)
                pg.wait_for_timeout(900)
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
