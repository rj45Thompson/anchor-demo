"""pit-bets evidence, UC-SBF32 (polish/UC_LOBBY_MENUS.md): the bet is placed at the Pit in the lobby, the Armory sells a loadout, and the fight
starts with no card in between.
    py void-titan/polish/tools/shot_bets.py [--only 1280x640] [--lose]
For each aspect (1280x640, 800x400 touch, 390x844 touch portrait):
  hub at the Pit (the booth and the bookie) -> the Pit's sheet -> BET ON YOUR NEXT FIGHT (the betting booth behind the card: empty, then staked)
  -> PLACE (the stake leaves the wallet at once; back at the Pit's door) -> the Armory: buy two items, sell one back (70 %) -> the Boss Gate's sheet
  with the bet and loadout chips -> FIGHT SOLO -> hero -> boss select (opens on the slip's boss) -> FIGHT: NO bets card, the fight runs, the
  loadout is on the hero with its gold unchanged, the bet chip is in the HUD -> a forced crowd throw -> the boss dies (or the team, --lose) ->
  the results card once the settlement has played.
Every coin step is checked exactly (wallet before/after each buy, sell, stake and the payout). One headless Chromium. Fails on a page error
or any wrong number (exit 1)."""
import sys, json, threading, http.server, socketserver, functools
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); import hub_route as HR
GAME = Path(__file__).resolve().parents[2]; ROOT = GAME.parent
OUT = GAME / "polish" / "out" / "bets"; OUT.mkdir(parents=True, exist_ok=True)
for _old in OUT.glob("*.png"): _old.unlink()
ONLY = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
LOSE = "--lose" in sys.argv
ASPECTS = {"1280x640": (1280, 640, False), "800x400": (800, 400, True), "390x844": (390, 844, True)}

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv

COINS = "__sbf.wallet.get()"
class Fail(Exception): pass
def need(c, m):
    if not c: raise Fail(m)

def main():
    from playwright.sync_api import sync_playwright
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []; bad = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for name, (w, h, touch) in ASPECTS.items():
                if ONLY and name != ONLY: continue
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch); pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300]))
                pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
                # a known purse to check against: 1000 coins, nothing on a slip or in a loadout
                pg.add_init_script("localStorage.setItem('brp-learn','{\"tut\":1,\"mob\":1}');localStorage.setItem('sbf-title-seen','1')"); pg.goto(url)
                pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(1500)
                pg.evaluate("(()=>{const d=__sbf.save.data;d.wallet.coins=1000;d.wallet.earned=Math.max(d.wallet.earned,1000);d.next={slip:null,loadout:[]};__sbf.save.save('shot_bets purse')})()")
                try:
                    # 1. the Pit: the booth and the bookie in the hub, then its sheet
                    HR.enter(pg, touch)
                    pg.evaluate("(async()=>{const m=await import('./hubstations.js');const s=m.byId.pit;__sbf.lobby.place(s.door.x*.82,s.door.z*.82,s.yaw+Math.PI)})()")
                    pg.wait_for_function("__sbfHub.models&&__sbfHub.models.pit==='ready'", timeout=30000); pg.wait_for_timeout(1500)
                    pg.screenshot(path=str(OUT / f"{name}_0_booth_in_hub.png"))
                    HR.station(pg, "pit", touch); pg.wait_for_selector("#hubsheet:not([hidden]) #bPitBet"); pg.screenshot(path=str(OUT / f"{name}_1_pit_sheet.png"))
                    # 2. BET ON YOUR NEXT FIGHT: the card with the betting booth behind it
                    pg.click("#bPitBet"); pg.wait_for_selector("#bets:not([hidden])")
                    pg.wait_for_function("window.__sbfBets3d&&__sbfBets3d.open&&__sbfBets3d.probe()&&__sbfBets3d.probe().settled", timeout=30000); pg.wait_for_timeout(600)
                    boss = pg.evaluate("__sbf.bets.boss"); pg.screenshot(path=str(OUT / f"{name}_2_bets_empty.png"))
                    for sel in ['[data-t=win] [data-a=plus]', '[data-t=win] [data-a=plus]', '[data-t=fast] [data-a=prev]', '[data-t=fast] [data-a=plus]', '[data-t=combo] [data-a=plus]']:
                        pg.click("#bpRows " + sel); pg.wait_for_timeout(60)
                    pg.wait_for_timeout(300); pg.screenshot(path=str(OUT / f"{name}_3_bets_staked.png"))
                    w0 = pg.evaluate(COINS); pg.click("#bpGo"); HR.idle(pg)
                    w1 = pg.evaluate(COINS); slip = pg.evaluate("__sbf.save.data.next.slip"); stake = sum(b["stake"] for b in slip["bets"])
                    need(stake == 40 and w1 == w0 - 40 and slip["boss"] == boss, f"stake: wallet {w0} -> {w1}, slip {slip}")
                    need(pg.evaluate("JSON.parse(localStorage.getItem('brp-save')).next.slip.bets.length") == 3, "the slip is not in the stored save")
                    need(pg.evaluate("__sbfHub.near") == "pit", "after placing, the hero is not back at the Pit")
                    # 3. the Armory: buy the sword and the teleporter, sell the teleporter back (70 %)
                    HR.station(pg, "armory", touch); pg.wait_for_selector("#shop:not([hidden]) [data-lbuy=sword]"); pg.wait_for_timeout(1500)
                    pr = pg.evaluate("(async()=>{const m=await import('./loadout.js');return {sword:m.priceOf('sword'),tele:m.priceOf('tele'),back:m.refundOf('tele')}})()")
                    a0 = pg.evaluate(COINS); pg.click("#shop [data-lbuy=sword]"); pg.click("#shop [data-lbuy=tele]"); pg.wait_for_timeout(400)
                    a1 = pg.evaluate(COINS); need(a1 == a0 - pr["sword"] - pr["tele"], f"armory buy: {a0} -> {a1}, prices {pr}")
                    pg.screenshot(path=str(OUT / f"{name}_4_armory_bought.png"))
                    pg.click("#shop [data-lsell='1']"); pg.wait_for_timeout(400); a2 = pg.evaluate(COINS)
                    need(a2 == a1 + pr["back"] and pg.evaluate("__sbf.save.data.next.loadout.join()") == "sword", f"armory sell: {a1} -> {a2}, refund {pr['back']}")
                    pg.screenshot(path=str(OUT / f"{name}_5_armory_refund.png"))
                    pg.click("#shop [data-close]"); HR.idle(pg)
                    # 4. the Boss Gate: the chips, then the fight with no card
                    HR.station(pg, "gate", touch); pg.wait_for_selector("#hubsheet:not([hidden]) #hsChips:not([hidden])")
                    chips = pg.evaluate("[...document.querySelectorAll('#hsChips [data-chip]')].map(e=>e.dataset.chip+':'+e.textContent)")
                    need(len(chips) == 2 and "40 ON" in chips[0] and "LOADOUT" in chips[1], f"gate chips {chips}")
                    pg.screenshot(path=str(OUT / f"{name}_6_gate_chips.png"))
                    pg.click("#bSolo"); pg.wait_for_selector("#select:not([hidden])"); pg.wait_for_timeout(1200); pg.click("#bFight")
                    pg.wait_for_selector("#bosssel:not([hidden])"); pg.wait_for_timeout(1500)
                    pg.click("#bsFight"); pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'", timeout=8000)
                    st = pg.evaluate("(()=>{const A=__sbf.app,h=A.S.heroes.find(x=>x.id===A.local[0].heroId);return {boss:A.S.bossId,items:h.items,gold:h.gold,bets:!document.querySelector('#bets').hidden,slip:__sbf.bets.slip&&__sbf.bets.slip.bets.length,saved:__sbf.save.data.next}})()")
                    need(not st["bets"], "a bets card came up before the fight")
                    need(st["boss"] == boss, f"boss select did not open on the slip's boss {boss} (fought {st['boss']})")
                    need(st["items"] == ["sword"] and st["gold"] == 0, f"loadout not equipped cleanly: {st}")
                    need(st["slip"] == 3 and st["saved"]["slip"] is None and st["saved"]["loadout"] == [], f"the slip/loadout were not taken: {st}")
                    pg.evaluate("__sbf.press(0,'r',true);__sbf.press(0,'a',true)"); pg.wait_for_timeout(4000)
                    need(not pg.evaluate("document.querySelector('#betchip').hidden"), "no bet chip in the fight HUD")
                    pg.screenshot(path=str(OUT / f"{name}_7_fight_hud.png"))
                    pg.evaluate("__sbf.bets.forceThrow('pouch')"); pg.wait_for_timeout(650)
                    pg.screenshot(path=str(OUT / f"{name}_8_crowd_throw.png"))
                    if LOSE: pg.evaluate("__sbf.app.S.heroes.forEach(h=>{h.hp=0;h.down=true;h.downT=0;h.revive=0})")
                    else: pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()")
                    for _ in range(200):   # a local fight on a portrait phone pauses behind TURN SIDEWAYS (menus.js rotPaused): step it by hand, as align_sweep2 does
                        if pg.evaluate("!document.querySelector('#end').hidden"): break
                        if pg.evaluate("__sbf.app.paused"): pg.evaluate("__sbf.stepN(15)")
                        pg.wait_for_timeout(100)
                    pg.wait_for_selector("#end:not([hidden])", timeout=20000); pg.wait_for_timeout(1200)
                    pg.screenshot(path=str(OUT / f"{name}_9_results_mid.png")); pg.wait_for_timeout(5500)
                    pg.screenshot(path=str(OUT / f"{name}_10_results_done.png"))
                    last = pg.evaluate("(()=>{const l=__sbf.bets.last;return l&&{rows:l.rows.map(r=>[r.type,r.param,r.stake,r.mult,r.won,r.payout]),payout:l.payout,staked:l.staked,pouch:l.pouch,before:l.before,after:l.after}})()")
                    fin = pg.evaluate(COINS)
                    # the fight's own coin pickups are banked too (bankCoins): the payout and pouches must account for the rest exactly
                    picked = pg.evaluate("(()=>{const A=__sbf.app;return A.S.heroes.filter(h=>A.myIds.includes(h.id)).reduce((a,h)=>a+(h.cn||0),0)})()")
                    need(last and last["staked"] == 40 and fin == a2 + picked + last["payout"] + last["pouch"] and last["after"] == last["before"] + last["payout"] + last["pouch"], f"settlement: wallet {a2} -> {fin}, pickups {picked}, {last}")
                    need(pg.evaluate("document.querySelector('#bLeave').textContent") == "BACK TO LOBBY" and pg.evaluate("document.querySelector('#bLeave').classList.contains('go')"), "the results' main button is not BACK TO LOBBY")
                    print(f"{name}: OK  stake {w0}->{w1} (40 on {boss}), armory buy {a0}->{a1} (sword {pr['sword']} + tele {pr['tele']}), sell tele {a1}->{a2} (+{pr['back']}), "
                          f"fight: items {st['items']} gold {st['gold']}, settled {last['rows']} payout {last['payout']} pouch {last['pouch']} pickups {picked}, wallet {fin}", flush=True)
                except Fail as e:
                    bad.append(f"{name}: {e}"); pg.screenshot(path=str(OUT / f"{name}_FAIL.png"))
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors: print("ERR", e)
    for b in bad: print("FAIL", b)
    return 1 if errors or bad else 0

if __name__ == "__main__": sys.exit(main())
