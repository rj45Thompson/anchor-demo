"""What shape does one heavy hit on the boss stamp? (backlog blood-rosette)

    py void-titan/polish/tools/rosette_probe.py OUT [left top right bottom]

A Vharaxis fight with no allies: one heavy crit on the boss, then the page is held 1, 3 and 7 frames after it, so before and after
frames show the burst at the same age. Saves the first full frame and one crop per hold, side by side, as OUT/rosette.png.
One headless browser, closed at the end.
"""
import io, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from numbers_probe import serve, START

HIT = """async k=>{const raf=window.requestAnimationFrame.bind(window);for(let i=0;i<2;i++)await new Promise(r=>raf(r));
 __sbfGore.debug.hitBoss(2.2,3.6,120,true);for(let i=0;i<k;i++)await new Promise(r=>raf(r));
 window.__held=[];window.__raf=window.requestAnimationFrame;window.requestAnimationFrame=cb=>{__held.push(cb);return 0};
 await new Promise(r=>raf(r));return __sbfGore.debug.stats.bossBlood.drops}"""
GO = """()=>{window.requestAnimationFrame=__raf;for(const cb of __held.splice(0))requestAnimationFrame(cb)}"""


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = serve(); errors = []; shots = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_context(viewport={"width": 1280, "height": 640}).new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
            res = pg.evaluate(START, ["Storm", "vharaxis", 0])
            if res != "ok": print("FAILED", res); sys.exit(2)
            pg.wait_for_function("__sbf.app.S.boss.state!=='intro'&&!document.getElementById('cinema').classList.contains('showName')", timeout=30000)
            pg.wait_for_timeout(1500)
            for k in (1, 3, 7):
                n = pg.evaluate(HIT, k)
                shots.append(Image.open(io.BytesIO(pg.screenshot())).convert("RGB"))
                print(f"held {k} frames after the hit: {n} boss drops alive")
                pg.evaluate(GO); pg.wait_for_timeout(4000)
        finally:
            br.close(); srv.shutdown()
    shots[0].save(out / "rosette_full.png")
    box = tuple(int(a) for a in sys.argv[2:6]) if len(sys.argv) > 5 else (560, 80, 1000, 440)
    w, h = box[2] - box[0], box[3] - box[1]
    sheet = Image.new("RGB", (w * len(shots), h))
    for i, im in enumerate(shots):
        sheet.paste(im.crop(box), (w * i, 0))
    sheet.save(out / "rosette.png")
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)


if __name__ == "__main__":
    main()
