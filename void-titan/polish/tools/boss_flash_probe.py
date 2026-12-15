"""boss-white-flash: does the boss keep its face and armour while it flashes from a hit?

    py void-titan/polish/tools/boss_flash_probe.py <out_prefix> [w h]
One headless browser, one page per boss. It grabs the frame with no hit and with the hit flash held on, takes the pixels the
flash changed, and prints how much of them turned near white (every channel high, little colour) or clipped, and how much of
the picture's detail (brightness spread) is left. Writes <prefix>.png: one row per boss, normal | flash.
FAIL when any boss gains more than MAX_WHITE near-white, or loses more detail than MIN_DETAIL allows, or no flash is seen.
"""
import io, sys, threading, functools, http.server, socketserver
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
BOSSES = ["champion", "colossus", "knight", "seraph", "vharaxis", "sovereign"]
MAX_WHITE = 0.08      # near-white share the flash may add to the pixels it changes
MIN_DETAIL = 0.85     # brightness spread inside those pixels, flash / normal
MIN_LIFT = 6          # and the hit must still be seen: mean brightness (or redness) gained


def shot(pg, flash):
    pg.evaluate("(f)=>{const b=__sbf.app.S.boss;b.flash=f?999:-1}", flash)
    pg.wait_for_timeout(250)
    return Image.open(io.BytesIO(pg.screenshot())).convert("RGB")


def measure(normal, flash):
    a, b = np.asarray(normal).astype(float), np.asarray(flash).astype(float)
    changed = np.abs(b - a).max(axis=2) > 24
    n = int(changed.sum())
    if n < 500:
        return None, n
    pa, pb = a[changed], b[changed]
    white = lambda px: float(((px.min(axis=1) > 205) & (px.max(axis=1) - px.min(axis=1) < 45)).mean())
    clip = lambda px: float((px.max(axis=1) > 250).mean())
    lum = lambda px: px @ np.array([.299, .587, .114])
    red = lambda px: float((px[:, 0] - (px[:, 1] + px[:, 2]) / 2).mean())
    lift = max(float(lum(pb).mean() - lum(pa).mean()), red(pb) - red(pa))
    return (white(pb) - white(pa), clip(pb) - clip(pa), float(lum(pb).std() / max(1.0, lum(pa).std())), lift), n


def main():
    prefix = sys.argv[1]
    w, h = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (1280, 640)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors, rows, bad = [], [], []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for boss in BOSSES:
                pg = br.new_page(viewport={"width": w, "height": h})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
                ok = pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);
                    if(id==='colossus')A.S.done=m.BOSSES.filter(b=>!b.mega).map(b=>b.id);if(!m.pickBoss(A.S,id))return false;
                    await new Promise(r=>setTimeout(r,9000));Object.assign(A.S.boss,{state:'idle',st:0,next:999,supT:999});A.S.heroes[0].x=-4.2;return true}""", boss)
                if not ok:
                    print(f"FAILED: could not pick {boss}"); sys.exit(2)
                pg.wait_for_timeout(2000)
                normal = shot(pg, False)
                flash = shot(pg, True)
                got, n = measure(normal, flash)
                if got is None:
                    print(f"{w}x{h} {boss:10s} changed px {n:7d}  no flash seen"); bad.append(boss)
                else:
                    white, clip, detail, lift = got
                    print(f"{w}x{h} {boss:10s} changed px {n:7d}  near white {white:+.0%}  clipped {clip:+.0%}  detail x{detail:.2f}  lift {lift:+.0f}")
                    if white > MAX_WHITE or detail < MIN_DETAIL or lift < MIN_LIFT:
                        bad.append(boss)
                rows.append((normal, flash))
                pg.close()
        finally:
            br.close()
    srv.shutdown()
    tw, th = 480, int(480 * h / w)
    sheet = Image.new("RGB", (tw * 2 + 8, (th + 8) * len(rows)), (255, 0, 255))
    for i, (a, b) in enumerate(rows):
        sheet.paste(a.resize((tw, th)), (0, i * (th + 8))); sheet.paste(b.resize((tw, th)), (tw + 8, i * (th + 8)))
    sheet.save(f"{prefix}.png")
    if errors:
        print("page errors:", errors[:5]); sys.exit(1)
    print("FAIL " + ", ".join(bad) if bad else "PASS")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
