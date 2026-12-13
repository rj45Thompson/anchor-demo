"""hero-face-camera: does a standing hero show the camera its chest, facing either way?

    py void-titan/polish/tools/face_probe.py [--shots DIR] [hero_index ...]     (default: every hero in ROSTER)

In a live solo fight the hero stands idle, facing right and then left, and the chest direction of the drawn model (from its two
upper arms) is averaged over 2 s of the game's own frames. FAIL when the chest is more than LIMIT degrees off the camera (the
back or a flat side is shown) or does not lean the way the hero faces (left/right must stay obvious). --shots saves a crop of
each hero facing each way. Stick heroes are drawn from points and are not measured. One headless browser.
"""
import sys, io, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
LIMIT, LEAN = 65, 15

JS = """async([i,f])=>{const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([i],0,'champion');const id=A.local[0].heroId;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));let o;for(let n=0;n<300;n++){await wait(100);o=__sbfHeroes.get(id);if(o&&o.ch===i&&o.ready)break}
 const name=__sbf.ROSTER[i].n;if(!o||!o.ready)return{name,err:'never drawn'};if(o.stick)return{name,stick:true};
 const l=o.bones['UpperArm.L'],r=o.bones['UpperArm.R'];if(!l||!r)return{name,err:'no upper arms'};
 const h=()=>A.S.heroes.find(q=>q.id===id);const hold=()=>{const q=h();q.face=f;q.vx=0;q.inv=9};
 for(let n=0;n<20;n++){hold();await wait(50)}
 const V=o.g.position.constructor;let sx=0,sz=0;for(let n=0;n<40;n++){hold();await wait(50);o.g.updateMatrixWorld(true);
  const a=l.getWorldPosition(new V()),b=r.getWorldPosition(new V()),x=a.x-b.x,z=a.z-b.z,m=Math.hypot(x,z);sx+=-z/m;sz+=x/m}
 const box={x:o.tx,y:o.ty};return{name,yaw:Math.round(Math.atan2(sx,sz)*180/Math.PI),box}}"""


def main():
    args = sys.argv[1:]
    shots = None
    if "--shots" in args:
        k = args.index("--shots"); shots = Path(args[k + 1]); del args[k:k + 2]; shots.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, bad = [], []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
            for i in [int(x) for x in args] or range(pg.evaluate("__sbf.ROSTER.length")):
                for f in (1, -1):
                    r = pg.evaluate(JS, [i, f])
                    if r.get("stick"):
                        print(f"{i:2} {r['name']:10} stick figure, not measured"); break
                    if r.get("err"):
                        print(f"{i:2} {r['name']:10} {r['err']}"); bad.append(r['name']); break
                    yaw = r["yaw"]; ok = abs(yaw) <= LIMIT and yaw * f >= LEAN
                    print(f"{i:2} {r['name']:10} facing {'right' if f > 0 else 'left '} chest {yaw:4} deg off camera {'ok' if ok else 'BAD'}")
                    if not ok: bad.append(f"{r['name']} {'R' if f > 0 else 'L'}")
                    if shots:
                        x, y = r["box"]["x"], r["box"]["y"]
                        pg.screenshot(path=str(shots / f"{i:02}_{'R' if f > 0 else 'L'}.png"),
                                      clip={"x": max(0, min(1280 - 160, x - 80)), "y": max(0, min(640 - 200, y - 10)), "width": 160, "height": 200})
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS:", errors[:5])
    print(f"FAIL ({len(bad)}): " + ", ".join(bad) if bad else "PASS")
    sys.exit(1 if bad or errors else 0)


if __name__ == "__main__":
    main()
