"""rj-tripo-7-stage: the scenery behind four boss fights, PC (1280x640) and touch (800x400).
   py shot_stages.py TAG OUTDIR [URL]   -> OUTDIR/TAG-BOSS-SIZE.png plus OUTDIR/TAG.png (contact sheet)   Exit 1 on a page error or console.error."""
import sys, threading, functools, http.server, socketserver, io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
tag, out = sys.argv[1], Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = sys.argv[3] if len(sys.argv) > 3 else f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"   # third argument: a live URL to shoot instead
BOSSES = ["knight", "seraph", "champion", "vharaxis"]
C, R = 400, 200
errors = []
sheet = Image.new("RGB", (C * len(BOSSES), R * 2))
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for row, (W, H, touch) in enumerate([(1280, 640, False), (800, 400, True)]):
            c = br.new_context(viewport={"width": W, "height": H}, has_touch=touch, is_mobile=touch)
            pg = c.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
            pg.on("console", lambda m: m.type == "error" and errors.append(m.text[:300]))
            pg.goto(base); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            pg.evaluate("()=>{const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0)}")
            for col, b in enumerate(BOSSES):
                r = pg.evaluate("""async(b)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);await new Promise(r=>setTimeout(r,300));
                    await __sbf.view.loadBoss(b);if(!m.pickBoss(A.S,b))return 'pick failed '+b;return 'ok'}""", b)
                if r != "ok": print("FAILED", r); sys.exit(2)
                calm = "()=>{const S=__sbf.app.S,h=S.heroes[0];S.boss.next=999;S.boss.supT=999;S.mobs=[];h.hp=h.max||100;h.x=-9}"
                for _ in range(8):
                    pg.evaluate(calm); pg.wait_for_timeout(1000)
                im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
                im.resize((W // 2, H // 2)).save(out / f"{tag}-{b}-{W}.png")
                sheet.paste(im.resize((C, R)), (col * C, row * R))
            c.close()
    finally: br.close()
srv.shutdown(); sheet.save(out / f"{tag}.png"); print(out / f"{tag}.png")
for e in errors: print("ERROR", e)
sys.exit(1 if errors else 0)