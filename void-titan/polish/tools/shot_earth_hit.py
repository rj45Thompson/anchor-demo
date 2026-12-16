"""red-flat-teardrop evidence: Titan's earth.hit spawned in a solo fight, three moments side by side, cropped.
    py void-titan/polish/tools/shot_earth_hit.py OUT.png"""
import sys, io, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
START = """async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999;return 'ok'}"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = br.new_page(viewport={"width": 1280, "height": 640})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"); pg.wait_for_function("window.__sbf&&__sbf.view", timeout=60000)
    print(pg.evaluate(START)); pg.wait_for_timeout(9000)
    shots = []
    for ms in (120, 300, 520):
        pg.evaluate("for(let j=0;j<6;j++)__sbfFx.spawn('earth.hit',-2.2,2.2+j*.45,1.5,{})"); pg.wait_for_timeout(ms)
        shots.append(Image.open(io.BytesIO(pg.screenshot())).convert("RGB")); pg.wait_for_timeout(1800)
    if len(sys.argv) > 2: shots[0].resize((640, 320)).save(sys.argv[2])
    else:
        box = tuple(int(v) for v in __import__('os').environ.get('BOX', '390,110,670,430').split(','))
        cw, ch = 300, int(300 * (box[3] - box[1]) / (box[2] - box[0])); out = Image.new("RGB", (cw * 3 + 12, ch), "white")
        for i, s in enumerate(shots): out.paste(s.crop(box).resize((cw, ch)), (i * (cw + 6), 0))
        out.save(sys.argv[1])
    print("errors", errs); br.close()