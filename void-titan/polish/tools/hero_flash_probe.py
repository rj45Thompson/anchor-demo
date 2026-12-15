"""hero-white-ghost: does your hero stay readable while it flashes from a hit?

    py void-titan/polish/tools/hero_flash_probe.py <out_prefix> [w h]
One headless browser. For each hero it grabs the hero box with no hit and during the hit flash, takes the pixels the flash
changed, and prints the share of them that are near white (every channel high, little colour). Writes <prefix>.png: one row
per hero, normal | flash. FAIL when any hero's flash is more than MAX_WHITE near-white, or no flash is seen at all.
"""
import io, sys, threading, functools, http.server, socketserver
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
HEROES = [0, 1, 2, 3, 20]
MAX_WHITE = 0.12      # near-white share the flash may add
MIN_RED = 4           # and it must still be seen: how much redder than the normal frame (motion alone moves it by about 0;
                      # the changed pixels include moved background, which dilutes a small hero at 800x400)
SHOTS = 8

BOX = """()=>{const h=__sbf.app.S.heroes[0],c=__sbf.view.showcase.camera,p=(x,y)=>{const v=new c.position.constructor(x,y,0).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]};
    const a=p(h.x-.9,h.y+3.0),b=p(h.x+.9,h.y);return [a[0],a[1],b[0],b[1]]}"""


def grab(pg):
    """SHOTS frames of the hero box; the hit flash blinks, so some frames land on each side of it. Sorted by redness."""
    out = []
    for _ in range(SHOTS):
        pg.wait_for_timeout(41)
        box = pg.evaluate(BOX)
        img = Image.open(io.BytesIO(pg.screenshot())).convert("RGB").crop(tuple(int(v) for v in box))
        px = np.asarray(img).astype(float)
        out.append((float((px[..., 0] - (px[..., 1] + px[..., 2]) / 2).mean()), img))
    return [i for _, i in sorted(out, key=lambda t: t[0])]


def near_white(normal, flash):
    a, b = np.asarray(normal).astype(int), np.asarray(flash).astype(int)
    if a.shape != b.shape:
        n = min(a.shape[0], b.shape[0]), min(a.shape[1], b.shape[1])
        a, b = a[:n[0], :n[1]], b[:n[0], :n[1]]
    changed = (np.abs(b - a).max(axis=2) > 18)
    if changed.sum() < 60:
        return None, int(changed.sum())
    def white(px):
        return float(((px.min(axis=1) > 190) & (px.max(axis=1) - px.min(axis=1) < 45)).mean())

    def red(px):
        return float((px[:, 0] - (px[:, 1] + px[:, 2]) / 2).mean())
    # white ADDED by the flash (a white hero is white already), and how much redder the flash is than the normal frame
    return (white(b[changed]) - white(a[changed]), red(b[changed]) - red(a[changed])), int(changed.sum())


def main():
    prefix = sys.argv[1]
    w, h = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (800, 400)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors, rows, bad = [], [], []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for ch in HEROES:
                pg = br.new_page(viewport={"width": w, "height": h})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
                r = pg.evaluate("""async(ch)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],0);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');if(!m.pickBoss(A.S,'knight'))return 'pick failed';
                    await new Promise(r=>setTimeout(r,9000));Object.assign(A.S.boss,{state:'idle',st:0,next:999,supT:999});const q=A.S.heroes[0];q.x=-4.2;return m.ROSTER[q.ch].n}""", ch)
                if r == "pick failed":
                    print("FAILED:", r); sys.exit(2)
                pg.wait_for_timeout(2000)
                pg.evaluate("()=>{const q=__sbf.app.S.heroes[0];q.inv=0;q.hurtT=0}")
                normal = grab(pg)[len(range(SHOTS)) // 2]
                pg.evaluate("()=>{const q=__sbf.app.S.heroes[0];q.hurtT=999}")
                pg.wait_for_timeout(900)   # past the first frames of the flinch
                flash = grab(pg)[-1]
                got, n = near_white(normal, flash)
                print(f"{w}x{h} {r:12s} changed px {n:6d}  " + ("no flash seen" if got is None else f"near white added {got[0]:+.0%}  redder by {got[1]:+.0f}"))
                if got is None or got[0] > MAX_WHITE or got[1] < MIN_RED:
                    bad.append(r)
                rows.append((normal, flash))
                pg.close()
        finally:
            br.close()
    srv.shutdown()
    k = 3
    rows = [[f.resize((f.width * k, f.height * k), Image.NEAREST) for f in pair] for pair in rows]
    sheet = Image.new("RGB", (sum(r[0].width + r[1].width + 8 for r in rows), max(max(f.height for f in r) for r in rows)), (255, 0, 255))
    x = 0
    for a, b in rows:
        sheet.paste(a, (x, 0)); sheet.paste(b, (x + a.width, 0)); x += a.width + b.width + 8
    sheet.save(f"{prefix}.png")
    if errors:
        print("page errors:", errors[:5]); sys.exit(1)
    print("FAIL " + ", ".join(bad) if bad else "PASS")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
