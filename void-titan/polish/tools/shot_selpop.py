"""select-model-pop evidence: how long after the hero select card opens before its hero is on the pedestal.
    py void-titan/polish/tools/shot_selpop.py [--tag before|after] [--idle MS] [--net]
For each aspect (1280x640, 920x1000, 800x400): load the page, sit on the title for --idle ms (default 2500, a player reading it),
press SOLO, then poll the carousel probe every 50 ms for the chosen hero's model (probe().ready) and shoot the screen 0.6 s after
the card opened. Prints one line per aspect: ready_ms (time to the model) and the shot path. Fails (exit 1) on any page error or
console.error, or if a hero never arrives within 8 s. One headless Chromium."""
import sys, time, threading, http.server, socketserver, functools
from pathlib import Path
GAME = Path(__file__).resolve().parents[2]
ROOT = GAME.parent
TAG = sys.argv[sys.argv.index("--tag") + 1] if "--tag" in sys.argv else "now"
NET = "--net" in sys.argv
IDLE = int(sys.argv[sys.argv.index("--idle") + 1]) if "--idle" in sys.argv else 2500
OUT = GAME / "polish" / "out" / "selpop"
OUT.mkdir(parents=True, exist_ok=True)
ASPECTS = {"1280x640": (1280, 640, False), "920x1000": (920, 1000, False), "800x400": (800, 400, True)}

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

def main():
    from playwright.sync_api import sync_playwright
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []; bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for name, (w, h, touch) in ASPECTS.items():
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
                pg = ctx.new_page()
                if NET:   # a home connection to GitHub Pages: 40 ms round trip, 2.5 MB/s down (the local server is otherwise instant)
                    cdp = ctx.new_cdp_session(pg); cdp.send("Network.enable")
                    cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 40, "downloadThroughput": 2_500_000, "uploadThroughput": 1_000_000})
                pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300]))
                pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                pg.wait_for_function("!document.querySelector('#load')", timeout=30000)
                pg.wait_for_timeout(IDLE)
                warm = pg.evaluate("(()=>{const s=window.__sbfSelect3d;return s?s.probe().loaded:-1})()")   # heroes already on their pedestals before the card opens
                pg.evaluate("document.querySelector('#bSolo').click()")
                t0 = time.perf_counter(); ready = None; shot = False
                while time.perf_counter() - t0 < 8:
                    el = time.perf_counter() - t0
                    if ready is None and pg.evaluate("(()=>{const s=window.__sbfSelect3d;return !!(s&&s.probe().ready)})()"): ready = el
                    if not shot and el >= 0.6:
                        pg.screenshot(path=str(OUT / f"{TAG}_{name}.png")); shot = True
                    if shot and ready is not None: break
                    pg.wait_for_timeout(50)
                if ready is None: bad += 1
                hero = pg.evaluate("(document.querySelector('#dname')||{}).textContent||'?'").strip()[:20]
                print(f"{name}: hero={hero} warm_before_open={warm} ready_ms={'NEVER' if ready is None else round(ready * 1000)} shot={OUT / f'{TAG}_{name}.png'}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors: print("ERR", e)
    return 1 if errors or bad else 0

sys.exit(main())
