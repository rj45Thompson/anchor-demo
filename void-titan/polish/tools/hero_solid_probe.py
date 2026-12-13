"""Is your hero solid? (hero-washed-out) Crops of your own hero with and without the after-hit invulnerability, and in the middle of a super.

    py void-titan/polish/tools/hero_solid_probe.py <out_prefix> [boss]
One headless browser. Writes <prefix>_1280.png and <prefix>_800.png (strip: normal | invulnerable | super) and prints, per state,
the hero box's dark level (10th percentile luminance over several frames, lowest and highest). A see-through hero has lifted darks.
"""
import io, sys, threading, functools, http.server, socketserver
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SHOTS = 8


def box_of(pg):
    return pg.evaluate("""()=>{const h=__sbf.app.S.heroes[0],c=__sbf.view.showcase.camera,p=(x,y)=>{const v=new c.position.constructor(x,y,0).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]};
        const a=p(h.x-.9,h.y+3.4),b=p(h.x+.9,h.y);return [a[0],a[1],b[0],b[1]]}""")


def grab(pg):
    """SHOTS frames of the hero box: the blink changes 16 times a second, so some frames land on each side of it."""
    out = []
    for i in range(SHOTS):
        pg.wait_for_timeout(37)
        box = box_of(pg)
        img = Image.open(io.BytesIO(pg.screenshot())).convert("RGB").crop(tuple(int(v) for v in box))
        a = np.asarray(img).astype(float)
        out.append((float(np.percentile(a @ [0.2126, 0.7152, 0.0722], 10)), img))
    return sorted(out, key=lambda t: t[0])


def main():
    prefix = sys.argv[1]; boss = sys.argv[2] if len(sys.argv) > 2 else "knight"

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h in ((1280, 640), (800, 400)):
                pg = br.new_page(viewport={"width": w, "height": h})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
                r = pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(!m.pickBoss(A.S,id))return 'pick failed';
                    await new Promise(r=>setTimeout(r,9000));Object.assign(A.S.boss,{state:'idle',st:0,next:999,supT:999});const q=A.S.heroes[0];q.x=-4.2;return 'ok'}""", boss)
                if r != "ok":
                    print("FAILED:", r); sys.exit(2)
                pg.wait_for_timeout(2000)
                states = {}
                pg.evaluate("()=>{const q=__sbf.app.S.heroes[0];q.inv=0;q.hurtT=0}")
                states["normal"] = grab(pg)
                pg.evaluate("()=>{__sbf.app.S.heroes[0].inv=999}")
                states["invulnerable"] = grab(pg)
                pg.evaluate("()=>{const q=__sbf.app.S.heroes[0];q.inv=999;q.sup={t:0,dur:99,k:1e9,st:'float'}}")
                pg.wait_for_timeout(1200)
                states["super"] = grab(pg)
                frames = []
                for name, s in states.items():
                    print(f"{w}x{h} {name:13s} dark level p10: {s[0][0]:6.1f} .. {s[-1][0]:6.1f}")
                    frames.append(s[-1][1])
                k = 4 if w < 1000 else 3
                big = [f.resize((f.width * k, f.height * k), Image.NEAREST) for f in frames]
                strip = Image.new("RGB", (sum(b.width for b in big) + 8 * (len(big) - 1), max(b.height for b in big)), (255, 0, 255))
                x = 0
                for b in big:
                    strip.paste(b, (x, 0)); x += b.width + 8
                strip.save(f"{prefix}_{w}.png")
                pg.close()
        finally:
            br.close()
    srv.shutdown()
    if errors:
        print("page errors:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
