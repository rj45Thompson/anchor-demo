"""Quick look at the shop scene while tuning shop3d.js P values:  py shop_probe.py out.png [W H] ['js to run before the shot']"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
out = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 1280; H = int(sys.argv[3]) if len(sys.argv) > 3 else 720
js = sys.argv[4] if len(sys.argv) > 4 else ""
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
errs = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        pg = br.new_page(viewport={"width": W, "height": H})
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfShop", timeout=30000)
        pg.evaluate("""async()=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n==='Storm');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],2);
          await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');m.pickBoss(A.S,'knight');await new Promise(r=>setTimeout(r,2500));
          const h=A.S.heroes[0];h.gold=900;h.items=['tele'];A.S.boss.hp=1;for(let i=0;i<30;i++)__sbf.stepN(1);m.toSelect(A.S);await new Promise(r=>setTimeout(r,600))}""")
        pg.click("#bShop"); pg.wait_for_function("window.__sbfShop3d&&window.__sbfShop3d.open", timeout=20000)
        pg.wait_for_timeout(2500)
        if js: print(pg.evaluate(js)); pg.wait_for_timeout(1200)
        pg.screenshot(path=out); print(out)
    finally:
        br.close()
print("errors:", errs)
