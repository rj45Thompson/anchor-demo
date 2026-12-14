"""dark-hero-on-dark-floor: how much a hero's outline separates from the black floor, with the back rim off and on.

One held fight per stage and size (sim paused). The frame is shot with STAGE_RIM 0 and 1; the pixels that change are the rim.
    py void-titan/polish/tools/rim_probe.py        frames in void-titan/polish/out/rim/; exit 1 if a dark stage's edge does not lift
"""
import functools, http.server, io, socketserver, sys, threading
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "void-titan" / "polish" / "out" / "rim"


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
    errors, bad = [], 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for boss in ("knight", "sovereign"):
                for w, h in ((1280, 640), (800, 400)):
                    pg = br.new_page(viewport={"width": w, "height": h})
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

                    def shot(k):
                        pg.evaluate("async k=>{(await import('./herorim.js')).STAGE_RIM.value=k}", k)
                        pg.wait_for_timeout(120)
                        return Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
                    boxes = pg.evaluate("""()=>{const c=__sbf.view.showcase.camera,P=(x,y)=>{const v=new c.position.constructor(x,y,0).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]};
                        return __sbf.app.S.heroes.map(q=>[...P(q.x-1,q.y+3.2),...P(q.x+1,q.y)])}""")
                    off, off2, on = shot(0), shot(0), shot(1)
                    off.save(OUT / f"{boss}_{w}_off.png"); on.save(OUT / f"{boss}_{w}_on.png")
                    lo, l2, l1 = lum(off), lum(off2), lum(on)
                    noise = np.abs(l2 - lo) > .01
                    rows = []
                    for x0, y0, x1, y1 in boxes:
                        s = (slice(max(0, int(y0)), int(y1)), slice(max(0, int(x0)), int(x1)))
                        rim = ((l1[s] - lo[s]) > .01) & ~noise[s]
                        if rim.sum() < 20:
                            rows.append((int(rim.sum()), 0, 0)); continue
                        floor = np.median(lo[s][~rim])
                        rows.append((int(rim.sum()), (np.median(lo[s][rim]) + .05) / (floor + .05), (np.median(l1[s][rim]) + .05) / (floor + .05)))
                    lifted = sum(1 for n, a, b in rows if n >= 20 and b > a)
                    print(f"{boss} {w}x{h}: " + " | ".join(f"{n}px {a:.2f}->{b:.2f}" for n, a, b in rows) + f"  lifted {lifted}/4")
                    bad += lifted < 3
                    pg.close()
        finally:
            br.close()
    srv.shutdown()
    if errors:
        print("page errors:", errors[:5]); sys.exit(1)
    print("FAIL" if bad else "PASS"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
