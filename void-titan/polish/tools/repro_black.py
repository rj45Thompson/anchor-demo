"""Reproduce the black-frame blackout seen with several severed limbs on Extra (UC-SBF18). One fresh headless Chromium per run.

    py void-titan/polish/tools/repro_black.py N [--gore-file PATH]

Each run: seeded Math.random, Extra, Blade + 2 CPU heroes vs the Champion; at 3 s every hero loses an arm and both legs (9 limbs);
after 2.5 s every limb is regrown at once (the mass pop of a new fight or a revive) and the screen centre is sampled for 10 screenshots. A run is BLACK if more than 60 % of the sampled region is pure black at any sample.
--gore-file serves that file as void-titan/gore.js (to test an older commit without touching the tree).
"""
import sys, io, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SEED = "let s=12345;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};"


def run(base, goref):
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 720})
            pg.add_init_script(SEED)
            if goref:
                pg.route("**/void-titan/gore.js", lambda r: r.fulfill(body=Path(goref).read_text(encoding="utf8"), content_type="text/javascript"))
            pg.goto(base + "?cpus=2"); pg.wait_for_function("window.__sbfGore", timeout=30000)
            pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
              __sbf.startLocal([__sbf.ROSTER.findIndex(r=>r.n==='Blade')],2);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');m.pickBoss(A.S,'champion')}""")
            pg.wait_for_timeout(3000)
            n = pg.evaluate("""()=>{let n=0;for(const h of __sbf.app.S.heroes){for(const p of ['arm.R','leg.L','leg.R']){try{if(__sbfGore.debug.sever(h.id,p))n++}catch(e){}}}return n}""")
            pg.wait_for_timeout(2500)   # the limbs have landed
            pg.evaluate("()=>{for(const h of __sbf.app.S.heroes)__sbfGore.debug.regrow(h.id)}")   # a new fight / revive: every limb pops at once
            worst = 0.0
            for _ in range(10):
                pg.evaluate("()=>{for(const h of __sbf.app.S.heroes){h.hp=h.maxHp}}")
                im = Image.open(io.BytesIO(pg.screenshot())).convert("L").crop((300, 150, 1000, 500))
                px = im.tobytes(); worst = max(worst, sum(1 for v in px if v < 4) / len(px))
            return n, worst
        finally:
            br.close()


def main():
    n = int(sys.argv[1]); goref = sys.argv[sys.argv.index("--gore-file") + 1] if "--gore-file" in sys.argv else None

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    black = 0
    for i in range(n):
        sev, worst = run(base, goref); b = worst > .6; black += b
        print(f"run {i}: severed {sev}, worst black fraction {worst:.2f} {'BLACK' if b else 'ok'}", flush=True)
    print(f"BLACK {black}/{n}"); srv.shutdown()


if __name__ == "__main__":
    main()
