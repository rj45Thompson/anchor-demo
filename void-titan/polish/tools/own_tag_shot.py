"""own-name-tag-red-on-navy evidence: crops of your own name tag, four heroes, at 1280x640 and 800x400 touch, stacked into one image.
    py void-titan/polish/tools/own_tag_shot.py OUT.png"""
import sys, io, threading, functools, http.server, socketserver
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
START = """async(hero)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([hero],0);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999;return 'ok'}"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CW, CH = 180, 90
heroes = [0, 1, 2, 3]
sheet = Image.new("RGB", (CW * len(heroes), CH * 2), "white"); bad = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    for row, (w, h, touch) in enumerate([(1280, 640, False), (800, 400, True)]):
        for col, hero in enumerate(heroes):
            pg = br.new_page(viewport={"width": w, "height": h}, has_touch=touch)
            errs = []; pg.on("pageerror", lambda e, errs=errs: errs.append(str(e)))
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"); pg.wait_for_function("window.__sbf&&__sbf.view", timeout=60000)
            r = pg.evaluate(START, hero)
            if r != "ok": bad.append(r)
            pg.wait_for_timeout(6500)
            t = pg.evaluate("(()=>{const t=document.querySelector('.tag.me');if(!t)return null;const b=t.getBoundingClientRect(),s=getComputedStyle(t);return [t.textContent,b.x,b.y,b.width,b.height,s.color,s.backgroundColor,s.display]})()")
            print(w, hero, t)
            if not t or t[7] == "none": bad.append(f"no own tag {w} hero {hero}")
            else:
                im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
                cx, cy = int(t[1] + t[3] / 2), int(t[2] + t[4] / 2)
                sheet.paste(im.crop((cx - CW // 2, cy - CH // 3, cx + CW // 2, cy + CH * 2 // 3)), (col * CW, row * CH))
            bad += errs; pg.close()
    br.close()
sheet.save(sys.argv[1]); print("errors", bad)