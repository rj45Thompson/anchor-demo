"""The mod builder in a real (headless) browser, against the local lab: test/mods_lab.mjs must be running (the game on :8840, the real
relay under wrangler dev on :8831, the stand-in Messages API on :8832). One headless Chromium. Every step reads the page's state and
FAILS on a missing screen, a wrong mod in the fight, or any page error / console.error; each step also writes a PNG for a person to look at.

    node test/mods_lab.mjs            # in one terminal
    py test/mods_walk.py [SHOTS_DIR]  # default: ../_mods_shots (gitignored)

Steps (MODS.md use cases): the MODS screen lists the built-ins; a built-in's detail; the MOD CHAT makes a mod (stand-in Claude) and the
page re-checks it; a mod Claude cannot fix is refused with every reason; save, share, the ?mod=<id> link opens it in a fresh page;
PLAY SOLO runs the mod in the fight (the sim's S.mod, the HUD tag); a page with no relay address says the builder is not switched on.
"""
import sys
from pathlib import Path

SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / "_mods_shots"
SHOTS.mkdir(parents=True, exist_ok=True)
BASE = "http://127.0.0.1:8840/index.html"
RELAY = "?relay=http://127.0.0.1:8831"
VIEW = {"width": 1280, "height": 720}


class Fail(Exception):
    pass


def page(br, url, errors, tag):
    pg = br.new_page(viewport=VIEW)
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg.on("pageerror", lambda e: errors.append(f"[{tag}] pageerror: {str(e)[:300]}"))
    # the one expected failure: the refused-mod step's /make answers 422 (and the browser logs it); every other error fails the walk
    pg.on("console", lambda m: m.type == "error" and "status of 422" not in m.text and errors.append(f"[{tag}] console: {m.text[:300]}"))
    pg.on("response", lambda r: r.status >= 400 and not (r.status == 422 and r.url.endswith("/make")) and errors.append(f"[{tag}] HTTP {r.status} {r.url}"))
    pg.goto(url)
    pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
    pg.wait_for_timeout(800)
    return pg


def shot(pg, name):
    p = SHOTS / (name + ".png")
    pg.screenshot(path=str(p))
    print("  shot", p)


def need(cond, what):
    if not cond:
        raise Fail(what)
    print("  ok  ", what)


def main():
    from playwright.sync_api import sync_playwright
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            pg = page(br, BASE + RELAY, errors, "main")
            pg.click("#bMods")
            pg.wait_for_selector("#mods:not([hidden]) .mrow")
            pg.wait_for_function("!document.querySelector('#modList').textContent.includes('Loading the shared')", timeout=15000)
            names = pg.eval_on_selector_all("#modList .mrow b", "els=>els.map(e=>e.textContent)")
            need(names[:5] == ["Moon Gravity Boss Rush", "Glass Cannons", "The Frozen Tyrant", "Swarm Night", "Level Six Sprint"], "the MODS screen lists the 5 built-ins: " + str(names))
            shot(pg, "01_mods_list")
            pg.click("#modList .mrow:has-text('The Frozen Tyrant')")
            pg.wait_for_selector("#mSolo")
            sumtxt = pg.inner_text("#modSide .msum")
            need("The Frozen Tyrant (Celestial Knight)" in sumtxt and "5 platforms" in sumtxt, "the detail shows what the mod changes")
            shot(pg, "02_mod_detail")

            # the MOD CHAT: a request, the stand-in Claude's mod, checked by the page
            pg.click("#mChatTop")
            pg.fill("#chatText", "make a low-gravity boss rush with double minions")
            pg.keyboard.press("Enter")
            pg.wait_for_selector("#chatLog .cc", timeout=30000)
            cc = pg.inner_text("#chatLog .cc")
            need("Stand-in mod" in cc and "gravity x0.4" in cc and "BOSS RUSH" in cc and "minion waves x2" in cc, "the chat shows the mod Claude wrote, summarized: " + cc.replace("\n", " | ")[:160])
            need(pg.is_visible("#cSolo") and pg.is_visible("#cSave"), "PLAY SOLO and SAVE are offered for it")
            shot(pg, "03_chat_made")
            pg.fill("#chatText", "BADTWICE make gravity 9")
            pg.keyboard.press("Enter")
            pg.wait_for_selector("#chatLog .ce", timeout=30000)
            ce = pg.inner_text("#chatLog .ce")
            need("did not pass the game's checks after 2 tries" in ce and "rules.gravity is 9" in ce, "a mod that fails twice is refused with its reasons: " + ce.replace("\n", " | ")[:160])
            shot(pg, "04_chat_refused")

            # save, share, open the link in a fresh page
            pg.click("#cSave")
            pg.wait_for_function("document.querySelector('#mMsg')&&document.querySelector('#mMsg').textContent.startsWith('Saved')")
            pg.click("#chatClose")
            pg.click("#modList .mrow[data-src='mine']")
            pg.click("#mShare")
            pg.wait_for_function("/\\?mod=[a-z2-9]{8}/.test(document.querySelector('#mMsg').textContent)", timeout=15000)
            link = pg.inner_text("#mMsg")
            mod_id = link.split("?mod=")[1].strip()[:8]
            need(len(mod_id) == 8, "SHARE gives a ?mod= link: " + link)
            shot(pg, "05_shared")

            pg2 = page(br, BASE + RELAY + "&mod=" + mod_id, errors, "link")
            pg2.wait_for_selector("#mods:not([hidden]) #mSolo", timeout=15000)
            need("FROM YOUR LINK" in pg2.inner_text("#modList") and pg2.inner_text("#modSide h3") == "Stand-in mod", "the link opens the shared mod in a fresh page")
            shot(pg2, "06_link_opened")

            # PLAY SOLO: the fight runs the mod
            pg2.click("#mSolo")
            pg2.wait_for_selector("#select:not([hidden])")
            need("STAND-IN MOD" in pg2.inner_text("#selTitle"), "hero select names the mod")
            pg2.click("#bFight")
            pg2.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='select'", timeout=15000)
            st = pg2.evaluate("({g:__sbf.app.S.mod.r.gravity,rush:__sbf.app.S.mod.r.bossRush,n:__sbf.app.S.heroes.length,tag:document.querySelector('#modTag').textContent})")
            need(st["g"] == 0.4 and st["rush"] is True and st["tag"] == "MOD · Stand-in mod", "the solo fight runs the shared mod: " + str(st))
            pg2.evaluate("(async()=>{const m=await import('./sim.js');m.pickBoss(__sbf.app.S,'knight')})()")
            pg2.wait_for_function("__sbf.app.S.phase==='play'", timeout=10000)
            pg2.wait_for_timeout(4500)
            need(pg2.is_visible("#modTag"), "the HUD shows the mod's tag in the fight")
            shot(pg2, "07_fight_with_mod")
            pg2.close()

            # no relay address: the builder says it is not switched on, built-ins still listed
            pg3 = page(br, BASE, errors, "norelay")
            pg3.click("#bMods")
            pg3.wait_for_selector("#mods:not([hidden]) .mrow")
            pg3.click("#mChatTop")
            pg3.fill("#chatText", "anything")
            pg3.keyboard.press("Enter")
            pg3.wait_for_selector("#chatLog .ce")
            need("not switched on yet" in pg3.inner_text("#chatLog .ce") and "not switched on yet" in pg3.inner_text("#modList"), "no relay: the chat and the shared list say the builder is not switched on")
            shot(pg3, "08_not_switched_on")
            # a built-in plays with no relay at all, and the fight draws the mod's own boss and stage
            pg3.click("#chatClose")
            pg3.click("#modList .mrow:has-text('The Frozen Tyrant')")
            pg3.click("#mSolo")
            pg3.wait_for_selector("#select:not([hidden])")
            pg3.click("#bFight")
            pg3.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='select'", timeout=15000)
            pg3.evaluate("(async()=>{const m=await import('./sim.js');m.pickBoss(__sbf.app.S,'knight')})()")
            pg3.wait_for_function("__sbf.app.S.phase==='play'", timeout=10000)
            pg3.wait_for_timeout(4500)
            st = pg3.evaluate("({boss:document.querySelector('#bossname').textContent,pl:JSON.stringify(__sbf.app.S.mod.plats.knight),stars:__sbf.app.S.boss.def.stars})")
            need(st["boss"] == "The Frozen Tyrant" and st["stars"] == 5 and st["pl"].startswith("[[-9.5,-6.5,1.8]"), "a built-in plays with no relay; the HUD names the mod's boss: " + str(st))
            shot(pg3, "09_frozen_tyrant_stage")
        except Fail as e:
            print("FAIL", e)
            return 1
        finally:
            br.close()
    if errors:
        print("FAIL page errors:\n  " + "\n  ".join(errors[:20]))
        return 1
    print("PASS mods walk: list, detail, chat makes a mod, refused mod, save, share, link, solo fight runs the mod, not-switched-on")
    return 0


if __name__ == "__main__":
    sys.exit(main())
