"""Can you see the boss arrive and your own hero through the intro's projector light? (intro-beam-on-hero)

    py void-titan/polish/tools/intro_beam_probe.py OUT [MAXGAIN]     (MAXGAIN = levels the light may add while the boss rises, default 6)

The sim is paused and the intro is posed at fixed times (projector hold, boss rise), so two runs compare. At each time the frame is
taken with the light and again with cone and spot hidden; the gain is the mean brightness the light adds to the middle of the screen
(where the boss rises and the heroes stand). Exit 1 if the gain at 2.8 s is over MAXGAIN, 1 too if at 1.4 s there is no light at all
(the sweep that draws the grid must still show), 3 on a page error. One headless browser.
"""
import sys, io
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import training_probe as T
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageStat

START = """async([boss,hero])=>{const m=await import('./sim.js');const A=__sbf.app;
 const ch=m.ROSTER.findIndex(r=>r.n===hero);await __sbf.view.loadHero(ch);await __sbf.view.loadBoss(boss);
 A.role='local';A.mode='solo';__sbf.startLocal([ch],0,boss);return 'ok'}"""
POSE = """t=>{const A=__sbf.app,b=A.S.boss;A.paused=true;b.state='intro';b.st=t;const u=Math.min(1,t/3.2);b.rise=b.rest-30*Math.pow(1-u,3);
 __sbfProjector.hold(t);return 1}"""
LIGHT = "on=>{const p=__sbfProjector;p.cone.material.visible=on;p.spot.visible=on;return 1}"
TIMES = [1.4, 2.2, 2.8]


def middle(png):
    im = Image.open(io.BytesIO(png)).convert("L"); w, h = im.size
    return ImageStat.Stat(im.crop((int(w * .25), int(h * .25), int(w * .75), int(h * .85)))).mean[0]


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); limit = float(sys.argv[2]) if len(sys.argv) > 2 else 6.0
    srv, url = T.serve(); errors = []; bad = 0; rows = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for boss in ["champion", "vharaxis"]:
                ctx = br.new_context(viewport={"width": 1280, "height": 640}); pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema&&window.__sbfProjector", timeout=30000)
                pg.wait_for_timeout(1500)
                pg.evaluate(START, [boss, "Zen"]); pg.wait_for_timeout(700)
                row = []
                for t in TIMES:
                    pg.evaluate(POSE, t); pg.wait_for_timeout(1200)
                    lit = pg.screenshot(); pg.evaluate(LIGHT, False); pg.wait_for_timeout(300)
                    dark = pg.screenshot(); pg.evaluate(LIGHT, True)
                    gain = middle(lit) - middle(dark)
                    f = out / f"{boss}_{t}.png"; f.write_bytes(lit); row.append((f, t, gain))
                    ok = not (t == 2.8 and gain > limit) and not (t == 1.4 and gain <= 0.2)
                    bad += 0 if ok else 1
                    print(f"{boss} {t}s: light adds {gain:+.1f} levels  {'PASS' if ok else 'FAIL'}")
                rows.append(row); ctx.close()
        finally:
            br.close(); srv.shutdown()
    sheet = Image.new("RGB", (640 * len(TIMES), 320 * len(rows)))
    for j, row in enumerate(rows):
        for i, (f, t, g) in enumerate(row):
            sheet.paste(Image.open(f).convert("RGB").resize((640, 320)), (i * 640, j * 320))
            ImageDraw.Draw(sheet).text((i * 640 + 4, j * 320 + 70), f"{t}s +{g:.1f}", fill=(255, 255, 0))
    sheet.save(out / "sheet.png")
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
