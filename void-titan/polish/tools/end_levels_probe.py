"""end-two-levels + end-level-said-twice: the result card says which level is which, and names a level up once.

    py void-titan/polish/tools/end_levels_probe.py [--shots DIR] [--phone]

Plays one solo fight to a win on a fresh profile (so the account levels up). FAILS unless each hero row says HERO, the account bar says
PLAYER and LEVEL UP, and neither a reward chip nor the banner over the card names the level again.
"""
import sys
import re
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow as mf
from playwright.sync_api import sync_playwright

CARD_JS = """()=>{const shown=e=>e&&!e.hidden&&e.getClientRects().length>0,txt=s=>{const e=document.querySelector(s);return shown(e)?e.innerText.trim():''};
  return {nums:[...document.querySelectorAll('#endHeroes .hb')].map(e=>{const n=e.querySelector('.hx');return [shown(n)?n.innerText.trim():'',JSON.parse(e.dataset.final||'{}').frac]}),heroes:[...document.querySelectorAll('#endHeroes .hb .hl')].map(e=>e.innerText.trim()),gains:[...document.querySelectorAll('#endHeroes .hb .hu')].map(e=>e.innerText.trim()),bar:txt('#endBar'),chips:txt('#endXp'),
  banner:txt('#warn'),gain:txt('#endGain'),pills:[...document.querySelectorAll('#end .lvpill')].filter(shown).length,lv:[...document.querySelectorAll('#endHeroes .hb')].map(e=>{const g=e.querySelector('.hg'),n=e.querySelector('.hn');return [shown(e.querySelector('.lvpill')),shown(g)?g.innerText.trim():'',n.scrollWidth<=n.clientWidth+1]}),tracks:[...document.querySelectorAll('#endBar .trk,#endHeroes .hb .hk')].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right)]}),px:[...document.querySelectorAll('#endHeroes .hx,#endHeroes .hg,#endNum')].filter(shown).map(e=>parseFloat(getComputedStyle(e).fontSize)),wide:[...document.querySelectorAll('#endBar,#endHeroes .hb')].filter(e=>e.scrollWidth>e.clientWidth+1).length}}"""


def main():
    srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
        pg = br.new_page(viewport={"width": mf.VIEW[0], "height": mf.VIEW[1]})
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
        w = mf.Walker(pg, "endlevels", errors)
        pg.wait_for_timeout(800); w.expect("title shows", {}, cards=["title"])
        w.start_solo_fight()
        # end-hero-bar-blank: play the fight for a while before the boss is finished, so the hero has earned XP
        pg.wait_for_timeout(5000)
        for i in range(60):
            for k in ("f", "r", "g", "h", "j"):
                pg.keyboard.press(k); pg.wait_for_timeout(60)
        w.kill_boss()
        w.expect("victory card", {"phase": "end", "win": True}, timeout=12, cards=["end"])
        pg.wait_for_timeout(600)
        early = pg.evaluate(CARD_JS)
        pg.wait_for_timeout(5000)
        c = pg.evaluate(CARD_JS)
        if mf.SHOTS:
            pg.locator("#end .mpanel").screenshot(path=str(mf.SHOTS / f"card_{mf.VIEW[0]}.png"))
            pg.screenshot(path=str(mf.SHOTS / f"full_{mf.VIEW[0]}.png"))
        br.close()
    srv.shutdown()
    bad = list(errors)
    if not c["heroes"] or any(not re.fullmatch(r"HERO LV \d+", h.upper()) for h in c["heroes"]): bad.append(f"a hero row does not say HERO {c['heroes']}")
    if not c["gains"] or any(not g.startswith("+") or g.startswith("+0 ") for g in c["gains"]): bad.append(f"a played fight's hero row does not say what was earned {c['gains']}")
    for text, frac in c["nums"]:   # end-hero-xp-numbers: the row says x / y XP, and it matches where the bar ended
        m = re.fullmatch(r"(\d+) / (\d+) XP", text)
        if not m or abs(int(m[1]) / int(m[2]) - frac) > 0.02: bad.append(f"a hero row does not say the progress its bar shows: {text!r} vs {frac}")
    if not any(up for up, _, _ in c["lv"]): bad.append("no hero levelled up, so the level's gain was not checked")
    for up, words, whole in c["lv"]:   # end-hero-level-gain
        if up != bool(re.fullmatch(r"(\+\d+ (HP|MANA) ?)+", words)): bad.append(f"LEVEL UP and its gain words disagree: {up} {words!r}")
        if not whole: bad.append("a hero's name is cut off")
    if "PLAYER" not in c["bar"].upper(): bad.append("the account bar does not say PLAYER")
    if "LEVEL UP" not in c["bar"].upper(): bad.append("the account bar does not show the level up")
    if "LEVEL" in c["chips"].upper(): bad.append("a reward chip names the level again")
    for when in (early, c):
        if "LEVEL" in when["banner"].upper(): bad.append(f"the banner names the level again: {when['banner']!r}"); break
    if "XP" in c["chips"].upper(): bad.append(f"a second XP number sits in a chip: {c['chips']!r}")   # end-two-xp
    if not c["gain"].startswith("+"): bad.append(f"the PLAYER bar does not say what was earned {c['gain']!r}")
    if len(c["tracks"]) < 2 or any(abs(t[0] - c["tracks"][0][0]) > 1 or abs(t[1] - c["tracks"][0][1]) > 1 for t in c["tracks"]): bad.append(f"the bars do not line up {c['tracks']}")   # end-bars-crooked
    if c["tracks"] and min(t[1] - t[0] for t in c["tracks"]) < 200: bad.append(f"a bar is too short to read {c['tracks']}")
    if not c["px"] or min(c["px"]) < 12: bad.append(f"progress or level-gain text is under 12 px {c['px']}")   # end-xp-progress-faint, end-gain-line-tiny
    if c["wide"]: bad.append(f"{c['wide']} row(s) overflow")
    print("card", {k: c[k] for k in ("lv", "heroes", "nums", "gains", "gain", "pills", "tracks", "px", "bar", "chips", "banner")}, "| early banner", repr(early["banner"]))
    print("FAIL end_levels_probe: " + "; ".join(bad) if bad else "PASS end_levels_probe")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
