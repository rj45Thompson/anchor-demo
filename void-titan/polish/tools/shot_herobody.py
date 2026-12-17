"""rj-tripo-5-heroes: one hero's body in a fight: standing, running, a heavy, jumping, and fallen (the ragdoll), PC and touch.
   py shot_herobody.py TAG OUTDIR HERO   -> OUTDIR/TAG.png (row 1 at 1280x640, row 2 at 800x400 touch)   Exit 1 on a page error or console.error."""
import sys, threading, functools, http.server, socketserver, io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
tag, out, hero = sys.argv[1], Path(sys.argv[2]), sys.argv[3]; out.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
C = 260
errors = []
STEPS = [("stand", "0", 0), ("run", "h.x=-10;__sbf.slots[0].pc.__run=1", 500), ("heavy", "__sbf.slots[0].pc.hv++", 230), ("jump", "h.vy=14;h.y+=.3", 330), ("down", "h.hp=0;h.down=true;h.downT=10;h.revive=0", 500), ("rest", "0", 1500)]
sheet = Image.new("RGB", (C * len(STEPS), C * 2))
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for row, (W, H, touch) in enumerate([(1280, 640, False), (800, 400, True)]):
            c = br.new_context(viewport={"width": W, "height": H}, has_touch=touch, is_mobile=touch)
            pg = c.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
            pg.on("console", lambda m: m.type == "error" and errors.append(m.text[:300]))
            pg.goto(base); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            r = pg.evaluate("""async(name)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
                const ch=__sbf.ROSTER.findIndex(r=>r.n===name);if(ch<0)return 'no hero '+name;__sbf.startLocal([ch],0);
                await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';
                const h=A.S.heroes[0];h.x=-9;h.face=1;return 'ok'}""", hero)
            if r != "ok": print("FAILED", r); sys.exit(2)
            calm = "()=>{const S=__sbf.app.S,b=S.boss;b.next=999;b.supT=999;S.mobs=[]}"
            pg.evaluate(calm); pg.wait_for_timeout(6500)
            for col, (name, js, wait) in enumerate(STEPS):
                pg.evaluate(calm)
                if name == "run": pg.evaluate("()=>{const h=__sbf.app.S.heroes[0];h.x=-10}"); pg.keyboard.down("d")
                elif js != "0": pg.evaluate("()=>{const h=__sbf.app.S.heroes[0];%s}" % js)
                pg.wait_for_timeout(wait or 600)
                uv = pg.evaluate("""()=>{const S=__sbf.app.S,h=S.heroes[0],o=__sbfHeroes.get(h.id);const v=new __sbf.view.showcase.THREE.Vector3(o?o.x:h.x,(o&&o.y||0)+1.4,0).project(__sbf.view.showcase.camera);return [(v.x+1)/2,(1-v.y)/2]}""")
                cs = C if not touch else 190
                x = min(max(uv[0] * W - cs / 2, 0), W - cs); y = min(max(uv[1] * H - cs / 2, 0), H - cs)
                im = Image.open(io.BytesIO(pg.screenshot(clip={"x": x, "y": y, "width": cs, "height": cs}))).convert("RGB")
                sheet.paste(im.resize((C, C)), (col * C, row * C))
                if name == "run": pg.keyboard.up("d"); pg.wait_for_timeout(500)
            c.close()
    finally: br.close()
srv.shutdown(); sheet.save(out / f"{tag}.png"); print(out / f"{tag}.png")
for e in errors: print("ERROR", e)
sys.exit(1 if errors else 0)