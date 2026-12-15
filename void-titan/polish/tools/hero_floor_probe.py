"""seraph-floor-pale-hero-lost: how well a hero's body separates from the floor under it, per stage.

One held fight per stage at 1280x640 (sim paused). For each hero box the share of pixels differing from the floor row just below the
feet is read; the Seraph must not read worse than the Champion.
    py void-titan/polish/tools/hero_floor_probe.py [tag]    frames in void-titan/polish/out/herofloor/; exit 1 if Seraph separates worse
"""
import functools, http.server, io, socketserver, sys, threading
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "void-titan" / "polish" / "out" / "herofloor"


def lum(img):
    a = np.asarray(img).astype(float) / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    return a @ [.2126, .7152, .0722]


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=3"
    errors, score = [], {}
    tag = sys.argv[1] if len(sys.argv) > 1 else "now"
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for boss in ("champion", "seraph"):
                pg = br.new_page(viewport={"width": 1280, "height": 640})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
                r = pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],3);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(!m.pickBoss(A.S,id))return 'pick failed';
                    await new Promise(r=>setTimeout(r,9000));Object.assign(A.S.boss,{state:'idle',st:0,next:999,supT:999});
                    A.S.heroes.forEach((q,i)=>{q.x=[-7,-3.5,3.5,7][i];q.y=0;q.inv=0;q.hurtT=0;q.act=null;q.sup=null});return 'ok'}""", boss)
                if r != "ok":
                    print("FAILED:", r); sys.exit(2)
                pg.wait_for_timeout(1500)
                pg.evaluate("()=>{__sbf.app.paused=true}")
                pg.wait_for_timeout(600)
                img = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
                img.save(OUT / f"{boss}_{tag}.png")
                boxes = pg.evaluate("""()=>{const c=__sbf.view.showcase.camera,P=(x,y)=>{const v=new c.position.constructor(x,y,0).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]};
                    return __sbf.app.S.heroes.map(q=>[...P(q.x-1,q.y+3.2),...P(q.x+1,q.y)])}""")
                L = lum(img)
                rows = []
                for x0, y0, x1, y1 in boxes:
                    x0, x1, y0, y1 = int(max(0, x0)), int(min(1279, x1)), int(max(0, y0)), int(min(639, y1))
                    if x1 - x0 < 8 or y1 - y0 < 8: continue
                    f = np.median(L[y1 + 2:y1 + 14, x0:x1])
                    rows.append(float(np.mean(np.abs(L[y0:y1, x0:x1] - f) > .06)))
                score[boss] = rows
                print(boss, " ".join(f"{v:.2f}" for v in rows), "boxes", [[int(v) for v in b] for b in boxes])
                pg.close()
        finally:
            br.close()
    srv.shutdown()
    if errors:
        print("page errors:", errors[:5]); sys.exit(1)
    c, s = np.mean(score["champion"]), np.mean(score["seraph"])
    print(f"differs-from-floor share: champion {c:.2f} seraph {s:.2f}")
    sys.exit(0 if s >= c else 1)


if __name__ == "__main__":
    main()
