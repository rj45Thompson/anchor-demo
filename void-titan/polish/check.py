"""Demo rubric for Stickman Boss Fight: one measured scorecard per loop tick (UC-SBF9 step 3).

Plain Python plus ONE headless Chromium. It costs no tokens. Every check has a planted fault in
`selftest`, and the selftest must refuse every plant, so a check that has only ever passed can't be
trusted until it has been seen to fail (UC-SBF9 alternate 3a).

    py void-titan/polish/check.py run       [--root D:/code/anchor-demo-polish]   -> polish/out/<stamp>/
    py void-titan/polish/check.py selftest
    py void-titan/polish/check.py baseline  # store this run's frame times as the reference

Checks (id: what, and how it fails):
  tests     node sim.test.mjs exits 0 and prints ALL PASS
  scene     every shot is a live fight with the right boss and heroes (else the other checks mean nothing)
  console   no page error and no console.error while the game loads, picks heroes, and fights every boss
  heroes    every hero's portrait renders (its model loads and draws)
  frames    median frame time per boss within 1.35x of the stored baseline (or <= 20 ms if none)
  image     each boss's fight screenshot is neither near-black, blown out nor flat
  payload   what a phone downloads (the Low set: low/ in place of the full models, no hd/) stays under 45 MB, no model of either set over
            3 MB; the PC (High) set is reported beside it
  align     tools/align_sweep.py finds no offscreen, overlapping, clipped, off-centre or covered element on 9 screens at 5 aspects (align-gate)
  shopfit   tools/shop_fit_probe.py: the leave button of both shops covers no card at 5 screen shapes (shop-back-covers-items)
Exit 0 only when every check passes.
"""
import json, os, statistics, subprocess, sys, threading, time, http.server, socketserver, functools
from pathlib import Path

HERE = Path(__file__).resolve().parent
GAME = HERE.parent
OUT = HERE / "out"
BASE = HERE / "baseline.json"
BOSSES = ["champion", "knight", "seraph", "sovereign", "vharaxis", "colossus"]


class Result:
    def __init__(self, id, ok, summary, detail=None):
        self.id, self.ok, self.summary, self.detail = id, ok, summary, detail or {}

    def row(self):
        return {"id": self.id, "ok": self.ok, "summary": self.summary, "detail": self.detail}


# ---- pure judgements (the selftest plants faults into these) ----
def judge_tests(code, text):
    ok = code == 0 and "ALL PASS" in text
    tail = [l for l in text.splitlines() if "FAIL" in l][:8]
    return Result("tests", ok, "ALL PASS" if ok else f"exit {code}, {len(tail)} FAIL lines", {"fails": tail})


def judge_scene(scene):
    # the shots and frame times mean something only if each one is a live fight with that boss and heroes on the walkway
    bad = {b: s for b, s in scene.items() if s.get("phase") not in ("play", "end") or s.get("boss") != b or s.get("heroes", 0) < 1 or s.get("title") or s.get("select") or s.get("intro") or s.get("disc")}
    return Result("scene", not bad and len(scene) == len(BOSSES), f"{len(scene) - len(bad)}/{len(BOSSES)} live fights captured", {"bad": bad})


def judge_console(errors):
    return Result("console", not errors, f"{len(errors)} errors", {"errors": errors[:12]})


def judge_heroes(n_ok, n_all, bad):
    return Result("heroes", n_ok == n_all and n_all > 0, f"{n_ok}/{n_all} portraits", {"failed": bad})


def judge_frames(per_boss, base):
    worse = {}
    for b, ms in per_boss.items():
        ref = (base or {}).get(b)
        limit = ref * 1.35 if ref else 20.0
        if ms is None or ms > limit:
            worse[b] = {"ms": ms, "limit": round(limit, 2)}
    return Result("frames", not worse and bool(per_boss), "median ms " + ", ".join(f"{b} {v}" for b, v in per_boss.items()), {"over": worse})


def image_stats(path):
    from PIL import Image, ImageStat
    im = Image.open(path).convert("L").resize((320, 180))
    px = list(im.get_flattened_data()) if hasattr(im, 'get_flattened_data') else list(im.getdata())
    n = len(px)
    return {"mean": sum(px) / n / 255, "black": sum(p < 12 for p in px) / n, "white": sum(p > 245 for p in px) / n,
            "std": ImageStat.Stat(im).stddev[0] / 255}


def judge_images(stats):
    bad = {}
    for b, s in stats.items():
        why = []
        if s["mean"] < .07: why.append("near-black")
        if s["black"] > .6: why.append("mostly black")
        if s["white"] > .18: why.append("blown out")
        if s["std"] < .05: why.append("flat")
        if why: bad[b] = why
    return Result("image", not bad and bool(stats), f"{len(stats) - len(bad)}/{len(stats)} stages look sane", {"bad": bad, "stats": stats})


def judge_payload(total, biggest, pc=None):
    ok = total < 45e6 and biggest[1] < 3e6
    return Result("payload", ok, f"phone {total / 1e6:.1f} MB" + (f", PC {pc / 1e6:.1f} MB" if pc else "") + f", biggest {biggest[0]} {biggest[1] / 1e6:.2f} MB")


# ---- measurement ----
def judge_align(code, text):
    # align-gate: align_sweep --json prints one JSON finding per line, then PASS or FAIL; any finding, error or a missing verdict is red
    finds = [json.loads(l) for l in text.splitlines() if l.startswith("{")]
    errs = [l.strip() for l in text.splitlines() if l.strip().startswith("ERROR")]
    ok = code == 0 and not finds and not errs and text.rstrip().endswith("PASS")
    rows = [f"{f['screen']} {f['aspect']} {f['kind']} {f.get('el', '')[:60]}" for f in finds]
    return Result("align", ok, "0 findings at 5 aspects" if ok else f"exit {code}, {len(finds)} findings, {len(errs)} errors", {"findings": rows[:12], "errors": errs[:6]})


def judge_shopfit(code, text):
    # shop-back-covers-items: exit 0 and a PASS line for both shops at all 5 shapes; a crash, a FAIL or a short run is red
    n = text.count(": PASS")
    return Result("shopfit", code == 0 and n == 10 and ": FAIL" not in text, f"{n}/10 shop screens pass", {"fails": [l for l in text.splitlines() if ": FAIL" in l][:10]})


def serve(root):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quiet, directory=str(root))
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def measure_browser(root, outdir):
    from playwright.sync_api import sync_playwright
    srv = serve(root)
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?shadercheck=1"
    errors, frames, stats, portraits, scene = [], {}, {}, {}, {}
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300]))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            portraits = pg.evaluate("""async()=>{const R=__sbf.ROSTER,out={};await Promise.all(R.map((r,i)=>__sbf.view.heroPortrait(i)
                .then(u=>{out[r.n]=typeof u==='string'&&u.length>2000}).catch(e=>{out[r.n]=false})));return out}""")
            for b in BOSSES:
                pg.goto(url + "&b=" + b); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],2);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(id==='colossus')A.S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);m.pickBoss(A.S,id)}""", b)
                # check-frames-mid-intro: shoot the fight, not its opening - wait for the boss intro to end and the projector disc to leave,
                # then let the intro's name card and lines fade
                pg.wait_for_function("""()=>{const S=__sbf.app.S;return !!(S&&S.boss&&S.bossId&&S.boss.state!=='intro'&&__sbfProjector.t>0&&!__sbfProjector.running)}""", timeout=30000)
                pg.wait_for_timeout(1500)
                scene[b] = pg.evaluate("""()=>{const S=__sbf.app.S;return {phase:S&&S.phase,boss:S&&S.bossId,heroes:S?S.heroes.length:0,
                    intro:!S||!S.boss||S.boss.state==='intro',disc:__sbfProjector.running,
                    title:!document.querySelector('#title').hidden,select:!document.querySelector('#bosssel').hidden}}""")
                ms = pg.evaluate("""()=>new Promise(res=>{const t=[];let last=performance.now();function f(now){t.push(now-last);last=now;if(t.length<150)requestAnimationFrame(f);else{t.sort((a,b)=>a-b);res(t[t.length>>1])}}requestAnimationFrame(f)})""")
                frames[b] = round(ms, 2)
                shot = outdir / f"{b}.png"
                pg.screenshot(path=str(shot))
                stats[b] = image_stats(shot)
        finally:
            br.close(); srv.shutdown()
    return errors, frames, stats, portraits, scene


def payload(root):
    # -> (phone bytes, (biggest model, its size), PC bytes). One player downloads one set: a phone takes low/<file> where it exists and never
    # an hd/ file (townmodels.js); a PC on High takes the full files and hd/ (detail.js, detail.test.mjs)
    game, phone, pc, big = root / "void-titan", 0, 0, ("", 0)
    for f in game.rglob("*"):
        if not f.is_file() or {"polish", ".wrangler", "low"} & set(f.relative_to(game).parts):
            continue
        rel, s = f.relative_to(game), f.stat().st_size
        pc += s
        if "hd" not in rel.parts:
            light = game / "low" / rel
            phone += light.stat().st_size if light.is_file() else s
        if f.suffix == ".glb" and s > big[1]: big = (f.name, s)
    return phone, big, pc


def run(root, write_baseline=False):
    stamp = time.strftime("%Y%m%d-%H%M%S")
    outdir = OUT / stamp; outdir.mkdir(parents=True, exist_ok=True)
    t = subprocess.run(["node", "sim.test.mjs"], cwd=root / "void-titan", capture_output=True, text=True, timeout=600)
    res = [judge_tests(t.returncode, t.stdout + t.stderr)]
    errors, frames, stats, portraits, scene = measure_browser(root, outdir)
    base = json.loads(BASE.read_text()) if BASE.exists() else None
    res += [judge_scene(scene), judge_console(errors), judge_heroes(sum(portraits.values()), len(portraits), [k for k, v in portraits.items() if not v]),
            judge_frames(frames, base), judge_images(stats), judge_payload(*payload(root))]
    a = subprocess.run([sys.executable, str(HERE / "tools" / "align_sweep.py"), "--json"], cwd=root, capture_output=True, text=True, timeout=900)
    res.append(judge_align(a.returncode, a.stdout + a.stderr))
    s = subprocess.run([sys.executable, str(HERE / "tools" / "shop_fit_probe.py"), str(outdir / "shop_fit")], cwd=root, capture_output=True, text=True, timeout=600)
    res.append(judge_shopfit(s.returncode, s.stdout + s.stderr))
    card = {"stamp": stamp, "root": str(root), "ok": all(r.ok for r in res), "checks": [r.row() for r in res], "shots": str(outdir)}
    (outdir / "scorecard.json").write_text(json.dumps(card, indent=1))
    (OUT / "latest.json").write_text(json.dumps(card, indent=1))
    if write_baseline:
        BASE.write_text(json.dumps(frames, indent=1))
    for r in res:
        print(("PASS " if r.ok else "FAIL ") + f"{r.id:8} {r.summary}")
    print("scorecard:", outdir / "scorecard.json")
    return 0 if card["ok"] else 1


def selftest():
    """Every judgement must refuse a planted fault and accept a clean case."""
    import tempfile
    from PIL import Image
    cases = []
    cases.append(("tests refuses a failing exit", not judge_tests(1, "FAIL x\nALL PASS").ok))
    cases.append(("tests refuses a missing ALL PASS", not judge_tests(0, "3 FAILED").ok))
    cases.append(("tests accepts clean", judge_tests(0, "PASS a\nALL PASS").ok))
    cases.append(("scene refuses a title-screen shot", not judge_scene({b: {"phase": "select", "boss": None, "heroes": 0, "title": True} for b in BOSSES}).ok))
    cases.append(("scene refuses a wrong boss", not judge_scene({b: {"phase": "play", "boss": "knight", "heroes": 3} for b in BOSSES}).ok))
    cases.append(("scene refuses a shot taken in the intro", not judge_scene({b: {"phase": "play", "boss": b, "heroes": 3, "intro": True} for b in BOSSES}).ok))
    cases.append(("scene refuses a shot with the intro disc up", not judge_scene({b: {"phase": "play", "boss": b, "heroes": 3, "disc": True} for b in BOSSES}).ok))
    cases.append(("scene accepts live fights", judge_scene({b: {"phase": "play", "boss": b, "heroes": 3} for b in BOSSES}).ok))
    cases.append(("console refuses one error", not judge_console(["pageerror: boom"]).ok))
    cases.append(("heroes refuses a missing portrait", not judge_heroes(21, 22, ["Doodle"]).ok))
    cases.append(("heroes refuses an empty roster", not judge_heroes(0, 0, []).ok))
    cases.append(("frames refuses a regression", not judge_frames({"knight": 30.0}, {"knight": 16.6}).ok))
    cases.append(("frames refuses no data", not judge_frames({}, None).ok))
    cases.append(("frames accepts within budget", judge_frames({"knight": 17.0}, {"knight": 16.6}).ok))
    d = Path(tempfile.mkdtemp())
    for name, col in [("black", 0), ("white", 255), ("flat", 128)]:
        Image.new("RGB", (64, 64), (col, col, col)).save(d / f"{name}.png")
    noisy = Image.effect_noise((64, 64), 60).convert("RGB"); noisy.save(d / "ok.png")
    st = {n: image_stats(d / f"{n}.png") for n in ["black", "white", "flat", "ok"]}
    cases.append(("image refuses black", "black" in judge_images({"black": st["black"]}).detail["bad"]))
    cases.append(("image refuses blown out", "white" in judge_images({"white": st["white"]}).detail["bad"]))
    cases.append(("image refuses flat", "flat" in judge_images({"flat": st["flat"]}).detail["bad"]))
    cases.append(("image accepts a real-looking frame", judge_images({"ok": st["ok"]}).ok))
    cases.append(("payload refuses a 4 MB model", not judge_payload(10e6, ("x.glb", 4e6)).ok))
    cases.append(("payload refuses a 46 MB phone set", not judge_payload(46e6, ("x.glb", 1e6), 40e6).ok))
    g = Path(tempfile.mkdtemp()) / "void-titan"
    for rel, n in [("heroes/a.glb", 900), ("low/heroes/a.glb", 100), ("town/b.glb", 50), ("town/hd/b.glb", 400)]:
        (g / rel).parent.mkdir(parents=True, exist_ok=True); (g / rel).write_bytes(b"x" * n)
    cases.append(("payload counts the phone set and the PC set apart", payload(g.parent)[0] == 150 and payload(g.parent)[2] == 1350))
    fnd = '{"screen": "title", "aspect": "1280x640", "kind": "offcentre", "el": "#tLevel", "by": -143}'
    cases.append(("align refuses a finding", not judge_align(1, fnd + "\nalign_sweep: 1 findings, 0 errors\nFAIL").ok))
    cases.append(("align refuses a setup error", not judge_align(1, "  ERROR 800x400 setup: end card\nFAIL").ok))
    cases.append(("align refuses a crash with no verdict", not judge_align(0, "Traceback ...").ok))
    cases.append(("align accepts clean", judge_align(0, "align_sweep: 0 findings, 0 errors, frames in x\nPASS").ok))
    ten = "1280x640 hub: PASS\n" * 10
    cases.append(("shopfit refuses a covered card", not judge_shopfit(1, ten + "800x400 run: FAIL button covers 1 cards").ok))
    cases.append(("shopfit refuses a short run", not judge_shopfit(0, "1280x640 hub: PASS").ok))
    cases.append(("shopfit accepts clean", judge_shopfit(0, ten).ok))
    bad = [n for n, ok in cases if not ok]
    for n, ok in cases:
        print(("ok   " if ok else "MISS ") + n)
    print("SELFTEST", "PASS" if not bad else f"FAIL ({len(bad)})")
    return 1 if bad else 0


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "run"
    root = Path(sys.argv[sys.argv.index("--root") + 1]) if "--root" in sys.argv else GAME.parent
    if cmd == "selftest": sys.exit(selftest())
    if cmd in ("run", "baseline"): sys.exit(run(root, write_baseline=cmd == "baseline"))
    print(__doc__); sys.exit(2)
