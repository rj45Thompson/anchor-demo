"""Blackout check: the "black rectangle over the arena" seen in long Extra-blood fights. N full CPU fights (every hero a CPU, blood
Extra, a different boss each), ~60 s of fight each, the frame sampled every ~2 s; FAIL if any sample has a large uniform black region.

    py void-titan/polish/tools/blackout_check.py [fights=8] [seconds=60] [out_dir]

A sample is cut into a 32x18 grid (the bottom two rows left out: the walkway's front face is near-black there in every fight); a cell is black when 97 % of its pixels are at most luminance 3; the largest
region seen in the clean samples is reported (worstFraction) so the margin to the 4 % line is on record. The largest 4-connected group of black cells is the
"black region"; it fails at 4 % of the frame or more. If a fight ends (win or wipe) it is restarted on the same boss until the
fight time is reached. A page that stops answering for 15 s (a main-thread loop) fails the check at once. Proven able to fail: before the first fight a pass at the end of the
composer paints the middle of the frame black for one sample (the shape of the earlier fault: a black block in the FINAL image, which
no scene object can make - god rays and fog lift a black mesh to grey), and it must be flagged; the plant is not counted. Saves every flagged frame. One headless Chromium, closed at the end.
"""
import os, sys, io, json, threading, functools, http.server, socketserver, random
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
N = int(sys.argv[1]) if len(sys.argv) > 1 else 8
SECS = float(sys.argv[2]) if len(sys.argv) > 2 else 60
OUT = Path(sys.argv[3]) if len(sys.argv) > 3 else ROOT / "void-titan/polish/out/blackout"
BOSSES = ["champion", "knight", "seraph", "sovereign", "vharaxis", "colossus", "champion", "vharaxis"]
GW, GH, FAIL_FRAC, SKIP_ROWS = 32, 18, .04, 2   # SKIP_ROWS: the bottom 80 px of 720 are the walkway's dark front face, not the arena
START = """async([chs,boss])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([chs[0]],0);
 for(const c of chs.slice(1))m.addHero(A.S,{ch:c,cpu:true});for(const h of A.S.heroes)h.cpu=true;
 await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);if(boss==='colossus')A.S.done=m.BOSSES.filter(b=>!b.mega).map(b=>b.id);
 if(!m.pickBoss(A.S,boss))return 'pick failed';return 'ok'}"""
RETRY = """async(boss)=>{const m=await import('./sim.js');const A=__sbf.app;m.toSelect(A.S);for(const h of A.S.heroes){h.cpu=true}
 if(boss==='colossus')A.S.done=m.BOSSES.filter(b=>!b.mega).map(b=>b.id);else A.S.done=A.S.done.filter(id=>id!==boss);return m.pickBoss(A.S,boss)?'ok':'pick failed'}"""


def black_region(png):
    im = Image.open(io.BytesIO(png)).convert("L")
    w, h = im.size; cw, ch = w // GW, h // GH
    px = im.load(); black = set()
    for gy in range(GH - SKIP_ROWS):   # the walkway's front face fills the bottom rows with near-black in every fight (seen: knight, seraph)
        for gx in range(GW):
            n = dark = 0
            for y in range(gy * ch, (gy + 1) * ch, 2):
                for x in range(gx * cw, (gx + 1) * cw, 2):
                    n += 1; dark += px[x, y] <= 3
            if dark >= .97 * n: black.add((gx, gy))
    best, seen = [], set()
    for c in black:
        if c in seen: continue
        comp, st = [], [c]; seen.add(c)
        while st:
            a = st.pop(); comp.append(a)
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                b = (a[0] + d[0], a[1] + d[1])
                if b in black and b not in seen: seen.add(b); st.append(b)
        if len(comp) > len(best): best = comp
    frac = len(best) / (GW * GH)
    box = [min(c[0] for c in best) * cw, min(c[1] for c in best) * ch, (max(c[0] for c in best) + 1) * cw, (max(c[1] for c in best) + 1) * ch] if best else None
    return frac, box


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    rng = random.Random(20261210)
    errors, report, flagged, samples, worst = [], [], 0, 0, 0.0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 720})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:200]))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}));"
                               "localStorage.setItem('sbf-intro-seen','champion,knight,seraph,sovereign,vharaxis,colossus')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbfGore&&window.__sbfFx&&window.__sbfFx.doc", timeout=60000)
            nheroes = pg.evaluate("__sbf.ROSTER.length")
            for i in range(N):
                boss = BOSSES[i % len(BOSSES)]
                chs = rng.sample([c for c in range(nheroes) if not pg.evaluate(f"!!__sbf.ROSTER[{c}].lock")], rng.choice([3, 4, 5]))
                if i:
                    pg.evaluate("()=>{__sbf.app.S.phase='select'}"); pg.wait_for_timeout(300)
                r = pg.evaluate(START, [chs, boss])
                if r != "ok": print("FAILED", boss, r); sys.exit(2)
                names = pg.evaluate("()=>__sbf.app.S.heroes.map(h=>h.name)")
                if i == 0:   # the plant: a black plane filling the middle of the view must be flagged
                    pg.wait_for_timeout(4000)
                    pg.evaluate("""async()=>{const V=__sbf.view.showcase,{ShaderPass}=await import('three/addons/postprocessing/ShaderPass.js');
                      const p=new ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
                       fragmentShader:'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);if(vUv.x>.3&&vUv.x<.7&&vUv.y>.3&&vUv.y<.7)c=vec4(0.,0.,0.,1.);gl_FragColor=c;}'});
                      window.__plant=p;V.composer.addPass(p)}""")
                    pg.wait_for_timeout(300); fr, box = black_region(pg.screenshot())
                    pg.evaluate("()=>{__sbf.view.showcase.composer.removePass(window.__plant)}")
                    print(f"plant: black region {fr:.3f} {box} -> {'flagged' if fr >= FAIL_FRAC else 'NOT FLAGGED'}", flush=True)
                    if fr < FAIL_FRAC: print("FAIL: the check cannot see a planted black plane"); sys.exit(1)
                    pg.wait_for_timeout(500)
                t, restarts, fight_flags = 0.0, 0, 0
                while t < SECS:
                    pg.wait_for_timeout(2000); t += 2
                    try:   # a frozen page (a main-thread loop) would otherwise hang this check forever: it is a failure of its own
                        pg.wait_for_function("()=>true", timeout=15000)
                    except Exception:
                        print(f"  FROZE: the page stopped answering at {t:.0f}s of fight {i} ({boss}, {names})", flush=True)
                        (OUT / "report.json").write_text(json.dumps({"froze": {"fight": i, "boss": boss, "heroes": names, "t": t}, "fights": report}, indent=1)); os._exit(1)
                    ph = pg.evaluate("__sbf.app.S.phase")
                    if ph != "play":
                        restarts += 1; r = pg.evaluate(RETRY, boss)
                        if r != "ok": print("FAILED retry", boss, r); sys.exit(2)
                        continue
                    png = pg.screenshot(); fr, box = black_region(png); samples += 1; worst = max(worst, fr)
                    if fr >= FAIL_FRAC:
                        flagged += 1; fight_flags += 1
                        f = OUT / f"black_{i}_{boss}_{t:.0f}s.png"; f.write_bytes(png)
                        st = pg.evaluate("()=>({chunks:__sbfGore.debug.chunks.length,stats:__sbfGore.debug.stats,live:__sbfFx.live,heroes:__sbf.app.S.heroes.map(h=>[h.name,h.hp|0,h.down])})")
                        print(f"  BLACK {fr:.3f} box {box} at {t:.0f}s -> {f}  {json.dumps(st)[:300]}", flush=True)
                gs = pg.evaluate("__sbfGore.debug.stats")
                report.append({"fight": i, "boss": boss, "heroes": names, "seconds": t, "restarts": restarts, "flagged": fight_flags, "gore": gs})
                print(f"fight {i} {boss} {names}: {t:.0f}s, restarts {restarts}, black samples {fight_flags}, gore {json.dumps(gs)[:160]}", flush=True)
                if i == 0: pg.screenshot(path=str(OUT / f"sample_{boss}.png"))
        finally:
            br.close(); srv.shutdown()
    (OUT / "report.json").write_text(json.dumps({"fights": report, "samples": samples, "flagged": flagged, "worstFraction": worst}, indent=1))
    if errors: print("PAGE ERRORS:", errors[:5])
    print(f"RESULT {'FAIL' if flagged or errors else 'PASS'}: {N} fights, {samples} samples, {flagged} with a black region >= {FAIL_FRAC:.0%} (largest seen {worst:.3f})")
    sys.exit(1 if flagged or errors else 0)


if __name__ == "__main__":
    main()
