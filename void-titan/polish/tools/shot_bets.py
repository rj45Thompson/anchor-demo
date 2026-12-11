"""pit-bets evidence: the PLACE YOUR BETS card, the fight HUD with an active bet and the crowd's favour meter, a crowd throw, and the settlement.
    py void-titan/polish/tools/shot_bets.py [--only 1280x640] [--lose]
For each aspect (1280x640, 800x400 touch, 390x844 touch portrait): solo -> boss select -> bets card (empty shot, then stakes placed shot) -> PLACE BETS ->
fight (hold HIT) -> HUD shot -> a forced crowd throw shot -> the boss dies (or the team with --lose) -> the results card once the settlement has played.
Prints the wallet before the stake, after the stake and after the settlement, and the settled rows. One headless Chromium. Fails on a page error."""
import sys, json, threading, http.server, socketserver, functools
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); import hub_route as HR
GAME = Path(__file__).resolve().parents[2]; ROOT = GAME.parent
OUT = GAME / "polish" / "out" / "bets"; OUT.mkdir(parents=True, exist_ok=True)
ONLY = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
LOSE = "--lose" in sys.argv
ASPECTS = {"1280x640": (1280, 640, False), "800x400": (800, 400, True), "390x844": (390, 844, True)}

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv

COINS = "__sbf.wallet.get()"

def main():
    from playwright.sync_api import sync_playwright
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for name, (w, h, touch) in ASPECTS.items():
                if ONLY and name != ONLY: continue
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch); pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300]))
                pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
                pg.add_init_script("localStorage.setItem('brp-learn','{\"tut\":1,\"mob\":1}')"); pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(1500)
                HR.station(pg, "gate", touch); pg.click("#bSolo"); pg.wait_for_timeout(1200); pg.click("#bFight")   # UC-HUB: the Boss Gate; pg.wait_for_selector("#bosssel:not([hidden])"); pg.wait_for_timeout(900)
                pg.click("#bsFight"); pg.wait_for_selector("#bets:not([hidden])"); pg.wait_for_timeout(900)
                pg.screenshot(path=str(OUT / f"{name}_1_bets_empty.png"))
                for sel in ['[data-t=win] [data-a=plus]', '[data-t=win] [data-a=plus]', '[data-t=fast] [data-a=prev]', '[data-t=fast] [data-a=plus]', '[data-t=combo] [data-a=plus]', '[data-t=clean] [data-a=max]']:
                    pg.click("#bpRows " + sel); pg.wait_for_timeout(60)
                pg.wait_for_timeout(400); pg.screenshot(path=str(OUT / f"{name}_2_bets_staked.png"))
                before = pg.evaluate(COINS); pg.click("#bpGo"); pg.wait_for_function("__sbf.app.S.phase==='play'"); pg.wait_for_timeout(500)
                after_stake = pg.evaluate(COINS); slip = pg.evaluate("JSON.stringify(__sbf.bets.slip)")
                pg.evaluate("__sbf.press(0,'r',true);__sbf.press(0,'a',true)"); pg.wait_for_timeout(5000)
                pg.screenshot(path=str(OUT / f"{name}_3_fight_hud.png"))
                pg.evaluate("__sbf.bets.forceThrow('pouch')"); pg.wait_for_timeout(650)
                pg.screenshot(path=str(OUT / f"{name}_4_crowd_throw.png"))
                fav = pg.evaluate("__sbf.bets.favour.v")
                if LOSE: pg.evaluate("__sbf.app.S.heroes.forEach(h=>{h.hp=0;h.down=true;h.downT=0;h.revive=0})")
                else: pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()")
                pg.wait_for_selector("#end:not([hidden])", timeout=20000); pg.wait_for_timeout(1200)
                pg.screenshot(path=str(OUT / f"{name}_5_results_mid.png")); pg.wait_for_timeout(5500)
                pg.screenshot(path=str(OUT / f"{name}_6_results_done.png"))
                final = pg.evaluate(COINS); last = pg.evaluate("JSON.stringify(__sbf.bets.last&&{rows:__sbf.bets.last.rows.map(r=>[r.type,r.param,r.stake,r.mult,r.won,r.payout]),payout:__sbf.bets.last.payout,staked:__sbf.bets.last.staked,pouch:__sbf.bets.last.pouch,res:__sbf.bets.last.result})")
                print(f"{name}: wallet before={before} after_stake={after_stake} final={final} favour_at_throw={fav:.0f}\n  slip={slip}\n  settled={last}", flush=True)
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors: print("ERR", e)
    return 1 if errors else 0

if __name__ == "__main__": sys.exit(main())
