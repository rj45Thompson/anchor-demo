"""aaa-money-one-name: one money word (gold) on every screen, one total on the end card.

    py void-titan/polish/tools/money_probe.py [--shots DIR] [--phone]

Walks title, profile, armory shop, pit sheet, gold games, trainer, the bets card and two victory cards (without and with a bet).
FAILS on a visible "coin(s)", "wallet" or "purse" (the COIN FLIP game is a real coin and allowed), and on a victory card whose
totals are not exactly one number equal to __sbf.wallet.get().
"""
import re, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow as mf
from playwright.sync_api import sync_playwright

BAD = re.compile(r"\b(coins?|wallet|purse)\b", re.I)
TEXT_JS = """()=>{const vis=e=>e.offsetParent!==null||getComputedStyle(e).position==='fixed';
  return document.body.innerText+'\\n'+[...document.querySelectorAll('[title]')].filter(vis).map(e=>e.title).join('\\n')}"""
found, totals = [], []


def scan(w, where):
    w.pg.wait_for_timeout(500)
    text = re.sub(r"coin flip", "", w.pg.evaluate(TEXT_JS), flags=re.I)
    for line in text.splitlines():
        if BAD.search(line): found.append(f"{where}: {line.strip()[:110]}")
    if mf.SHOTS: w.pg.screenshot(path=str(mf.SHOTS / f"money_{where}.png"))


def victory(w, where):
    """pick up 12 gold, kill the boss, read every total on the settled end card"""
    w.pg.evaluate("__sbf.app.S.heroes.forEach(h=>{if(__sbf.app.myIds.includes(h.id))h.cn=12})")
    w.kill_boss(); w.expect(where, {"phase": "end", "win": True}, timeout=12, cards=["end"]); w.pg.wait_for_timeout(6000)
    scan(w, where)
    card = w.pg.evaluate("document.querySelector('#end').innerText").replace(" ", " ")
    now = w.pg.evaluate("__sbf.wallet.get()")
    nums = re.findall(r"(?:you have|wallet total|purse|^gold)\s+(\d+)", card, re.I | re.M)
    totals.append((where, now, [int(n) for n in nums]))


def main():
    srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
        pg = br.new_page(viewport={"width": mf.VIEW[0], "height": mf.VIEW[1]})
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
        w = mf.Walker(pg, "money", errors)
        pg.evaluate("__sbf.wallet.add(500,'probe')"); scan(w, "title")
        for sid, card, back in (("notice", "profile", "#bPrBack"), ("armory", "shop", "#shop [data-close]")):
            w.station(sid, card); scan(w, sid); w.click(back); w.back_at(sid, f"back from {sid}")
        for sid, btn, name in (("pit", "#bPitGames", "games"), ("training", "#bTrainer", "trainer")):
            w.station(sid, "hubsheet"); scan(w, sid + "_sheet"); w.click(btn)
            pg.wait_for_function("!document.querySelector('#hall').hidden&&!__sbfHub.anim", timeout=6000); scan(w, name)
            w.click("#hall [data-a=close]"); w.back_at(sid, f"the {name} panel closes")
        w.start_solo_fight(); victory(w, "victory_plain")
        w.click("#bLeave", "leave the win card"); w.at_gate("back to the hub")
        w.station("pit", "hubsheet"); w.click("#bPitBet"); w.expect("bets card", {}, cards=["bets"]); scan(w, "bets")
        w.click("#bpRows [data-t=win] [data-a=plus]"); w.click("#bpGo"); w.back_at("pit", "slip placed")
        w.start_solo_fight()
        if pg.evaluate("__sbf.app.xpKey") is not None: errors.append("the last fight's reward key is still set in a new fight: a rematch with the same time would pay nothing")
        victory(w, "victory_bet")
        br.close()
    for f in found: print("BAD WORD  " + f)
    wrong = [(a, now, nums) for a, now, nums in totals if nums != [now]]
    for a, now, nums in totals: print(f"{a}: wallet {now}, totals on the card {nums}")
    bad = bool(found or wrong or errors or len(totals) != 2)
    for e in errors[:3]: print("PAGE ERROR " + e)
    print("FAIL money_probe" if bad else "PASS money_probe: gold on every screen, one total on both victory cards")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
