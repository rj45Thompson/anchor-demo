"""Can you see the hero inside a shield? (backlog flat-fx-discs)

    py void-titan/polish/tools/shield_probe.py OUT [BOSS]      (BOSS default vharaxis)

Starts a fight (Storm + 3 CPUs) at 1280x640 and 800x400 (touch), holds it still, and takes the same moment three times: no shield, every
hero shielded (gold), every hero invulnerable (white). Around each hero it measures how much the shell changed the picture in the MIDDLE
(a circle of 45 % of the shell's radius) and on the EDGE (72-100 %). A shell you can see through changes the middle little and the edge a
lot. Exits 1 if a middle changes by more than what moves by itself plus MID levels or an edge by less than EDGE, 2 if a fight could not start, 3 on a page error.
"""
import sys, io, datetime, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(1280, 640, False), (800, 400, True)]
MID, EDGE = 6.0, 9.0
START = """async([hero,boss,cpus])=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);if(ch<0)return 'no hero '+hero;
 const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(!m.pickBoss(A.S,boss))return 'pick failed';return 'ok'}"""
# the heroes are spread along the walkway so that one shell does not sit in another's middle
SHIELD = """([sh,inv])=>{const A=__sbf.app;A.S.heroes.forEach((h,i)=>{h.x=-7.5+i*3.6;h.y=0;h.vx=0;h.vy=0;h.down=false;h.hp=h.maxHp;h.bf.shield=sh;h.bf.inv=inv});return A.S.heroes.length}"""
# screen centre and radius of each shell: the shell sits at y+1.3 and is R world units across
BOXES = """R=>__sbf.app.S.heroes.map(h=>{const v=__sbf.view,c=v.mobScreen(h.x,h.y+1.3),t=v.mobScreen(h.x,h.y+1.3+R);return [c[0],c[1],Math.abs(c[1]-t[1])]})"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def change(a, b, cx, cy, lo, hi):
    """mean change (0-255, the largest of R G B) between two frames on the ring lo..hi (pixels) around a centre"""
    d = ImageChops.difference(a, b); px = d.load(); w, h = d.size; tot = n = 0
    for x in range(max(0, int(cx - hi)), min(w, int(cx + hi) + 1)):
        for y in range(max(0, int(cy - hi)), min(h, int(cy + hi) + 1)):
            r2 = (x - cx) ** 2 + (y - cy) ** 2
            if lo * lo <= r2 <= hi * hi: tot += max(px[x, y]); n += 1
    return tot / n if n else 0.0


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    boss = sys.argv[2] if len(sys.argv) > 2 else 'vharaxis'
    radius = float(sys.argv[3]) if len(sys.argv) > 3 else 1.45
    srv, url = serve(); errors = []; bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.clock.install(); pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                res = pg.evaluate(START, ["Storm", boss, 3])
                if res != "ok": print("FAILED", res); sys.exit(2)
                pg.wait_for_timeout(9000)   # past the intro
                pg.evaluate("__sbf.app.paused=true"); pg.evaluate(SHIELD, [0, 0]); pg.wait_for_timeout(3000)
                pg.clock.pause_at(datetime.datetime.fromtimestamp((pg.evaluate("Date.now()") + 500) / 1000))   # page time stands: only the shields change between frames
                shots = {}
                for name, args in (("none", [0, 0]), ("gold", [9, 0]), ("white", [0, 9])):
                    pg.evaluate(SHIELD, args); pg.clock.run_for(17)
                    png = pg.screenshot(); (out / f"{name}_{boss}_{w}x{h}.png").write_bytes(png)
                    shots[name] = Image.open(io.BytesIO(png)).convert("RGB")
                pg.evaluate(SHIELD, [0, 0]); pg.clock.run_for(17)
                noise = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")   # the same no-shield moment again: what moves by itself
                boxes = pg.evaluate(BOXES, radius)
                for name in ("gold", "white"):
                    mids = [change(shots["none"], shots[name], x, y, 0, r * .45) for x, y, r in boxes]
                    edges = [change(shots["none"], shots[name], x, y, r * .72, r) for x, y, r in boxes]
                    still = [change(shots["none"], noise, x, y, 0, r * .45) for x, y, r in boxes]
                    med = lambda v: sorted(v)[len(v) // 2]
                    ok = med(mids) - med(still) <= MID and med(edges) >= EDGE
                    bad += 0 if ok else 1
                    print(f"{w}x{h} {name}: middle {med(mids):.1f} (moves by itself {med(still):.1f}), edge {med(edges):.1f}; "
                          f"radius {med([r for _, _, r in boxes]):.0f}px  {'PASS' if ok else 'FAIL'}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    sys.exit(1 if bad else 0)


main()
