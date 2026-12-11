"""save.js in a real browser (UC: the player's progress is kept).

    py void-titan/polish/tools/save_flow.py [--shots DIR]

One headless Chromium, one context (so localStorage survives a reload). It
  1. first visit: the title says NEW GAME, CONTINUE is hidden
  2. plays a fight to its results (the boss is killed), banks coins through save.wallet (stands in for the coin drops), reads the title frame
  3. RELOADS the page and reads the title again: the same level, title, coins and bosses beaten, CONTINUE shown, and CONTINUE drops into the
     hub with the last hero (UC-HUB 1)
  4. PROFILE > BACK UP gives a code; spend coins; RESTORE the code and the coins are back; a bad code shows an error and changes nothing
  5. an old-format profile (old keys only, in a fresh context) is MIGRATED: level kept, CONTINUE shown
  6. blocked storage: a visible error, the game still starts a fight
Fails on any console error that is not the deliberate storage block in step 6."""
import sys, json, re
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow as mf

SHOTS = mf.SHOTS
ARGS = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"]
TITLE = "()=>({lvl:document.querySelector('#tLevel').textContent,cont:!document.querySelector('#bContinue').hidden,err:(()=>{const e=document.querySelector('#saveErr');return e.hidden?'':e.textContent})()})"
SAVE = "()=>{const d=__sbf.save.data;return {rev:d.rev,level:d.profile.level,xp:d.profile.xp,coins:d.wallet.coins,beaten:d.profile.beaten,hero:d.picks.hero,fights:d.profile.fights}}"


def page(ctx, url, errors):
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300]))
    pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(900)
    return pg


def shot(pg, tag, clip=None):
    if SHOTS: pg.screenshot(path=str(SHOTS / f"save_{tag}.png"), clip=clip)


def main():
    from playwright.sync_api import sync_playwright
    srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []; out = {}
    with sync_playwright() as p:
        br = p.chromium.launch(args=ARGS)
        try:
            ctx = br.new_context(viewport={"width": 1280, "height": 640}); ctx.add_init_script("if(!localStorage.getItem('brp-save'))localStorage.setItem('sbf-title-seen','1')")
            pg = page(ctx, url, errors); w = mf.Walker(pg, "save", errors)
            # 1 first visit
            t = pg.evaluate(TITLE); out["first"] = t
            if t["lvl"] != "NEW GAME" or t["cont"]: raise mf.Fail(f"first visit should say NEW GAME with no CONTINUE: {t}")
            shot(pg, "1_first", {"x": 340, "y": 60, "width": 600, "height": 330})
            # 2 play to results
            w.to_hero_select("#bSolo"); w.other_hero()
            w.expect("boss select", {"phase": "select"}, cards=["bosssel"]); w.click("#bsFight"); w.through_bets(); w.expect("fight", {"phase": "play"}, cards=[]); pg.wait_for_timeout(1500)
            w.kill_boss(); w.expect("results", {"phase": "end"}, timeout=14, cards=["end"]); pg.wait_for_timeout(1500)
            T = pg.evaluate("__sbf.wallet.add(120,'test: coin drops')")        # T = the 100 starter purse (the pit grants it once) + 120; h-coins will call this at the results screen
            xp = pg.inner_text("#endXp"); out["endXp"] = xp
            shot(pg, "2_results", {"x": 300, "y": 40, "width": 680, "height": 400})
            before = pg.evaluate(SAVE); w.click("#bLeave")
            w.at_gate("BACK TO HUB from the results"); pg.wait_for_timeout(400)   # UC-HUB 4; the title's save line is read from the card behind
            tb = pg.evaluate(TITLE); out["before"] = {"title": tb, "save": before}; shot(pg, "3_title_before", {"x": 340, "y": 60, "width": 600, "height": 330})
            if before["level"] < 1 or before["coins"] != T or not before["beaten"]: raise mf.Fail(f"results did not bank: {before}")
            if not tb["cont"] or f"{T} COINS" not in tb["lvl"]: raise mf.Fail(f"title before reload: {tb}")
            if tb["err"]: raise mf.Fail("save error shown: " + tb["err"])
            # 3 reload
            pg.reload(); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(1200)
            ta = pg.evaluate(TITLE); after = pg.evaluate(SAVE); out["after"] = {"title": ta, "save": after}; shot(pg, "4_title_after_reload", {"x": 340, "y": 60, "width": 600, "height": 330})
            if ta != tb: raise mf.Fail(f"the title frame changed over a reload:\n  before {tb}\n  after  {ta}")
            if {k: after[k] for k in ("level", "xp", "coins", "beaten", "hero")} != {k: before[k] for k in ("level", "xp", "coins", "beaten", "hero")}: raise mf.Fail(f"save differs after reload: {before} vs {after}")
            hero0 = after["hero"]; pg.click("#bContinue"); w.expect("CONTINUE drops into the hub", {"role": "lobby"}, timeout=10, cards=["lobby"]); w.hub_idle()
            pg.wait_for_function("__sbf.lobby.me&&__sbf.lobby.me.heroCh>=0", timeout=6000); ch = pg.evaluate("__sbf.lobby.me.heroCh")
            out["continue_hero"] = f"hub hero {ch} / saved hero {hero0}"
            if ch != hero0: raise mf.Fail(f"CONTINUE: the hub hero is {ch}, the saved last hero is {hero0}")
            # 4 back up / restore / bad code (the Notice Pillar opens the profile)
            w.station("notice", "profile"); pg.wait_for_timeout(500); shot(pg, "5_profile")
            pg.click("#bPrBackup"); code = pg.input_value("#prCode"); out["codeLen"] = len(code)
            if not re.fullmatch(r"BRP1\.[A-Za-z0-9+/=]+\.[0-9a-f]{8}", code): raise mf.Fail("odd code " + code[:60])
            pg.evaluate("__sbf.wallet.spend(100,'test: shop')"); c1 = pg.evaluate("__sbf.wallet.get()")
            pg.click("#bPrRestore"); pg.fill("#prCode", code[:-3] + "000"); pg.click("#bPrApply"); bad = pg.inner_text("#prMsg")
            if "damaged" not in bad or pg.evaluate("__sbf.wallet.get()") != c1: raise mf.Fail("bad code: " + bad)
            out["badCode"] = bad
            pg.fill("#prCode", code); pg.click("#bPrApply"); ok = pg.inner_text("#prMsg"); c2 = pg.evaluate("__sbf.wallet.get()")
            if c2 != T or "Loaded" not in ok: raise mf.Fail(f"restore: coins {c2}, message {ok}")
            out["restore"] = f"coins {c1} -> {c2}: {ok}"; shot(pg, "6_restored")
            pg.click("#bPrBack"); pg.close(); ctx.close()
            # 5 migration of an old-format profile
            ctx = br.new_context(viewport={"width": 1280, "height": 640})
            ctx.add_init_script("if(!localStorage.getItem('brp-save')){localStorage.setItem('sbf-title-seen','1');localStorage.setItem('brp-profile',JSON.stringify({v:1,level:9,xp:50,total:3000,wins:11,fights:15,team:12,beaten:['champion','knight']}));localStorage.setItem('sbf_heroes_unlocked','1');localStorage.setItem('sbf_settings',JSON.stringify({blood:'normal',sound:false}))}")
            pg = page(ctx, url, errors); tm = pg.evaluate(TITLE); sv = pg.evaluate(SAVE); out["migrated"] = {"title": tm, "save": sv}
            if sv["level"] != 9 or not tm["cont"] or "2 OF 5 BOSSES" not in tm["lvl"]: raise mf.Fail(f"migration: {tm} {sv}")
            st = pg.evaluate("JSON.parse(localStorage.getItem('brp-save')).settings"); un = pg.evaluate("__sbf.save.data.unlocks.heroes")
            if st.get("gore") != 0.5 or "blood" in st or st.get("sound") is not False or un is not True: raise mf.Fail(f"migration lost settings/unlock: {st} {un}")
            shot(pg, "7_migrated", {"x": 340, "y": 60, "width": 600, "height": 330}); pg.close(); ctx.close()
            # 6 blocked storage: visible error, still playable (the block is deliberate, so its console error is expected)
            n0 = len(errors)
            ctx = br.new_context(viewport={"width": 1280, "height": 640}); ctx.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            ctx.add_init_script("Storage.prototype.setItem=function(){throw new DOMException('quota','QuotaExceededError')}")
            pg = page(ctx, url, errors); w = mf.Walker(pg, "blocked", errors)
            pg.evaluate("__sbf.save.data.picks.hero=1;__sbf.save.save('test')"); pg.wait_for_timeout(300)
            tb2 = pg.evaluate(TITLE); out["blocked"] = tb2; shot(pg, "8_blocked", {"x": 240, "y": 0, "width": 800, "height": 200})
            if "not saved" not in tb2["err"].lower() and "Not saved" not in tb2["err"]: raise mf.Fail("blocked storage shows no error: " + str(tb2))
            w.to_hero_select("#bSolo"); w.fight_hero(); w.expect("boss select while storage is blocked", {"phase": "select"}, cards=["bosssel"])
            del errors[n0:]
        except mf.Fail as e:
            print("FAIL", e); return 1
        finally:
            br.close(); srv.shutdown()
    if errors:
        for e in errors[:8]: print("ERR", e)
        print("FAIL console errors"); return 1
    print(json.dumps(out, indent=1)); print("PASS save_flow: first visit, results save, reload keeps level/coins/beaten, back up + restore + bad code, migration, blocked storage")
    return 0


if __name__ == "__main__":
    sys.exit(main())
