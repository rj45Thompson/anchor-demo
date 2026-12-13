"""aaa-hub-npcs-clip: over 60 s in the hub, how close does any hero get to another?

    py void-titan/polish/tools/hubspace_probe.py [--before] [--out DIR]

The player stands on the sparring bout, stands on one sparrer's mark, then walks through the bout again and again, on 1280x640 and
800x400 touch. Every animation frame the distances hero-sparrer and sparrer-sparrer are taken; the minimum must stay >= 0.6 m.
--before serves lobby.js as it is at HEAD (with only the sparrer positions exposed), for the comparison frame. Exit 1 on failure."""
import sys, subprocess, math
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow as mf

ARG = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
BEFORE = "--before" in sys.argv
OUT = Path(ARG("--out", str(Path(__file__).resolve().parents[1] / "out" / "hubspace"))); OUT.mkdir(parents=True, exist_ok=True)
A0, SR = 2.2, 5.4   # lobby.js: where the bout stands in the hub
C = (math.sin(A0) * SR, math.cos(A0) * SR)
ALONG = (math.cos(A0), -math.sin(A0))   # the line the two sparrers stand on
SAMPLE = """(()=>{window.__gap={near:99,pair:99,n:0};const f=()=>{const L=__sbf.lobby,s=L.spar,m=L.me;if(s.length===2&&m){const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),g=__gap;
g.near=Math.min(g.near,d(s[0],m),d(s[1],m));g.pair=Math.min(g.pair,d(s[0],s[1]));g.n++}requestAnimationFrame(f)};requestAnimationFrame(f)})()"""


def old_lobby(route):
    src = subprocess.run(["git", "-C", str(mf.ROOT), "show", "HEAD:void-titan/lobby.js"], capture_output=True, check=True).stdout.decode("utf-8")
    src = src.replace("get avs() { return avs; },", "get avs() { return avs; }, get spar() { return spar.filter((o) => o.holder.visible).map((o) => ({x: o.holder.position.x, z: o.holder.position.z})); },", 1)
    route.fulfill(body=src, content_type="text/javascript")


def main():
    from playwright.sync_api import sync_playwright
    srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors, bad = [], 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in ((1280, 640, False), (800, 400, True)):
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
                if BEFORE: ctx.route("**/void-titan/lobby.js*", old_lobby)
                pg = ctx.new_page(); pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfHub", timeout=45000); pg.wait_for_timeout(1500)
                if touch: pg.touchscreen.tap(w // 2, int(h * 0.85))
                else: pg.keyboard.press("KeyE")
                pg.wait_for_function("__sbf.lobby.me&&__sbf.lobby.spar.length===2", timeout=45000); pg.wait_for_timeout(2500)
                tag = f"{'before' if BEFORE else 'after'}_{w}x{h}"
                pg.evaluate(SAMPLE)
                pg.evaluate(f"__sbf.lobby.place({C[0]},{C[1]},{A0})")
                for i, wait in enumerate((3300, 3000)):   # two moments of the 9 s bout
                    pg.wait_for_timeout(wait); pg.screenshot(path=str(OUT / f"{tag}_on_{i}.png"))
                pg.wait_for_timeout(14000)
                mark = (C[0] + ALONG[0] * 0.8, C[1] + ALONG[1] * 0.8)
                pg.evaluate(f"__sbf.lobby.place({mark[0]},{mark[1]},{A0})")
                for i in range(5):   # on one sparrer's own mark: the frames that show a shared body
                    pg.wait_for_timeout(1800); pg.screenshot(path=str(OUT / f"{tag}_mark_{i}.png"))
                pg.wait_for_timeout(6000)
                for i in range(12):   # walk through it: along the sparrers' line and across it
                    ax = ALONG if i % 4 < 2 else (ALONG[1], -ALONG[0])
                    s = 3 if i % 2 == 0 else -3
                    pg.evaluate(f"__sbf.lobby.walkTo({C[0] + ax[0] * s},{C[1] + ax[1] * s})"); pg.wait_for_timeout(2100)
                    if i == 2: pg.screenshot(path=str(OUT / f"{tag}_walk.png"))
                g = pg.evaluate("__gap")
                ok = g["n"] > 300 and g["near"] >= 0.6 and g["pair"] >= 0.6
                bad += not ok
                print(f"{'PASS' if ok else 'FAIL'} {tag}: {g['n']} frames, closest hero-sparrer {g['near']:.2f} m, sparrer-sparrer {g['pair']:.2f} m")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors[:5]: print("ERR", e)
    return 1 if bad or errors else 0


if __name__ == "__main__":
    sys.exit(main())
