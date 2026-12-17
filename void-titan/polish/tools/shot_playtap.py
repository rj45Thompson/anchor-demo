"""pt-play-tap: one tap on the title opens the main menu and nothing else.

    py void-titan/polish/tools/shot_playtap.py <out_dir>

At 915x412 and 390x844 touch, a tap is made at PLAY and at a grid of points over the title card (LOW / HIGH and links left out), each
on a fresh load. PASS: after every tap the only open screen is #gamemenu. A mouse click on PLAY at 1280x640 must still open it.
One headless browser, a local server only.
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).resolve().parent)))
from shot_ragdoll import serve

OPEN = """()=>[...document.querySelectorAll('.card')].filter(e=>!e.hidden&&!e.classList.contains('ghost')&&e.id!='rot'&&getComputedStyle(e).display!='none').map(e=>'#'+e.id).join(',')+(document.querySelector('#hud')?.hidden===false?',#hud':'')+(document.querySelector('#title')?'':'LEFT '+location.href)"""
FREE = """([x,y])=>{const e=document.elementFromPoint(x,y);return !!e&&!!e.closest('#title')&&!e.closest('#gfx,a,input')}"""
VIEWS = [("phone", (915, 412), True), ("tall", (390, 844), True), ("pc", (1280, 640), False)]


def main(out):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/"
    bad = 0; n = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for name, (w, h), touch in VIEWS:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
                ctx.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg = ctx.new_page()

                def load():
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(700)
                    if pg.evaluate("document.querySelector('#title').hidden"):
                        raise RuntimeError(f"{name}: the title is not up: " + pg.evaluate(OPEN))
                load()
                b = pg.locator("#title button:visible").filter(has_text="PLAY").first.bounding_box()
                pts = [(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, "PLAY")]
                if touch:
                    for fy in (.3, .52, .66, .78):
                        for fx in (.22, .4, .6, .78):
                            if pg.evaluate(FREE, [w * fx, h * fy]): pts.append((w * fx, h * fy, f"{fx},{fy}"))
                first = True
                for x, y, label in pts:
                    if not first: load()
                    if touch: pg.touchscreen.tap(x, y)
                    else: pg.mouse.click(x, y)
                    pg.wait_for_timeout(700)
                    got = pg.evaluate(OPEN); n += 1
                    ok = got == "#gamemenu"
                    bad += not ok
                    print(name, label, "PASS" if ok else "FAIL", got)
                    if first:
                        f = out / f"{name}.png"; pg.screenshot(path=str(f), scale="css")
                    first = False
                ctx.close()
        finally:
            br.close()
    srv.shutdown()
    print(f"{n - bad}/{n}", "FAILED" if bad else "ALL PASS"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main(sys.argv[1])
