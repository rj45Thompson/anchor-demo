"""Evidence for one hero (UC-SBF10 steps 1-4): its portrait, then frames of it fighting under CPU control, then knocked down.

    py void-titan/polish/tools/shot_hero.py <HeroName> <out_prefix> [boss]

Writes <prefix>_portrait.png, <prefix>_f0..f5.png (fighting) and <prefix>_down.png (ragdoll). Exits 2 if the hero can't be put
in a fight, 1 on any page error.
"""
import sys, base64, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


def main():
    name, prefix = sys.argv[1], sys.argv[2]
    boss = sys.argv[3] if len(sys.argv) > 3 else "knight"

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    Path(prefix).parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            ch = pg.evaluate("n=>__sbf.ROSTER.findIndex(r=>r.n===n)", name)
            if ch < 0:
                print("FAILED: no hero", name); sys.exit(2)
            url_png = pg.evaluate("ch=>__sbf.view.heroPortrait(ch)", ch)
            Path(f"{prefix}_portrait.png").write_bytes(base64.b64decode(url_png.split(",", 1)[1]))
            ok = pg.evaluate("""async([ch,id])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],2);
                await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);await __sbf.view.loadHero(ch);if(!m.pickBoss(A.S,id))return false;
                A.S.heroes[0].cpu=true;A.S.heroes[0].x=-2;return true}""", [ch, boss])
            if not ok:
                print("FAILED: fight did not start"); sys.exit(2)
            pg.wait_for_timeout(3500)
            for i in range(6):
                pg.wait_for_timeout(700); out = f"{prefix}_f{i}.png"; pg.screenshot(path=out); print(out)
            pg.evaluate("()=>{const h=__sbf.app.S.heroes[0];h.cpu=false;h.hp=0;h.down=true;h.downT=99;h.inv=0}")
            pg.wait_for_timeout(1600); out = f"{prefix}_down.png"; pg.screenshot(path=out); print(out)
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
