"""Does a burst of boss blood bury the fight? (backlog blood-flood)

    py void-titan/polish/tools/flood_probe.py OUT

For 1280x640 and 800x400 (touch): a Vharaxis fight with three CPU allies, then 2.5 s of heavy crits on the boss with its wounds
leaking. Reports the most boss drops alive at once and the share of the lower 60 % of the screen that is drop-red (mean and worst of
8 frames), and saves the worst frame. One headless browser, closed at the end.
"""
import io, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from numbers_probe import serve, START

SIZES = [(1280, 640, False), (800, 400, True)]
BURST = """()=>{const S=__sbf.app.S;for(const h of S.heroes){h.hp=h.maxHp}
 for(let i=0;i<2;i++)__sbfGore.debug.hitBoss((Math.random()-.5)*4,3,120,true)}"""


def red_share(png):
    im = Image.open(io.BytesIO(png)).convert("RGB")
    w, h = im.size
    data = im.crop((0, int(h * .4), w, h)).resize((w // 2, int(h * .6) // 2), Image.NEAREST).getdata()
    return 100 * sum(1 for r, g, b in data if r > 140 and g < 55 and 15 < b < 120) / len(data)


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = serve(); errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                pg = br.new_context(viewport={"width": w, "height": h}, has_touch=touch).new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                res = pg.evaluate(START, ["Storm", "vharaxis", 3])
                if res != "ok": print("FAILED", res); sys.exit(2)
                pg.wait_for_function("__sbf.app.S.boss.state!=='intro'&&!document.getElementById('cinema').classList.contains('showName')", timeout=30000)
                pg.wait_for_timeout(600)
                most = 0; shares = []; worst = None
                for i in range(25):
                    pg.evaluate(BURST); pg.wait_for_timeout(100)
                    most = max(most, pg.evaluate("__sbfGore.debug.stats.bossBlood.drops"))
                    if i >= 4 and i % 3 == 0:
                        png = pg.screenshot(); s = red_share(png); shares.append(s)
                        if worst is None or s >= max(shares): worst = png
                (out / f"flood_{w}x{h}.png").write_bytes(worst)
                print(f"{w}x{h}: most boss drops {most}; drop-red mean {sum(shares) / len(shares):.2f} % worst {max(shares):.2f} % ({len(shares)} frames)")
                pg.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)


if __name__ == "__main__":
    main()
