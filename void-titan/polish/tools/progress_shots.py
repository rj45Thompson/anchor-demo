"""Evidence for the player-level rewards (h-progress): rings under your hero per level, the end-card XP bar, the profile card.

    py void-titan/polish/tools/progress_shots.py rings polish/out/ring     # one frame per ring style (levels 1 5 10 15 20 30)
    py void-titan/polish/tools/progress_shots.py xpbar polish/out/xp       # end card: bar before / mid / after a level-up
    py void-titan/polish/tools/progress_shots.py profile polish/out/prof   # the profile panel from the title

Sets the saved profile ('brp-profile') in localStorage, plays a real local fight and reads the page. Exits 2 when a step cannot run,
1 on a page error. One headless browser, closed at the end.
"""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
PROFILE = {"v": 1, "level": 1, "xp": 0, "total": 0, "wins": 0, "fights": 0, "team": 0, "beaten": []}


def main():
    what, prefix = sys.argv[1], sys.argv[2]

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors = []
    Path(prefix).parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))

            def boot(prof):
                pg.goto(url)
                pg.evaluate("p=>localStorage.setItem('brp-profile',JSON.stringify(p))", prof)
                pg.goto(url)
                pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)

            def fight():
                r = pg.evaluate("""async()=>{const m=await import('./sim.js'),A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';
                    await new Promise(r=>setTimeout(r,1500));return 'ok'}""")
                for _ in range(4): pg.keyboard.press("Space"); pg.wait_for_timeout(400)
                pg.wait_for_timeout(2500)
                if r != "ok": print("FAILED:", r); sys.exit(2)

            if what == "rings":
                for lv in map(int, __import__('os').environ.get('RING_LEVELS', '1,5,10,15,20,30').split(',')):
                    boot({**PROFILE, "level": lv}); fight()
                    pg.wait_for_timeout(600)
                    out = f"{prefix}_L{lv}.png"; pg.screenshot(path=out); print(out)
            elif what == "xpbar":
                boot({**PROFILE, "level": 1, "xp": 100}); fight()
                pg.evaluate("__sbf.app.S.boss.hp=1")
                pg.wait_for_selector("#end:not([hidden])", timeout=40000)
                for i, d in enumerate((0.3, 0.9, 3.3)):
                    pg.wait_for_timeout(int(d * 1000)); out = f"{prefix}_{i}.png"; pg.screenshot(path=out); print(out)
            elif what == "profile":
                boot({**PROFILE, "level": 12, "xp": 300, "total": 4100, "wins": 9, "fights": 14, "team": 31, "beaten": ["champion", "vharaxis"]})
                pg.click("#bProfile"); pg.wait_for_timeout(500)
                out = f"{prefix}_0.png"; pg.screenshot(path=out); print(out)
            else:
                print("unknown:", what); sys.exit(2)
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
