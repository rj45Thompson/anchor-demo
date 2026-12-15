"""Evidence for one boss attack: start a local fight, force the attack, and save frames (UC-SBF9 step 5).

    py void-titan/polish/tools/shot_attack.py <boss> <attack> <out_prefix> [delays_s ...]
    e.g. py void-titan/polish/tools/shot_attack.py champion maceslam polish/out/ring 0.8 1.4 2.0

Attack names are the keys of BOSS_ATTACKS in sim.js. Exits 2 if the fight or the attack can't be started, so a missing frame
never passes for an empty one. One headless browser, closed at the end.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


def main():
    boss, atk, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
    delays = [float(x) for x in sys.argv[4:]] or [1.0]

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=" + __import__("os").environ.get("SHOT_CPUS", "2")   # SHOT_CPUS=0: no random CPU heroes, so a frame shows only the attack
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": int(__import__("os").environ.get("SHOT_W","1280")), "height": int(__import__("os").environ.get("SHOT_H","640"))}, has_touch=__import__("os").environ.get("SHOT_W","1280")!="1280")
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            started = pg.evaluate("""async([id,atk])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],+(new URLSearchParams(location.search).get('cpus')??2));
                await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(id==='colossus')A.S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);
                if(!m.pickBoss(A.S,id))return 'pick failed';await new Promise(r=>setTimeout(r,4000));
                if(!m.BOSS_ATTACKS||!m.BOSS_ATTACKS[atk])return 'no attack '+atk;m.forceAttack(A.S,atk);return 'ok'}""", [boss, atk])
            if started != "ok":
                print("FAILED:", started); sys.exit(2)
            t0 = 0.0
            for i, d in enumerate(sorted(delays)):
                pg.wait_for_timeout(int((d - t0) * 1000)); t0 = d
                out = Path(f"{prefix}_{i}_{d:.1f}s.png"); out.parent.mkdir(parents=True, exist_ok=True)
                pg.screenshot(path=str(out)); print(out)
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
