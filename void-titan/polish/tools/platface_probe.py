"""Frames of the idle boss behind the platforms (knight-platform-face): the boss's head must read through any slab in front of it.

    py void-titan/polish/tools/platface_probe.py <out_prefix> [boss]
One headless browser. Writes <prefix>_1280.png and <prefix>_800.png.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


def main():
    prefix = sys.argv[1]; boss = sys.argv[2] if len(sys.argv) > 2 else "knight"

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h in ((1280, 640), (800, 400)):
                pg = br.new_page(viewport={"width": w, "height": h})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
                r = pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(!m.pickBoss(A.S,id))return 'pick failed';
                    await new Promise(r=>setTimeout(r,9000));Object.assign(A.S.boss,{state:'idle',st:0,next:999,supT:999});return 'ok'}""", boss)
                if r != "ok":
                    print("FAILED:", r); sys.exit(2)
                pg.evaluate("()=>{const h=__sbf.app.S.heroes[0];h.x=-4.2;h.inv=999}")   # out from under the middle slab, so only the head rule acts on it
                pg.wait_for_timeout(2500)
                pg.screenshot(path=f"{prefix}_{w}.png")
                pg.close()
        finally:
            br.close()
    srv.shutdown()
    if errors:
        print("page errors:", errors[:5]); sys.exit(1)
    print("shot", prefix)


if __name__ == "__main__":
    main()
