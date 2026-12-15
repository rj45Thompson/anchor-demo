"""Is danger felt at the edge of vision? (AAA audit aaa-low-hp-feedback)

    py void-titan/polish/tools/lowhp_probe.py OUT [BOSS] [MIN]     (BOSS default knight, MIN = levels the border must gain, default 12)

Starts a fight (Storm + 3 CPUs, Celestial Knight) at 1280x640, 920x1000 and 800x400 (touch), takes a frame at full health and one with
the local hero at 11 % (the sim held still: same moment, same boss state), and measures the mean red-minus-green-blue of the outer 40 px border.
Also checks the hero's card carries .low only in the 11 % frame. Prints one row per size; exits 1 if the 11 % border is not
redder by at least 12 levels or the card class is wrong, 2 if a fight could not start, 3 on a page error. One headless browser.
"""
import sys, io, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(1280, 640, False), (920, 1000, False), (800, 400, True)]
START = """async([hero,boss,cpus])=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);if(ch<0)return 'no hero '+hero;
 const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(!m.pickBoss(A.S,boss))return 'pick failed';return 'ok'}"""
SETHP = """f=>{const A=__sbf.app;for(const h of A.S.heroes)if(A.myIds.includes(h.id)){h.hp=Math.max(1,h.maxHp*f);h.inv=999}return 1}"""
CARD = """()=>({low:!!document.querySelector('#party .pf.me.low'),k:document.getElementById('lowEdge').dataset.k||'-'})"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def border_red(png, band=40):
    im = Image.open(io.BytesIO(png)).convert("RGB"); w, h = im.size; px = im.load(); tot = n = 0
    for x in range(w):
        for y in range(h):
            if x < band or x >= w - band or y < band or y >= h - band:
                r, g, b = px[x, y]; tot += r - (g + b) / 2; n += 1
    return tot / n


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    boss = sys.argv[2] if len(sys.argv) > 2 else 'knight'; need = float(sys.argv[3]) if len(sys.argv) > 3 else 12.0
    srv, url = serve(); errors = []; bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                res = pg.evaluate(START, ["Storm", boss, 3])
                if res != "ok": print("FAILED", res); sys.exit(2)
                pg.wait_for_timeout(9000)   # past the intro
                # low-hp-red-stages: the fight is held still, so both frames show the same moment and only the low-health look differs
                pg.evaluate("__sbf.app.paused=true")
                pg.evaluate(SETHP, 1.0); pg.wait_for_timeout(1500)
                full = pg.screenshot(); cf = pg.evaluate(CARD)
                best = None
                for _ in range(8):   # the edge beats: take the brightest of 8 frames, as a player sees it at the peak; hp re-set each time (a healer ally would lift it)
                    pg.evaluate(SETHP, 0.11); pg.wait_for_timeout(150); s = pg.screenshot(); r = border_red(s); c = pg.evaluate(CARD)
                    if best is None or r > best[0]: best = (r, s, c)
                low = best[1]; cl = best[2]
                (out / f"full_{boss}_{w}x{h}.png").write_bytes(full); (out / f"low_{boss}_{w}x{h}.png").write_bytes(low)
                rf, rl = border_red(full), best[0]
                ok = rl - rf >= need and (not cf["low"]) and cl["low"]
                bad += 0 if ok else 1
                print(f"{w}x{h}: border red full {rf:.1f} -> 11% {rl:.1f} (+{rl-rf:.1f}); card.low {cf['low']}->{cl['low']}; k {cf['k']}->{cl['k']}  {'PASS' if ok else 'FAIL'}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
