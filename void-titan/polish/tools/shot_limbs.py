"""UC-SBF25 evidence: a hero falls apart as their health drops, and a cut costs no hitch. One headless Chromium, closed at the end.

    py void-titan/polish/tools/shot_limbs.py [--out DIR] [--root REPO] [--trigger hp|debug] [--only desk|phone] [--no-shots]

  --root     the repo to serve (default: this tool's own tree). Point it at a checkout of the code BEFORE a change to measure it the same way.
  --trigger  hp    (default) the real path: set the hero's HP across 50 % / 25 % and let gore decide from the hp (UC-SBF25 1, 2)
             debug cut through __sbfGore.debug.sever inside a frame (the only way to cut on the old code, where a threshold cuts nothing)

Viewports: desktop 1280x640, a phone-sized touch viewport 390x844 (is_mobile + has_touch, so the game runs its coarse path; the game
dims a portrait fight behind its TURN SIDEWAYS card) and the same phone held sideways, 844x390, where the limbs can be seen.
Two heroes in each: a model hero (Blade) and a stick hero (Sketch). Each hero goes 60 % -> 40 % -> 20 % -> down; a frame and a crop
around the hero are saved at each step, with the parts lost so far.

Frame time: every requestAnimationFrame callback is timed in the page and summed per frame (the CPU work of a frame: sim, gore, the
draw calls). The sever frame is the first frame after which gore reports a new lost part. Reported per cut: the sever frame and the two
after it (the new mesh's first draw) against the median of the 30 frames before, and the worst frame in the 6 s after the hero appears
(the idle-frame prebuild must not hitch either). Exit 2 when a scene cannot be set up, 1 on any page error or a step that lost the wrong
number of parts (hp trigger only).
"""
import sys, json, argparse, statistics, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import io

HERE = Path(__file__).resolve()
ap = argparse.ArgumentParser()
ap.add_argument("--out", default=str(HERE.parents[1] / "out/limbs"))
ap.add_argument("--root", default=str(HERE.parents[3]))
ap.add_argument("--trigger", choices=["hp", "debug"], default="hp")
ap.add_argument("--only", choices=["desk", "phone", "phonel"], default=None)
ap.add_argument("--no-shots", action="store_true")
ap.add_argument("--repeat", type=int, default=1, help="run each hero this many times (a fresh page each); the summary takes the median")
ap.add_argument("--gore", type=float, default=None, help="set the gore level (default: the game's default). Under the default the cut skips the screen blood")
A = ap.parse_args()
ROOT, OUT = Path(A.root), Path(A.out)

# every rAF callback timed; callbacks of one frame share its timestamp. lost = parts lost after the frame (read through the gore debug).
TIMER = """(()=>{const raf=window.requestAnimationFrame.bind(window),F=window.__frames=[];let cur=null;
 window.__lostN=()=>{const G=window.__sbfGore,S=window.__sbf&&window.__sbf.app&&window.__sbf.app.S;if(!G||!S||!S.heroes||!S.heroes[0])return 0;const l=G.debug.lost(S.heroes[0].id);return l?l.length:0};
 window.requestAnimationFrame=cb=>raf(t=>{const a=performance.now();try{cb(t)}finally{const d=performance.now()-a;if(!cur||cur.t!==t){cur={t,ms:0,lost:0};F.push(cur);if(F.length>6000)F.splice(0,3000)}cur.ms+=d;cur.lost=window.__lostN();cur.gore=window.__goreMs||0;window.__goreMs=0}});})()"""
# gore's own share of a frame: view.js calls gore.frame through the object, so it can be timed from outside
GORE_T = "()=>{const G=window.__sbfGore;if(G.__timed)return;const f=G.frame;G.frame=(S,dt)=>{const a=performance.now();f(S,dt);window.__goreMs=(window.__goreMs||0)+performance.now()-a};G.__timed=1}"
START = """async([name])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
 const ch=__sbf.ROSTER.findIndex(r=>r.n===name);if(ch<0)return 'no hero '+name;__sbf.startLocal([ch],0);
 await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';return 'ok'}"""
BLOOD = "()=>{__sbf.view.play(['tx','80',1.5,13,-.5,'#ffe066',24]);__sbf.view.play(['tx','60',-2,9,-.5,'#ffe066',24])}"
HOLD = "()=>{for(const h of __sbf.app.S.heroes){h.inv=1e9}}"   # the boss cannot change the HP between our steps
SETHP = "f=>new Promise(r=>requestAnimationFrame(()=>{const h=__sbf.app.S.heroes[0];h.inv=1e9;h.hp=Math.max(1,Math.round(h.maxHp*f));r()}))"
DOWN = "()=>new Promise(r=>requestAnimationFrame(()=>{const h=__sbf.app.S.heroes[0];h.hp=0;h.down=true;h.downT=0;r()}))"
CUT = "part=>new Promise(r=>requestAnimationFrame(()=>{const h=__sbf.app.S.heroes[0];const ok=__sbfGore.debug.sever(h.id,part);r(ok)}))"
PROGS = "()=>__sbf.view.showcase.composer.renderer.info.programs.map(p=>(p.type||p.name)+' #'+p.id+' '+p.cacheKey.slice(0,40))"   # the linked shader programs: a cut must not need a new one
CROP = """()=>{const h=__sbf.app.S.heroes[0],V=__sbf.view.showcase,v=new V.THREE.Vector3(h.x,(h.y||0)+1.3,0).project(V.camera);
 return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}"""


def frames_since(pg, i0):
    return pg.evaluate("i=>window.__frames.slice(i)", i0)


def cut_cost(fr, before_lost):
    """the frame where a new part was lost, against the 30 frames before it"""
    k = next((i for i, f in enumerate(fr) if f["lost"] > before_lost), None)
    if k is None: return None
    base = [f["ms"] for f in fr[max(0, k - 30):k]] or [0]
    med = statistics.median(base)
    after = [round(f["ms"], 2) for f in fr[k:k + 3]]
    gmed = statistics.median([f.get("gore", 0) for f in fr[max(0, k - 30):k]] or [0])
    return {"median_before_ms": round(med, 2), "sever_frame_ms": after[0], "next_two_ms": after[1:], "worst_minus_median_ms": round(max(after) - med, 2),
            "frame_interval_ms": round(fr[k]["t"] - fr[k - 1]["t"], 1) if k else None,
            "gore_frame_ms": round(fr[k].get("gore", 0), 2), "gore_median_ms": round(gmed, 2)}


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, report, bad = [], {"root": str(ROOT), "trigger": A.trigger, "runs": []}, []
    views = [("desk", dict(viewport={"width": 1280, "height": 640}, device_scale_factor=1)),
             ("phone", dict(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True)),
             # the game asks a phone to turn sideways (portrait dims the fight behind an overlay), so the limbs are looked at here too
             ("phonel", dict(viewport={"width": 844, "height": 390}, device_scale_factor=3, is_mobile=True, has_touch=True))]
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for vname, vopt in views:
                if A.only and A.only != vname: continue
                ctx = br.new_context(**vopt)
                ctx.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({sound:false}));"
                                    "localStorage.setItem('sbf-intro-seen','champion,knight,seraph,sovereign,vharaxis,colossus');" + TIMER)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:200]))
                for hero in [h for h in ("Blade", "Sketch") for _ in range(A.repeat)]:
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfGore", timeout=60000)
                    pg.wait_for_timeout(1500)   # a player sits on the title a moment before a fight (the screen blood links its shaders there)
                    if A.gore is not None: pg.evaluate("async L=>{(await import('./goremeter.js')).setGore(L)}", A.gore)
                    lens_warm = pg.evaluate("!!(window.__sbfGate&&window.__sbfGate.lensWarm)")
                    r = pg.evaluate(START, [hero])
                    if r != "ok": print("FAILED:", r); sys.exit(2)
                    pg.evaluate(HOLD); pg.evaluate(GORE_T)
                    # a fight sprays blood long before a hero is at half health: hits on the boss make the drop and splat shaders first, as in play
                    pg.wait_for_timeout(1500); pg.evaluate(BLOOD); pg.wait_for_timeout(2500)
                    i_app = pg.evaluate("window.__frames.length")
                    pg.wait_for_timeout(6000); pg.evaluate(HOLD)
                    warm = frames_since(pg, i_app)
                    run = {"view": vname, "hero": hero, "gore": pg.evaluate("__sbfGore.mode"), "parts": pg.evaluate("__sbfGore.debug.parts(__sbf.app.S.heroes[0].id)"),
                           "first_6s_worst_frame_ms": round(max(f["ms"] for f in warm[30:]), 2) if len(warm) > 30 else None,
                           "first_6s_median_ms": round(statistics.median(f["ms"] for f in warm), 2) if warm else None, "lens_warmed_at_title": lens_warm,
                           "first_6s_worst_interval_ms": round(max(b["t"] - a["t"] for a, b in zip(warm[30:], warm[31:])), 1) if len(warm) > 31 else None,
                           "kit": pg.evaluate("__sbfGore.debug.stats"), "steps": []}
                    plan = run["parts"][:2] if A.trigger == "debug" else None
                    for step, frac, want in (("60", .6, 0), ("40", .4, 1), ("20", .2, 2), ("down", None, None)):
                        i0 = pg.evaluate("window.__frames.length"); lost0 = pg.evaluate("window.__lostN()"); progs0 = set(pg.evaluate(PROGS))
                        if frac is None: pg.evaluate(DOWN)
                        elif A.trigger == "hp": pg.evaluate(SETHP, frac)
                        else:
                            pg.evaluate(SETHP, frac)
                            if want and plan and len(plan) >= want: pg.evaluate(CUT, plan[want - 1])
                        pg.wait_for_timeout(1400)
                        fr = frames_since(pg, max(0, i0 - 40))
                        lost = pg.evaluate("__sbfGore.debug.lost(__sbf.app.S.heroes[0].id)") or []
                        cost = cut_cost(fr, lost0) if (lost and len(lost) > lost0) else None
                        s = {"step": step, "lost": lost, "cut": cost, "new_programs": sorted(set(pg.evaluate(PROGS)) - progs0), "gore": pg.evaluate("__sbfGore.debug.stats")}
                        if A.trigger == "hp" and want is not None and len(lost) != want:
                            bad.append(f"{vname} {hero} at {step} %: lost {lost}, wanted {want} part(s)")
                        if not A.no_shots:
                            # invulnerable heroes blink (half the frames see-through): drop it for the frame, then hold again
                            pg.evaluate("()=>{const h=__sbf.app.S.heroes[0];h.inv=0}"); pg.wait_for_timeout(50)
                            f = OUT / f"{vname}_{hero}_{step}.png"; png = pg.screenshot(path=str(f)); s["png"] = str(f)
                            cx, cy = pg.evaluate(CROP); vw, vh = vopt["viewport"]["width"], vopt["viewport"]["height"]
                            pg.evaluate(HOLD)
                            im = Image.open(io.BytesIO(png)); sc = im.size[0] / vw; w, h = (220, 200) if vname == "desk" else (160, 170) if vname == "phone" else (170, 150)
                            x0, y0 = max(0, min(vw - w, cx - w / 2)), max(0, min(vh - h, cy - h * .55))
                            crop = im.crop((int(x0 * sc), int(y0 * sc), int((x0 + w) * sc), int((y0 + h) * sc)))
                            crop = crop.resize((crop.size[0] * 3 // max(1, round(sc)), crop.size[1] * 3 // max(1, round(sc))), Image.LANCZOS)
                            c = OUT / f"{vname}_{hero}_{step}_crop.png"; crop.save(c); s["crop"] = str(c)
                        print(vname, hero, step, json.dumps(s), flush=True)
                        run["steps"].append(s)
                    report["runs"].append(run)
                    print(vname, hero, "warm-up worst frame", run["first_6s_worst_frame_ms"], "median", run["first_6s_median_ms"], "worst interval", run["first_6s_worst_interval_ms"],
                          "gore", run["gore"], "build max/sum ms", run["kit"].get("buildMax"), run["kit"].get("buildSum"), "idle slice max ms", run["kit"].get("sliceMax"), flush=True)
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    report["errors"], report["bad"] = errors, bad
    (OUT / f"report_{A.trigger}.json").write_text(json.dumps(report, indent=1))
    summ = {}
    for run in report["runs"]:
        for s in run["steps"]:
            if s["cut"]: summ.setdefault((run["view"], run["hero"], s["step"]), []).append(s["cut"]["worst_minus_median_ms"])
    report["summary_worst_minus_median_ms"] = {" ".join(k): {"median": statistics.median(v), "all": v} for k, v in summ.items()}
    (OUT / f"report_{A.trigger}.json").write_text(json.dumps(report, indent=1))
    print("SUMMARY worst frame of the cut minus the median before (ms), median over runs:")
    for k, v in summ.items(): print(f"  {' '.join(k):22} median {statistics.median(v):6.2f}   runs {v}")
    print("CUTS (sever frame vs median of the 30 before):")
    for run in report["runs"]:
        for s in run["steps"]:
            if s["cut"]: print(f"  {run['view']:5} {run['hero']:6} {s['step']:4} {s['cut']}")
    if errors: print("PAGE ERRORS:", errors[:6])
    for b in bad: print("WRONG:", b)
    print("RESULT", "FAIL" if errors or bad else "PASS", "->", OUT / f"report_{A.trigger}.json")
    sys.exit(1 if errors or bad else 0)


if __name__ == "__main__":
    main()
