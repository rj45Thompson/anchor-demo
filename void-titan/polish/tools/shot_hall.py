"""pit-hall evidence: the COIN GAMES at the Pit's booth (coin flip, hi-lo, slots, with the game hall diorama and its bookie behind them) and THE TRAINER
at the Training Grounds (the yard and its coach behind it), with the wallet read back after each play. UC-SBF32 4 and 6 (polish/UC_LOBBY_MENUS.md).
    py void-titan/polish/tools/shot_hall.py [--lobby ws://127.0.0.1:PORT] [--only 800x400]   (UC-HUB: the hall is the hub's Pit; no server needed, never the production one)
Seeds a 400 coin purse, enters the lobby, walks to the Pit, opens COIN GAMES from its sheet, plays each game once and shoots it, closes them (back at the
Pit's door), then walks to the Training Grounds, opens THE TRAINER from its sheet and trains one level. Prints purse before/after each play and checks
purse_after = purse_before - wager + payout exactly. One headless Chromium. Fails on a page error or a wallet mismatch."""
import sys, json, threading, http.server, socketserver, functools
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); import hub_route as HR
GAME = Path(__file__).resolve().parents[2]; ROOT = GAME.parent
OUT = GAME / "polish" / "out" / "hall"; OUT.mkdir(parents=True, exist_ok=True)
ARG = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
LOBBY = ARG("--lobby"); ONLY = ARG("--only")
ASPECTS = {"1280x640": (1280, 640, False), "800x400": (800, 400, True)}
def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv
PROFILE = json.dumps({"v": 1, "level": 1, "xp": 0, "total": 0, "wins": 0, "fights": 0, "team": 0, "beaten": [], "coins": 400})
def main():
    from playwright.sync_api import sync_playwright
    # UC-HUB: the pit hall is the hub's Pit station and needs no server; --lobby is optional and must be a localhost one (never the production lobby)
    if LOBBY and not LOBBY.startswith("ws://127.0.0.1"): print("--lobby must be ws://127.0.0.1:<port>"); return 2
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html" + (f"?server={LOBBY}" if LOBBY else ""); errors = []; bad = 0
    coins = lambda pg: pg.evaluate("__sbf.wallet.get()")
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for name, (w, h, touch) in ASPECTS.items():
                if ONLY and name != ONLY: continue
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch); pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300])); pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
                pg.add_init_script(f"localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_name','Hallgoer');localStorage.setItem('brp-learn','{{\"tut\":1,\"mob\":1}}');localStorage.setItem('brp-profile','{PROFILE}')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(1500)
                HR.station(pg, "pit", touch); pg.click("#bPitGames"); pg.wait_for_selector("#hall:not([hidden])")   # UC-SBF32 4: the booth's sheet opens the coin games
                pg.wait_for_function("window.__sbfHall3d&&__sbfHall3d.open&&__sbfHall3d.probe()&&__sbfHall3d.probe().settled", timeout=30000); pg.wait_for_timeout(500)
                if "TRAIN" in pg.inner_text("#hall .hltabs"): print(name, "the coin games still carry the trainer"); bad += 1
                pg.screenshot(path=str(OUT / f"{name}_1_flip.png"))
                def play(sel, label, wait=1500):
                    nonlocal bad
                    before = coins(pg); pg.click(sel); pg.wait_for_timeout(wait)
                    last = json.loads(pg.evaluate("document.querySelector('#hall').dataset.last")); after = coins(pg)
                    okk = after == before - last["wager"] + last["payout"] and last["purse"] == after
                    bad += 0 if okk else 1
                    print(f"{name} {label}: purse {before} -> {after} (wager {last['wager']}, payout {last['payout']}) {'ok' if okk else 'MISMATCH'}", flush=True)
                pg.click("#hall [data-a=wp]"); pg.click("#hall [data-a=wp]"); play("#hall [data-a=heads]", "coin flip", 1300); pg.screenshot(path=str(OUT / f"{name}_2_flip_result.png"))
                pg.click("#hall [data-k=hilo]"); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT / f"{name}_3_hilo.png"))
                play("#hall [data-a=hi]:not([disabled]), #hall [data-a=lo]:not([disabled])", "hi-lo", 900); pg.screenshot(path=str(OUT / f"{name}_4_hilo_result.png"))
                pg.click("#hall [data-k=slots]"); pg.wait_for_timeout(300); play("#hall [data-a=spin]", "slots", 2400); pg.screenshot(path=str(OUT / f"{name}_5_slots.png"))
                pg.keyboard.press("Escape"); pg.wait_for_function("document.querySelector('#hall').hidden&&!__sbfHub.anim&&__sbfHub.near==='pit'", timeout=8000)   # closing walks back out of the booth
                HR.station(pg, "training", touch); pg.click("#bTrainer"); pg.wait_for_selector("#hall:not([hidden])")   # UC-SBF32 6: the trainer lives at the Training Grounds
                pg.wait_for_function("window.__sbfTrainer3d&&__sbfTrainer3d.open&&__sbfTrainer3d.probe()&&__sbfTrainer3d.probe().settled", timeout=30000); pg.wait_for_timeout(500)
                pg.screenshot(path=str(OUT / f"{name}_6_trainer.png"))
                before = coins(pg); lv0 = pg.evaluate("__sbf.save.data.profile.level")
                if pg.evaluate("!document.querySelector('#hall [data-a=train]').disabled"):
                    pg.click("#hall [data-a=train]"); pg.wait_for_timeout(500); after = coins(pg); lv1 = pg.evaluate("__sbf.save.data.profile.level")
                    okk = lv1 == lv0 + 1 and before - after == 180; bad += 0 if okk else 1
                    print(f"{name} trainer: level {lv0} -> {lv1}, purse {before} -> {after} {'ok' if okk else 'MISMATCH'}", flush=True)
                else: print(f"{name} trainer: closed (purse {before}): " + pg.evaluate("document.querySelector('#hall .hln').textContent")); bad += 1
                pg.screenshot(path=str(OUT / f"{name}_7_trained.png")); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
                if pg.evaluate("!document.querySelector('#hall').hidden") or pg.evaluate("document.querySelector('#lobby').hidden"): print(name, "Escape did not close only the trainer"); bad += 1
                pg.wait_for_function("!__sbfHub.anim", timeout=5000)
                if pg.evaluate("__sbfHub.near") != "training": print(name, "closing the trainer did not walk out of the Training Grounds"); bad += 1
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors: print("ERR", e)
    return 1 if errors or bad else 0
if __name__ == "__main__": sys.exit(main())
