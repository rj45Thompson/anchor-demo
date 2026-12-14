"""aaa-defeat-tone: a lost fight looks different from a won one and says one thing to try.

    py void-titan/polish/tools/defeat_probe.py [--shots DIR] [--phone]

Plays a solo fight to a loss, then a rematch to a win. FAILS unless the loss card shows a tip inside the screen, the win card
shows none, and the two titles are painted with different colours.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow as mf
from playwright.sync_api import sync_playwright

CARD_JS = """()=>{const t=document.querySelector('#endTip'),r=t.getBoundingClientRect(),p=document.querySelector('#end .mpanel').getBoundingClientRect();
  return {title:document.querySelector('#endT').textContent,paint:getComputedStyle(document.querySelector('#endT')).backgroundImage,
  tip:t.hidden?'':t.textContent,inside:t.hidden||(r.top>=0&&r.bottom<=innerHeight&&r.height>0),panel:[Math.round(p.top),Math.round(p.bottom),innerHeight]}}"""


def main():
    srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
        pg = br.new_page(viewport={"width": mf.VIEW[0], "height": mf.VIEW[1]})
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
        w = mf.Walker(pg, "defeat", errors)
        pg.wait_for_timeout(800); w.expect("title shows", {}, cards=["title"])   # let the page settle first, as menu_flow does
        w.start_solo_fight(); w.kill_team()
        w.expect("defeat card", {"phase": "end", "win": False}, timeout=12, cards=["end"]); pg.wait_for_timeout(2500)
        lose = pg.evaluate(CARD_JS)
        if mf.SHOTS: pg.screenshot(path=str(mf.SHOTS / f"defeat_{mf.VIEW[0]}.png"))
        w.click("#bAgain", "retry")
        pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'&&__sbf.app.S.boss.state!=='intro'", timeout=40000)
        w.kill_boss(); w.expect("victory card", {"phase": "end", "win": True}, timeout=12, cards=["end"]); pg.wait_for_timeout(2500)
        win = pg.evaluate(CARD_JS)
        if mf.SHOTS: pg.screenshot(path=str(mf.SHOTS / f"victory_{mf.VIEW[0]}.png"))
        br.close()
    srv.shutdown()
    bad = list(errors)
    if not lose["tip"]: bad.append("the loss card shows no tip")
    if not lose["inside"]: bad.append(f"the tip is off screen {lose['panel']}")
    if win["tip"]: bad.append("the win card shows a tip")
    if lose["paint"] == win["paint"]: bad.append("both titles are painted the same")
    print("loss", lose["title"], "|", lose["tip"], "| panel", lose["panel"])
    print("win ", win["title"], "| panel", win["panel"])
    print("FAIL defeat_probe: " + "; ".join(bad) if bad else "PASS defeat_probe")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
