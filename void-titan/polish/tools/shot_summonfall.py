"""rj-ragdoll-summons strips: a turret, a treant and three clones at the end of their time, with and without the fall.

    py void-titan/polish/tools/shot_summonfall.py <out_dir>

One strip per view (1280x640 PC, 800x400 touch) and per state (before = the fall switched off, after = as shipped); a row per summon,
frames at 0.15, 0.45, 0.9 and 1.6 s after its time ran out. One headless browser at a time, a local server only.
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from shot_ragdoll import serve, START

VIEWS = {"pc": dict(viewport={"width": 1280, "height": 640}), "touch": dict(viewport={"width": 800, "height": 400}, has_touch=True, is_mobile=True)}
ROWS = {"turret": [2.2], "treant": [2.6], "clone": [-1.6, 1.2, 3.6]}
AT = [150, 450, 900, 1600]
QUIET = """()=>{const S=__sbf.app.S,h=S.heroes[0];Object.assign(S.boss,{state:'idle',st:0,next:999,supT:999});h.inv=999;h.x=-5;h.y=0;h.vx=0;S.mobs.length=0}"""
PUT = """([k,xs])=>{const S=__sbf.app.S,h=S.heroes[0];S.sums.length=0;for(const x of xs)S.sums.push({k,x,face:1,t:99,dur:99,owner:h.id,cd:999})}"""
END = """()=>{for(const s of __sbf.app.S.sums)s.t=.03}"""


def main(out):
    from PIL import Image, ImageDraw
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/"
    bad = 0
    with sync_playwright() as p:
        for view, opt in VIEWS.items():
            for state in ["before", "after"]:
                br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
                errors = []
                try:
                    pg = br.new_context(**opt).new_page()
                    pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                    r = pg.evaluate(START, "champion")
                    if r != "ok": raise RuntimeError(r)
                    pg.wait_for_timeout(2500)
                    if state == "before": pg.evaluate("()=>{__sbfFalls.frame=()=>{}}")
                    cw, ch = 300, 190
                    sheet = Image.new("RGB", (cw * 5, ch * 3), "white")
                    for row, (k, xs) in enumerate(ROWS.items()):
                        pg.evaluate(QUIET); pg.evaluate(PUT, [k, xs]); pg.wait_for_timeout(2500)
                        mid = sum(xs) / len(xs)
                        span = 4.6 if k == "clone" else 3.0
                        a = pg.evaluate("([x,y])=>__sbf.view.mobScreen(x,y)", [mid - span, 3.2]); b = pg.evaluate("([x,y])=>__sbf.view.mobScreen(x,y)", [mid + span, -.5])
                        clip = {"x": max(0, a[0]), "y": max(0, a[1]), "width": b[0] - a[0], "height": b[1] - a[1]}
                        def grab(col, label):
                            f = out / "_f.png"; pg.screenshot(path=str(f), clip=clip)
                            im = Image.open(f).convert("RGB"); im.thumbnail((cw, ch)); sheet.paste(im, (col * cw, row * ch))
                            ImageDraw.Draw(sheet).text((col * cw + 4, row * ch + 3), f"{k} {label}", fill="yellow")
                        grab(0, f"{state} up")
                        pg.evaluate(END); t0 = pg.evaluate("performance.now()")
                        counts = []
                        for i, ms in enumerate(AT):
                            now = pg.evaluate("performance.now()") - t0
                            if ms > now: pg.wait_for_timeout(ms - now)
                            counts.append(pg.evaluate("__sbfFalls.falls.length"))
                            grab(i + 1, f"+{ms}ms")
                        pg.wait_for_timeout(2600)
                        left = pg.evaluate("__sbfFalls.falls.length")
                        print(view, state, k, "bodies", counts, "left", left)
                        if state == "after" and (max(counts) != len(xs) or left): bad += 1; print("  FAIL expected", len(xs), "bodies, then none")
                    sheet.save(out / f"{view}-{state}.png")
                    if errors: bad += 1; print("  FAIL page errors", errors[:4])
                finally:
                    br.close()
    srv.shutdown(); (out / "_f.png").unlink(missing_ok=True)
    print("FAILED" if bad else "ALL PASS"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main(sys.argv[1])