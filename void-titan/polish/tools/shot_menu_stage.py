"""rj-menu-3: frames of the main menu (?play) at the five checked aspects.  py shot_menu_stage.py TAG OUTDIR [hover-selector]"""
import sys, threading, http.server, socketserver, functools
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
tag, out = sys.argv[1], Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
hover = sys.argv[3] if len(sys.argv) > 3 else None
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/?play"
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    for w, h, touch in [(1280, 640, False), (920, 1000, False), (1000, 1000, False), (800, 400, True), (390, 844, True)]:
        c = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
        pg = c.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300]))
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
        if touch and h > w:
            pg.add_style_tag(content="#rot{display:none!important}")
        pg.wait_for_timeout(7000)
        if hover and not touch:
            pg.hover(hover); pg.wait_for_timeout(500)
        pg.screenshot(path=str(out / f"{tag}_{w}x{h}.png"))
        print(w, h, "errors:", errs[:4], pg.evaluate("JSON.stringify({card:(r=>[r.x,r.y,r.width,r.height].map(Math.round))(document.querySelector('#gamemenu .in').getBoundingClientRect()),stage:window.__sbfMenuStage?.state()})"))
        c.close()
    br.close()
srv.shutdown()