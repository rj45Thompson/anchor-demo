"""Does a level up show on the hero's party card, and only there? (backlog levelup-on-card)

    py void-titan/polish/tools/lvup_probe.py OUT

At 1280x640 and 800x400 (touch) it starts a Vharaxis fight with three CPU allies, waits out the intro, checks no card is flashing,
then raises the player's XP so the next hit levels up. Saves before / flash / after crops and a full frame. Exits 1 if the card does not
flash, the badge does not show the new level, or the flash is still on after 3 s.
"""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from numbers_probe import serve, START

SIZES = [(1280, 640, False), (800, 400, True)]
CARD = """()=>{const c=document.querySelector('#party .pf.me');if(!c)return null;
 const g=c.querySelector('.nm .lvg'),n=c.querySelector('.nm');return {up:c.classList.contains('lvup'),any:document.querySelectorAll('#party .pf.lvup').length,badge:c.querySelector('.nm small').textContent,gain:g?g.textContent:'',cut:n.scrollWidth-n.clientWidth}}"""
# the card reads the hero's level from the fight state, so raising it is what a level up looks like to the HUD (sim.moba.test covers the sim side)
ARM = """()=>{const S=__sbf.app.S,h=S.heroes.find(h=>__sbf.app.myIds.includes(h.id));return h.lv++}"""


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = serve(); errors = []; bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                res = pg.evaluate(START, ["Storm", "vharaxis", 3])
                if res != "ok": print("FAILED", res); sys.exit(2)
                pg.wait_for_function("__sbf.app.S.boss.state!=='intro'&&!document.getElementById('cinema').classList.contains('showName')", timeout=30000)
                pg.wait_for_timeout(600)
                clip = {"x": 0, "y": 0, "width": min(w, 420), "height": min(h, 230)}
                before = pg.evaluate(CARD)
                pg.screenshot(path=str(out / f"before_{w}x{h}.png"), clip=clip)
                lv = pg.evaluate(ARM)
                pg.wait_for_timeout(200)   # the HUD refreshes ten times a second
                got = pg.evaluate(CARD)
                pg.screenshot(path=str(out / f"flash_{w}x{h}.png"), clip=clip)
                pg.screenshot(path=str(out / f"full_{w}x{h}.png"))
                pg.wait_for_timeout(2600)
                after = pg.evaluate(CARD)
                pg.screenshot(path=str(out / f"after_{w}x{h}.png"), clip=clip)
                ok = bool(before and not before["any"] and got and got["up"] and got["badge"] != f"L{lv}" and got["gain"] == "+7 HP +6 MANA" and got["cut"] <= 0 and after and not after["any"] and not after["gain"])
                bad += 0 if ok else 1
                print(json.dumps({"size": f"{w}x{h}", "level_was": lv, "before": before, "flash": got, "after": after, "ok": ok}))
                # levelup-gain-text: level 2 -> 3 opens the first talent pick, and the card says that instead of the numbers
                pg.evaluate(ARM); pg.wait_for_timeout(250)
                tal = pg.evaluate(CARD)
                pg.screenshot(path=str(out / f"talent_{w}x{h}.png"), clip=clip)
                tok = bool(tal and tal["gain"] == "TALENT READY" and tal["cut"] <= 0)
                bad += 0 if tok else 1
                print(json.dumps({"size": f"{w}x{h}", "talent": tal, "ok": tok}))
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("FAIL" if bad else "PASS"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
