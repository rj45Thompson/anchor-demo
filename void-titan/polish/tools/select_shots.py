"""UC-SBF15 evidence: screenshots of the hero and boss 3D carousels at desktop (1280x640) and phone landscape (800x400).
    py void-titan/polish/tools/select_shots.py [--out DIR]
One headless Chromium. Fails (exit 1) on any page error or console.error."""
import sys, time, threading, http.server, socketserver, functools
from pathlib import Path
GAME = Path(__file__).resolve().parents[2]
ROOT = GAME.parent
OUT = Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else GAME / "polish" / "shots"
OUT.mkdir(parents=True, exist_ok=True)

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

def main():
    from playwright.sync_api import sync_playwright
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for name, (w, h) in {"desktop": (1280, 640), "phone": (800, 400)}.items():
                pg = br.new_page(viewport={"width": w, "height": h})
                pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300]))
                pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                pg.wait_for_timeout(1500)
                pg.click("#bSolo"); pg.wait_for_timeout(3500)
                pg.screenshot(path=str(OUT / f"hero_{name}_1.png"))
                for _ in range(2): pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(250)
                pg.wait_for_timeout(2500); pg.screenshot(path=str(OUT / f"hero_{name}_2.png"))
                # a locked hero (Rage is index 4 of the roster; locked until the Mega Boss falls)
                pg.evaluate("localStorage.removeItem('sbf_heroes_unlocked')")
                for _ in range(40):
                    if pg.evaluate("document.querySelector('#bFight').disabled"): break
                    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(120)
                pg.wait_for_timeout(2500); pg.screenshot(path=str(OUT / f"hero_{name}_locked.png"))
                pg.evaluate("localStorage.setItem('sbf_heroes_unlocked','1')")
                # boss select: a solo run, then the select phase shows by itself
                pg.evaluate("""()=>{const A=__sbf.app;A.role='local';A.mode='solo';document.querySelector('#bBack').click();__sbf.startLocal([0],2);A.S.done=['champion','knight']}""")
                pg.wait_for_timeout(4500); pg.screenshot(path=str(OUT / f"boss_{name}_1.png"))
                for i in range(2, 5):
                    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(2200); pg.screenshot(path=str(OUT / f"boss_{name}_{i}.png"))
                [pg.keyboard.press("ArrowLeft") for _ in range(5)]; pg.wait_for_timeout(2800)
                pg.screenshot(path=str(OUT / f"boss_{name}_beaten.png"))
                pg.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors: print("ERR", e)
    print("shots:", OUT); return 1 if errors else 0

sys.exit(main())
