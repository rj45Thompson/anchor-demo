"""Frames of the coins (RJ 12-10): spill from hits, the boss-kill shower mid-air, settled coins, a pickup with +N and the counter bump.

    py void-titan/polish/tools/shot_coins.py OUT_PREFIX [W H] [boss]     e.g. polish/out/coins 1280 640 champion
Drives a real solo fight with real key presses (F = light attack, A/D = walk). One headless browser, closed at the end.
Exits 1 on a page error, 2 if the fight could not start. Reads numbers too: coins live, gold, counter.
"""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
START = """async([boss])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(!m.pickBoss(A.S,boss))return 'pick failed';const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=99999;return 'ok'}"""
STATE = """()=>{const A=__sbf.app,S=A.S,h=S.heroes[0],c=__sbfCoins;return {live:S.coins.length,viewLive:c.live(),gold:Math.round(h.gold*10)/10,cn:h.cn,hx:Math.round(h.x*10)/10,phase:S.phase,bhp:S.boss.hp,stats:c.stats,pill:(document.querySelector('.cpill b')||{}).textContent}}"""
def main():
    prefix = sys.argv[1]
    w = int(sys.argv[2]) if len(sys.argv) > 2 else 1280; h = int(sys.argv[3]) if len(sys.argv) > 3 else 640
    boss = sys.argv[4] if len(sys.argv) > 4 else "champion"
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    Path(prefix).parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            pg = br.new_page(viewport={"width": w, "height": h}, has_touch=h < 500)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            pg.goto(url); pg.wait_for_function("window.__sbf&&__sbf.view", timeout=30000)
            r = pg.evaluate(START, [boss])
            if r != "ok": print("start:", r); sys.exit(2)
            pg.wait_for_timeout(5000)
            w0 = pg.evaluate("__sbf.wallet.get()")   # the wallet at fight start (the pit's one-time starter purse is already in it)
            pg.evaluate("()=>{for(const b of document.querySelectorAll('button'))if(b.textContent.trim()==='SKIP')b.click()}")   # the tutorial card
            pg.evaluate("()=>{const S=__sbf.app.S;S.boss.state='idle';S.boss.next=999;S.boss.supT=999}")
            def shot(name, clip=None):
                f = f"{prefix}_{name}_{w}.png"; pg.screenshot(path=f); print(f, json.dumps(pg.evaluate(STATE)))
            # hits: walk to the boss's reach and swing
            pg.keyboard.down("d"); pg.wait_for_timeout(500); pg.keyboard.up("d")
            for i in range(14):
                pg.keyboard.press("f"); pg.wait_for_timeout(130)
                pg.evaluate("()=>{const S=__sbf.app.S;if(S.boss.state==='idle'){S.boss.next=999;S.boss.supT=999}}")
            shot("hits")
            pg.wait_for_timeout(1500); shot("hits_settled")
            # the kill
            pg.evaluate("()=>{const S=__sbf.app.S;S.boss.hp=1}")
            for i in range(6):
                pg.keyboard.press("f"); pg.wait_for_timeout(120)
            pg.wait_for_timeout(250); shot("kill_air")
            pg.wait_for_timeout(500); shot("kill_air2")
            pg.wait_for_timeout(2500); shot("kill_settled")
            # walk through the settled coins; shoot the moment the counter bumps
            got = False
            for d, n in (("a", 14), ("d", 14)):
                pg.keyboard.down(d)
                for i in range(n):
                    pg.wait_for_timeout(70)
                    if not got and pg.evaluate("()=>!!document.querySelector('.cpill.bump')&&getComputedStyle(document.querySelector('.cplus')).display!=='none'"):
                        shot("pickup"); got = True
                pg.keyboard.up(d)
            if not got: print("NO PICKUP FRAME")
            # results: the fight's picked-up coins are added to the saved wallet total, exactly
            pg.wait_for_function("()=>__sbf.app.S.phase==='end'", timeout=20000); pg.wait_for_timeout(1500)
            r = pg.evaluate("()=>({cn:__sbf.app.S.heroes[0].cn,xp:document.querySelector('#endXp').textContent,wallet:__sbf.wallet.get(),swept:__sbfCoins.stats.swept})")
            r["delta"] = r["wallet"] - w0; print("RESULTS", json.dumps(r))
            if r["delta"] != r["cn"]: print("MISMATCH wallet delta vs picked up"); errors.append("wallet mismatch")
            pg.screenshot(path=f"{prefix}_results_{w}.png")
        finally:
            br.close()
    print("errors:", errors[:3]); sys.exit(1 if errors else 0)
main()
