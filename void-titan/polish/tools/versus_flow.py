"""TEAM VERSUS in a real browser (versus.js, versus.ui.js).

    py void-titan/polish/tools/versus_flow.py [--phone] [--shots DIR] [--perf]

Walks title > TEAM VERSUS setup (shot) > a 2v2 with CPUs (mid-combo shot with percents) > a forced ring-out (shot) > a CPU match run to its winner with
no console error > the results card (shot, XP and coins line). --perf measures the frame time with 8 heroes on screen.
"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); import hub_route as HR
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
PHONE = "--phone" in sys.argv
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
VIEW = (800, 400) if PHONE else (1280, 640)


def main():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []; tag = "touch" if PHONE else "desk"
    def shot(pg, name):
        if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True); pg.screenshot(path=str(SHOTS / f"vs_{tag}_{name}.png"))
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            ctx = br.new_context(viewport={"width": VIEW[0], "height": VIEW[1]}, has_touch=PHONE, is_mobile=PHONE)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append("pageerror " + str(e)))
            pg.on("console", lambda m: errors.append("console " + m.text) if m.type == "error" else None)
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(1500)
            HR.station(pg, "versus", PHONE); pg.wait_for_selector("#vsset:not([hidden])"); pg.wait_for_timeout(900)   # UC-HUB: the Versus Arena
            rows = pg.evaluate("document.querySelectorAll('#vsset .vsrow').length"); assert rows == 1, f"default setup is you alone (no computer players unless added), has {rows}"
            for _ in range(3): pg.click("#vsAddC")
            shot(pg, "setup")
            pg.click("#vsAddC"); pg.click("#vsAddC"); pg.click("#vsAddC"); pg.click("#vsAddC")   # up to 8
            assert pg.evaluate("document.querySelectorAll('#vsset .vsrow').length") == 8 and pg.evaluate("document.querySelector('#vsAddC').disabled"), "eight fighters is the cap"
            shot(pg, "setup8")
            for i in (7, 6, 5, 4): pg.click(f"#vsset [data-act=del][data-i=\"{i}\"]")
            pg.click("#vsGo"); pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'&&document.body.classList.contains('vs')", timeout=15000); pg.wait_for_timeout(1500)
            # a 2v2 mid-combo: put the human next to a foe and let the fight run until percents show
            pg.evaluate("""()=>{const S=__sbf.app.S,hs=S.heroes;hs[0].cpu=true;hs[1].x=-3;hs[2].x=0;hs[3].x=3;hs[0].x=-5}""")
            pg.wait_for_function("__sbf.app.S.heroes.some(h=>h.pct>20)", timeout=30000); pg.wait_for_timeout(300)
            shot(pg, "fight")
            # a ring-out: throw a foe past the right blast zone, shoot a frame while the burst is up
            pg.evaluate("""()=>{const S=__sbf.app.S;const h=S.heroes.find(h=>h.team===1&&!h.gone);h.x=S.vs.bx-.5;h.vx=30;h.fling=1;h.lastHit={id:S.heroes[0].id,t:S.vs.t}}""")
            pg.wait_for_function("__sbf.app.S.heroes.some(h=>h.gone||h.falls>0||__sbf.app.S.vs.ko.length>0)", timeout=5000); pg.wait_for_timeout(120)   # the ring-out itself: "gone" lasts 1.2 s, shorter than a slow poll
            shot(pg, "ringout")
            # to the end: a CPU match to its winner, stepped through the page's own sim (no console error allowed)
            r = pg.evaluate("""()=>{const A=__sbf.app,S=A.S;let n=0;while(S.phase==='play'&&n<60*600){__sbf.stepN(1);n++}return {n,phase:S.phase,w:S.vs.winner}}""")
            assert r["phase"] == "end" and r["w"] in (0, 1), f"CPU match did not finish: {r}"
            pg.wait_for_selector("#vres:not([hidden])", timeout=10000); pg.wait_for_timeout(900)
            assert pg.inner_text("#vrT").endswith("TEAM WINS"), pg.inner_text("#vrT")
            xp = pg.inner_text("#vrXp"); assert "XP" in xp and "gold" in xp, "results show XP and gold: " + xp
            shot(pg, "results")
            print(f"match: {r['n']/60:.0f} s sim, winner {r['w']}; results line: {xp}")
            # rematch and leave
            pg.click("#vrAgain"); pg.wait_for_function("__sbf.app.S.phase==='play'&&__sbf.app.S.vs.t<1", timeout=8000)
            pg.evaluate("__sbf.app.S.heroes.forEach(h=>{if(h.team===1){h.stocks=0;h.out=true}})")
            pg.wait_for_selector("#vres:not([hidden])", timeout=8000); pg.click("#vrLeave"); pg.wait_for_function("__sbf.app.role==='lobby'&&__sbfHub.near==='versus'", timeout=10000)   # UC-HUB: back out of the Versus Arena
            if "--perf" in sys.argv:
                HR.station(pg, "versus", PHONE); pg.wait_for_selector("#vsset:not([hidden])")
                for _ in range(4): pg.click("#vsAddC")
                pg.click("#vsGo"); pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'", timeout=15000); pg.wait_for_timeout(3000)
                f = pg.evaluate("""()=>new Promise(res=>{const t=[];let last=performance.now();const f=now=>{t.push(now-last);last=now;if(t.length<240)requestAnimationFrame(f);else{t.shift();t.sort((a,b)=>a-b);res({n:__sbf.app.S.heroes.length,med:t[t.length>>1],p95:t[Math.floor(t.length*.95)],max:t[t.length-1]})}};requestAnimationFrame(f)})""")
                print("perf 8 heroes:", json.dumps(f))
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("ERRORS:", errors[:8]); sys.exit(1)
    print(f"PASS versus_flow ({tag}): setup, 8 cap, 2v2 fight with percents, ring-out, CPU match to a winner, results with XP and coins, rematch, leave; no console error")


if __name__ == "__main__":
    main()
