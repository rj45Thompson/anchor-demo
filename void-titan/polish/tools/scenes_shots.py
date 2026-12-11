"""Shots and numbers for the shop-family backdrops (UC-SBF23: hall3d, bets3d, trainer3d) beside the item shop.

    py void-titan/polish/tools/scenes_shots.py [--scene hall|bets|trainer|shop|all] [--sizes 1280x640,...] [--out DIR] [--perf] [--js CODE]

One headless Chromium, closed at the end. For each scene and size writes <scene>_<w>x<h>.png and prints the subject rect and settled flag.
--perf also prints the mean and worst JS frame cost of the scene's own frame() and the rAF interval, so a scene can be set against the shop.
?scene=<name> (scenes_dev.js) shows a backdrop alone; 'shop' opens the real item shop the way shop_probe.py does."""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright
GAME = Path(__file__).resolve().parents[2]; ROOT = GAME.parent
ARG = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
SIZES = [(1280, 640, False), (920, 1000, False), (1000, 1000, False), (800, 400, True), (390, 844, True)]
if ARG("--sizes"):
    SIZES = [(int(s.split("x")[0]), int(s.split("x")[1]), int(s.split("x")[0]) < 900) for s in ARG("--sizes").split(",")]
SCENES = ["hall", "bets", "trainer", "shop"] if ARG("--scene", "all") == "all" else [ARG("--scene")]
OUT = Path(ARG("--out", GAME / "polish" / "out" / "shops3d")); OUT.mkdir(parents=True, exist_ok=True)
API = {"hall": "__sbfHall3d", "bets": "__sbfBets3d", "trainer": "__sbfTrainer3d", "shop": "__sbfShop3d"}

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
errs = []
OPEN_SHOP = """async()=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n==='Storm');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],2);
  await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');m.pickBoss(A.S,'knight');await new Promise(r=>setTimeout(r,2500));
  const h=A.S.heroes[0];h.gold=900;h.items=['tele'];A.S.boss.hp=1;for(let i=0;i<30;i++)__sbf.stepN(1);m.toSelect(A.S);await new Promise(r=>setTimeout(r,600))}"""
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for sc in SCENES:
            for (w, h, touch) in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
                if sc == "shop":
                    pg.goto(base); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfShop", timeout=30000)
                    pg.evaluate(OPEN_SHOP); pg.click("#bShop")
                else:
                    pg.goto(base + "?scene=" + sc + ("&" + ARG("--q") if ARG("--q") else ""))
                pg.wait_for_function(f"window.{API[sc]}&&window.{API[sc]}.open", timeout=40000)
                pg.wait_for_function(f"window.{API[sc]}&&(window.{API[sc]}.stats?window.{API[sc]}.stats.frames>60:true)", timeout=60000)
                pg.wait_for_timeout(1500)
                if ARG("--js"): print(pg.evaluate(ARG("--js")))
                res = pg.evaluate(f"()=>{{const a=window.{API[sc]};return a.probe?a.probe():null}}")
                if "--perf" in sys.argv:
                    perf = pg.evaluate("""async()=>{const n=[];let last=performance.now();await new Promise(res=>{let k=0;const f=()=>{const t=performance.now();n.push(t-last);last=t;if(++k<150)requestAnimationFrame(f);else res()};requestAnimationFrame(f)});
                      n.shift();n.sort((a,b)=>a-b);return {mean:n.reduce((a,b)=>a+b)/n.length,p95:n[Math.floor(n.length*.95)],max:n[n.length-1]}}""")
                    st = pg.evaluate("""async()=>{const V=__sbf.view.showcase,orig=V.hook,n=[];V.setHook((dt,c)=>{const t0=performance.now();orig(dt,c);n.push(performance.now()-t0)});
                      await new Promise(r=>setTimeout(r,3000));V.setHook(orig);n.sort((a,b)=>a-b);const m=n.reduce((a,b)=>a+b)/n.length;return {frames:n.length,mean_ms:m,p95_ms:n[Math.floor(n.length*.95)],max_ms:n[n.length-1]}}""")
                    print(sc, f"{w}x{h}", "perf", json.dumps({k: round(v, 2) for k, v in perf.items()}), "hook()", json.dumps({k: round(v, 2) for k, v in st.items()}))
                f = OUT / f"{sc}_{w}x{h}.png"; pg.screenshot(path=str(f)); print(sc, f"{w}x{h}", json.dumps(res), f)
                ctx.close()
    finally:
        br.close()
print("errors:", errs); sys.exit(1 if errs else 0)
