"""Can you tell at a glance which ally needs a heal or a revive? (AAA ally-hp-thin)

    py void-titan/polish/tools/allyhp_probe.py OUT

Starts a fight (Storm + 3 CPUs) at 1280x640, 920x1000 and 800x400 (touch), holds the sim, sets one ally to full health and one to 25 %,
saves a crop of the party panel (3x) and measures every card's health and mana bar. Passes when every health bar is at least 5 px tall,
is taller than the mana bar under it, the full ally's bar is the health colour and the 25 % ally's bar is the warning colour.
Exits 1 on a miss, 2 if a fight could not start, 3 on a page error. One headless browser.
"""
import sys, io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent))
from lowhp_probe import serve, START, SIZES

SET = """()=>{const A=__sbf.app,al=A.S.heroes.filter(h=>!A.myIds.includes(h.id));A.S.heroes.forEach(h=>{h.inv=999;h.hp=h.maxHp});al[1].hp=al[1].maxHp*.25;return al.length}"""
BARS = """()=>[...document.querySelectorAll('#party .pf')].map(c=>{const [h,m]=c.querySelectorAll('.bar'),f=h.querySelector('i');
 return {me:c.classList.contains('me'),hp:h.getBoundingClientRect().height,mana:m.getBoundingClientRect().height,col:getComputedStyle(f).backgroundColor,fill:f.getBoundingClientRect().width/h.getBoundingClientRect().width}})"""
HEALTH, WARN = "rgb(79, 208, 90)", "rgb(255, 77, 60)"


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = serve(); errors = []; bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                res = pg.evaluate(START, ["Storm", "champion", 3])
                if res != "ok": print("FAILED", res); sys.exit(2)
                pg.wait_for_timeout(9000)   # past the intro
                pg.evaluate("__sbf.app.paused=true"); pg.evaluate(SET); pg.wait_for_timeout(600)
                rows = pg.evaluate(BARS)
                box = pg.evaluate("()=>{const r=document.querySelector('#party').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}")
                im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB").crop((int(box[0]), int(box[1]), int(box[2]) + 2, int(box[3]) + 2))
                im.resize((im.width * 3, im.height * 3), Image.NEAREST).save(out / f"party_{w}x{h}.png")
                allies = [r for r in rows if not r["me"]]
                thin = [r for r in rows if r["hp"] < 5 or r["hp"] <= r["mana"]]
                full = [r for r in allies if r["fill"] > .95 and r["col"] == HEALTH]; low = [r for r in allies if r["fill"] < .3 and r["col"] == WARN]
                ok = not thin and bool(full) and bool(low); bad += 0 if ok else 1
                print(f"{w}x{h}: bars hp/mana " + " ".join(f"{r['hp']:.0f}/{r['mana']:.0f}" for r in rows) + f"; thin {len(thin)}; full-green {len(full)}; low-red {len(low)}  {'PASS' if ok else 'FAIL'}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
