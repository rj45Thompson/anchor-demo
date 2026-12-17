"""rj-tripo-4-weapons: the scythe (Shade), the staff (Sketch) and the chainsaw (Titan) in the hand, standing and in a heavy.
   py shot_weapons.py TAG OUTDIR   -> OUTDIR/TAG.png, one strip: a row per hero, stand then three frames of a heavy, plus TAG_touch.png
Exit 1 on a page error or console.error."""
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
base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
HEROES = [("Shade", False), ("Sketch", False), ("Titan", True)]
C = 260
errors = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for name, (W, H, touch) in [(tag, (1280, 640, False)), (tag + "_touch", (800, 400, True))]:
            c = br.new_context(viewport={"width": W, "height": H}, has_touch=touch, is_mobile=touch)
            pg = c.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
            pg.on("console", lambda m: m.type == "error" and errors.append(m.text[:300]))
            frames = [0, 140, 140, 140] if not touch else [0]
            sheet = Image.new("RGB", (C * len(frames), C * len(HEROES)))
            for row, (hero, saw) in enumerate(HEROES):
                pg.goto(base); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                r = pg.evaluate("""async([name,saw])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
                    const ch=__sbf.ROSTER.findIndex(r=>r.n===name);if(ch<0)return 'no hero '+name;__sbf.startLocal([ch],0);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';
                    const h=A.S.heroes[0];if(saw)h.items.push('saw');h.x=-9;h.face=1;return 'ok'}""", [hero, saw])
                if r != "ok": print("FAILED", r); sys.exit(2)
                calm = "()=>{const S=__sbf.app.S,b=S.boss;b.next=999;b.supT=999;S.mobs=[];for(const h of S.heroes){h.hp=h.maxHp;h.inv=99}}"
                pg.evaluate(calm); pg.wait_for_timeout(6500); pg.evaluate(calm); pg.wait_for_timeout(600)
                uv = pg.evaluate("""()=>{const S=__sbf.app.S,h=S.heroes[0],o=__sbfHeroes.get(h.id);const v=new __sbf.view.showcase.THREE.Vector3(o.x,(o.y||0)+1.7,0).project(__sbf.view.showcase.camera);return [(v.x+1)/2,(1-v.y)/2]}""")
                cs = C if not touch else 190
                x = min(max(uv[0] * W - cs / 2, 0), W - cs); y = min(max(uv[1] * H - cs / 2, 0), H - cs)
                for col, wait in enumerate(frames):
                    if col == 1: pg.evaluate("s=>{if(s)__sbf.press(0,'a',true);else __sbf.slots[0].pc.hv++}", saw)
                    if wait: pg.wait_for_timeout(wait)
                    im = Image.open(io.BytesIO(pg.screenshot(clip={"x": x, "y": y, "width": cs, "height": cs}))).convert("RGB")
                    sheet.paste(im.resize((C, C)), (col * C, row * C))
                if saw and not touch: pg.evaluate("()=>__sbf.press(0,'a',false)")
            sheet.save(out / f"{name}.png"); print(out / f"{name}.png")
            c.close()
    finally:
        br.close(); srv.shutdown()
if errors:
    print("PAGE ERRORS:"); [print(" ", e) for e in errors[:10]]; sys.exit(1)
print("no page errors")