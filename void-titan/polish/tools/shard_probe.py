"""Which pack effect draws the "giant red shards"? Champion fights with blood OFF (the shards were seen there), and every
~0.25 s the page measures every live fx particle: its effect id, layer texture, world size and its size ON SCREEN (projected
half-width in px) and whether it sits between the camera and the arena (view-space depth nearer than the walkway's front edge).
Prints the worst offenders per effect and saves the frame with the most red. One headless Chromium per run, closed at the end.

    py void-titan/polish/tools/shard_probe.py [runs=4] [seconds=12] [out_dir]
Exit 1 if any particle is wider on screen than LIMIT_PX (default 220 px at 1280x720) or nearer the camera than the arena.
"""
import sys, io, os, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
RUNS = int(sys.argv[1]) if len(sys.argv) > 1 else 4
SECS = float(sys.argv[2]) if len(sys.argv) > 2 else 12
OUT = Path(sys.argv[3]) if len(sys.argv) > 3 else ROOT / "void-titan/polish/out/shards"
LIMIT_PX = float(os.environ.get("LIMIT_PX", "220"))
SEED = "let s=%d;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};"
HEROES = ["Blade", "Shade", "Rivet", "Ember", "Hawk", "Frost"]

# per particle: projected half-size in px from its world size at its view depth; 'near' = closer to the camera than z_front
MEASURE = """()=>{const F=__sbfFx,cam=__sbf.view.showcase.camera,THREE_V=cam.position.constructor;const H=innerHeight;
 const f=H/2/Math.tan(cam.fov*Math.PI/360);const out={};const v=new THREE_V();
 for(const p of F.parts){v.set(p.x,p.y,p.z).applyMatrix4(cam.matrixWorldInverse);const d=-v.z;const u=p.a/p.life;
  const so=1;const w=Math.max(p.sz,p.sy)*so;const px=d>0.05?w*f/d:1e9;const k=p.I.id+' | '+p.L.tex;
  const o=out[k]||(out[k]={n:0,maxPx:0,maxW:0,minD:1e9,near:0,ex:null});o.n++;if(px>o.maxPx){o.maxPx=px;o.ex={x:+p.x.toFixed(2),y:+p.y.toFixed(2),z:+p.z.toFixed(2),sz:+p.sz.toFixed(2),sy:+p.sy.toFixed(2),d:+d.toFixed(2),s:p.I.s,mode:p.L.mode,blend:p.L.blend}}
  o.maxW=Math.max(o.maxW,w);o.minD=Math.min(o.minD,d);if(d<__nearD)o.near++}
 return out}"""


def red_fraction(png):
    im = Image.open(io.BytesIO(png)).convert("RGB").resize((320, 180))
    px = list(im.getdata())
    return sum(1 for r, g, b in px if r > 150 and g < 70 and b < 70) / len(px)


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    worst = {}
    errors = []
    best = (0, None, None)
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for run in range(RUNS):
                pg = br.new_page(viewport={"width": 1280, "height": 720})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script(SEED % (101 + run * 17))
                pg.add_init_script("localStorage.setItem('sbf_settings',JSON.stringify({blood:'off',sound:false}));localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf-intro-seen','champion')")
                pg.goto(base + "?cpus=2"); pg.wait_for_function("window.__sbf&&window.__sbfFx&&window.__sbfFx.doc", timeout=60000)
                hero = HEROES[run % len(HEROES)]
                r = pg.evaluate("""async(name)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
                    __sbf.startLocal([__sbf.ROSTER.findIndex(r=>r.n===name)],2);await new Promise(r=>setTimeout(r,300));
                    await __sbf.view.loadBoss('champion');return m.pickBoss(A.S,'champion')?'ok':'pick failed'}""", hero)
                if r != "ok": print("FAILED", r); sys.exit(2)
                # the walkway's front edge in view depth: anything nearer than the camera-to-front-edge distance is between camera and arena
                near = pg.evaluate("()=>{const cam=__sbf.view.showcase.camera;return Math.max(1,cam.position.z-6.5)}")
                pg.evaluate(f"()=>{{window.__nearD={near}}}")
                names = pg.evaluate("()=>__sbf.app.S.heroes.map(h=>h.name)")
                t = 0.0
                while t < SECS:
                    pg.wait_for_timeout(250); t += .25
                    m = pg.evaluate(MEASURE)
                    for k, o in m.items():
                        w = worst.setdefault(k, {"n": 0, "maxPx": 0, "maxW": 0, "minD": 1e9, "near": 0, "ex": None, "runs": set()})
                        w["n"] += o["n"]; w["near"] += o["near"]; w["maxW"] = max(w["maxW"], o["maxW"]); w["minD"] = min(w["minD"], o["minD"]); w["runs"].add(run)
                        if o["maxPx"] > w["maxPx"]: w["maxPx"] = o["maxPx"]; w["ex"] = dict(o["ex"], t=t, heroes=names)
                    if any(o["maxPx"] > LIMIT_PX for o in m.values()) or int(t * 4) % 4 == 0:
                        png = pg.screenshot(); rf = red_fraction(png)
                        if rf > best[0]: best = (rf, png, f"run{run} {names} t={t:.2f}")
                pg.close()
        finally:
            br.close()
    rows = sorted(worst.items(), key=lambda kv: -kv[1]["maxPx"])
    bad = 0
    print(f"{'effect | texture':70s} {'parts':>6s} {'maxPx':>7s} {'maxW':>6s} {'minD':>6s} near")
    for k, w in rows[:30]:
        flag = w["maxPx"] > LIMIT_PX or w["near"] > 0
        bad += flag
        print(f"{k[:70]:70s} {w['n']:6d} {w['maxPx']:7.0f} {w['maxW']:6.2f} {w['minD']:6.2f} {w['near']:4d} {'<-- OVER' if flag else ''}")
        if flag: print("      worst:", json.dumps(w["ex"]))
    if best[1]:
        f = OUT / "most_red.png"; f.write_bytes(best[1]); print("most red frame", round(best[0], 3), best[2], "->", f)
    if errors: print("PAGE ERRORS:", errors[:5]); sys.exit(1)
    print("RESULT", "FAIL" if bad else "PASS", f"({bad} effect layers over {LIMIT_PX:.0f} px or nearer than the arena)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
