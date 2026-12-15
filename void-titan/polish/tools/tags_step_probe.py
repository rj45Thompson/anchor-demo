import sys, threading, http.server, socketserver, functools, json
from pathlib import Path
sys.path.insert(0, "D:/code/anchor-demo-polish/void-titan/polish/tools")
from playwright.sync_api import sync_playwright
ROOT = Path("D:/code/anchor-demo-polish")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
SHORT = open("D:/code/anchor-demo-polish/void-titan/polish/tools/aaa_capture.py").read().split('SHORT = """')[1].split('"""')[0]
"""tags-overlap-800: two hero name tags never overlap when heroes stand close (own tag 17 px, CPU tag 12 px).

    py void-titan/polish/tools/tags_step_probe.py  -> exit 1 on any overlapping pair of .tag boxes
"""
BAD = 0
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    ctx = br.new_context(viewport={"width": 800, "height": 400}, has_touch=True, is_mobile=True)
    ctx.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg = ctx.new_page(); pg.on("pageerror", lambda e: print("ERR", e))
    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(800)
    print(pg.evaluate(SHORT, ["Storm", "champion", 1]))
    pg.wait_for_function("__sbf.app.S.phase==='play'", timeout=25000); pg.wait_for_timeout(4000)
    MEAS = "[...document.querySelectorAll('.tag')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {n:e.textContent.slice(0,14),x0:Math.round(r.left),y0:Math.round(r.top),x1:Math.round(r.right),y1:Math.round(r.bottom)}})"
    print(pg.evaluate("__sbf.app.S.heroes.map(h=>[h.id,h.x,h.y,h.cpu])"))
    for gap in (3, 2, 1.5, 1, .6, .3, 0):
        pg.evaluate("g=>{const H=__sbf.app.S.heroes;H[1].x=H[0].x+g;H[1].y=H[0].y;H[1].vx=0}", gap)
        pg.wait_for_timeout(250)
        t = pg.evaluate(MEAS)
        ov = [(a["n"], b["n"]) for i, a in enumerate(t) for b in t[i+1:] if min(a["x1"], b["x1"]) > max(a["x0"], b["x0"]) and min(a["y1"], b["y1"]) > max(a["y0"], b["y0"])]
        print(gap, "OVERLAP" if ov else "ok", ov); BAD += bool(ov)
    pg.screenshot(path="D:/code/anchor-demo-polish/void-titan/polish/out/tags_before_800.png")
print('FAIL' if BAD else 'PASS'); sys.exit(1 if BAD else 0)
