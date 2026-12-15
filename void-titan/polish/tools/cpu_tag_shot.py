"""cpu-tag-low-contrast-ground evidence: crop of the ground strip with CPU tags, and the computed tag style.
    py void-titan/polish/tools/cpu_tag_shot.py OUT.png [W H]"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
START = """async([boss,cpus])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);if(!m.pickBoss(A.S,boss))return 'pick failed';const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999;return 'ok'}"""
out = sys.argv[1]; w = int(sys.argv[2]) if len(sys.argv) > 2 else 390; h = int(sys.argv[3]) if len(sys.argv) > 3 else 844
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = br.new_page(viewport={"width": w, "height": h}, has_touch=True)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"); pg.wait_for_function("window.__sbf&&__sbf.view", timeout=60000)
    print(pg.evaluate(START, ["champion", 4])); pg.wait_for_timeout(2500)
    print(pg.evaluate("[...document.querySelectorAll('.tag.cpu')].map(t=>[t.textContent,getComputedStyle(t).backgroundColor,getComputedStyle(t).color,getComputedStyle(t).opacity,Math.round(t.getBoundingClientRect().x),Math.round(t.getBoundingClientRect().y)])"))
    pg.screenshot(path=out); print("errors", errs); br.close()
