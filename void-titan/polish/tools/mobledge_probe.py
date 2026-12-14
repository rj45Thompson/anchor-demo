"""mob-under-ledge: a shield-bearer under each ledge must be in full view.

    py void-titan/polish/tools/mobledge_probe.py --shots DIR [--game ROOT]

A solo fight by the player's own path, every hero held at the middle, one shield-bearer pinned under the lowest ledge on each
side; crops of each at 1280x640 and 920x1000 to LOOK at. --game serves another copy of the repository (the "before" frames).
One headless Chromium, one page at a time. FAIL on a page error.
"""
import sys, threading, http.server, socketserver, functools
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow   # its Walker takes the player's own path: title, hub, Boss Gate, hero, boss

ROOT = Path(sys.argv[sys.argv.index("--game") + 1]) if "--game" in sys.argv else Path(__file__).resolve().parents[3]
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]); SHOTS.mkdir(parents=True, exist_ok=True)

PIN = """(side) => import('./sim.js').then(m => {
  const S = __sbf.app.S, list = m.PLATS[S.bossId].slice().sort((a, b) => a[2] - b[2] || a[0] - b[0]);
  const low = list.filter((p) => p[2] === list[0][2]), p = side < 0 ? low[0] : low[low.length - 1];
  const x = (p[0] + p[1]) / 2;
  S.boss.state = 'idle'; S.boss.next = 999; S.mobs = [];
  const mob = {id: 999, k: 'shield', x, y: 0, vy: 0, vx: 0, face: x < 0 ? 1 : -1, hp: m.MOB.shield.hp, max: m.MOB.shield.hp, cd: 99, wind: 0, hurt: 0, stun: 0, guard: m.MOB.shield.guard};
  S.mobs.push(mob);
  clearInterval(window.__pin);
  window.__pin = setInterval(() => { mob.x = x; mob.y = 0; mob.cd = 99; S.boss.next = 999; for (const h of S.heroes) { h.x = 0; h.y = 0; h.hp = h.max || h.hp; } }, 8);
  return {boss: S.bossId, plat: p};
})"""


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    from playwright.sync_api import sync_playwright
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        for w, h in ((1280, 640), (920, 1000)):
            ctx = br.new_context(viewport={"width": w, "height": h})
            ctx.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('brp-learn','{\"tut\":1}')")
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
            walk = menu_flow.Walker(pg, "mobledge", errors)
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(800)
            walk.start_solo_fight()
            pg.wait_for_function("__sbf.app.S.phase==='play'&&__sbf.app.S.boss.state!=='intro'", timeout=25000)
            pg.wait_for_timeout(2500)
            for side, name in ((-1, "left"), (1, "right")):
                info = pg.evaluate(PIN, side)
                pg.wait_for_timeout(1500)
                x = (info["plat"][0] + info["plat"][1]) / 2
                # the camera may still be moving: wait until the ledge's span is on screen before cropping
                pg.wait_for_function(f"(()=>{{const v=__sbf.view,a=v.mobScreen({x}-2.2,0),b=v.mobScreen({x}+2.2,0);return b[0]-a[0]>60&&b[0]>60&&a[0]<innerWidth-60}})()", timeout=10000)
                a = pg.evaluate(f"__sbf.view.mobScreen({x}-2.2,{info['plat'][2]}+1.2)")
                b = pg.evaluate(f"__sbf.view.mobScreen({x}+2.2,-.3)")
                x0, y0 = max(0, min(a[0], b[0])), max(0, min(a[1], b[1]))
                x1, y1 = min(w, max(a[0], b[0])), min(h, max(a[1], b[1]))
                pg.screenshot(path=str(SHOTS / f"{name}_{w}x{h}.png"), clip={"x": x0, "y": y0, "width": x1 - x0, "height": y1 - y0})
                print(w, h, name, info, "crop", [round(v) for v in (x0, y0, x1, y1)])
            ctx.close()
        br.close()
    if errors: print("FAIL page errors", errors[:3]); sys.exit(1)
    print("PASS frames in", SHOTS)


main()
