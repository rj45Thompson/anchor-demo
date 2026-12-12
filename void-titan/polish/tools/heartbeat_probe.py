"""Is danger heard? (low-hp-heartbeat)

    py void-titan/polish/tools/heartbeat_probe.py

A real fight (Storm + 3 CPUs, Celestial Knight) in headless Chromium. Reads the heartbeat node (heartbeat.js heart.graph()) and the
music-class meter at full health, at 11 %, under the pause menu and healed again; then holds the music bed stopped and measures the
heartbeat alone. Exits 1 on any wrong row, 2 if the fight could not start, 3 on a page or console error. One headless browser.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
START = """async([hero,boss,cpus])=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);
 const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 return m.pickBoss(A.S,boss)?'ok':'pick failed'}"""
# hold the local hero at fraction f for secs, sampling the node and the music meter every frame
HOLD = """async([f,secs])=>{const {heart}=await import('./heartbeat.js'),{sfx}=await import('./sfx.js');const A=__sbf.app;
 let peak=-200,wired=0,n=0,b0=null,b1=null;const end=performance.now()+secs*1000;
 while(performance.now()<end){for(const h of A.S.heroes)if(A.myIds.includes(h.id)){h.hp=Math.max(1,h.maxHp*f);h.inv=999}
  await new Promise(r=>requestAnimationFrame(r));n++;const g=heart.graph();if(g){wired++;if(b0===null)b0=g.beats;b1=g.beats}
  peak=Math.max(peak,(sfx.levels().music||{peak:-200}).peak)}
 return {wired:wired/n,beats:b0===null?0:b1-b0,peak:Math.round(peak*10)/10}}"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def main():
    srv, url = serve(); errors = []; bad = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append(m.text[:200]))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            pg.mouse.click(5, 5)
            if pg.evaluate(START, ["Storm", "knight", 3]) != "ok": print("FAILED to start"); sys.exit(2)
            pg.wait_for_timeout(9000)   # past the intro

            def row(name, f, secs, want):
                r = pg.evaluate(HOLD, [f, secs]); ok = want(r)
                print(f"{name:34s} node in {r['wired']*100:3.0f}% of frames, {r['beats']:2d} beats, music peak {r['peak']:6.1f} dBFS  {'PASS' if ok else 'FAIL'}")
                if not ok: bad.append(name)

            row("full health", 1.0, 3, lambda r: r["wired"] == 0)
            row("11 % health", .11, 6, lambda r: r["wired"] > .95 and 9 <= r["beats"] <= 14)
            pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
            if not pg.evaluate("!!document.querySelector('#pausemenu:not([hidden])')"): bad.append("pause menu did not open")
            row("11 %, pause menu open", .11, 2, lambda r: r["wired"] == 0)
            pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
            row("healed to 60 %", .6, 3, lambda r: r["wired"] == 0)
            pg.evaluate("async()=>{const {music}=await import('./music.js');music.held=true;music.stop(.2)}"); pg.wait_for_timeout(2000)
            row("bed stopped, full health", 1.0, 2, lambda r: r["peak"] < -60)
            row("bed stopped, 11 %: beat alone", .11, 4, lambda r: r["peak"] > -30)
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("FAIL " + ", ".join(bad) if bad else "PASS heartbeat")
    sys.exit(1 if bad else 0)


main()
