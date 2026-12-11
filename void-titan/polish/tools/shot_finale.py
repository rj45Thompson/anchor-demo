"""Frames and frame times of the boss-death finale (UC-SBF24): kill a boss, shoot the moment of death, +1 s, +2 s and the results.

    py void-titan/polish/tools/shot_finale.py OUT_PREFIX [W H] [boss] [touch] [noshot]    e.g. polish/out/finale 1280 640 champion
    py void-titan/polish/tools/shot_finale.py polish/out/finale 390 844 champion touch
Drives a real solo fight with real key presses (D = walk, F = light attack); the boss is set to 1 HP just before the last blow.
Reads numbers too: the gore level the game sees (getGore) vs the saved one, coins live, the pickup counter, the wallet delta, and the
requestAnimationFrame interval from the first dying frame to the results (median / p90 / worst, ms).
Exits 1 on a page error or a wrong number (boost not on while dying, not off after, saved level touched, wallet mismatch), 2 if the fight could not start.
Opens one headless browser and closes it at the end. Local static server only.
"""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
START = """async([boss])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(!m.pickBoss(A.S,boss))return 'pick failed';const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=99999;return 'ok'}"""
STATE = """async()=>{const g=await import('./goremeter.js');const A=__sbf.app,S=A.S,h=S.heroes[0],c=__sbfCoins;return {state:S.boss.state,phase:S.phase,st:Math.round(S.boss.st*100)/100,gore:g.getGore(),saved:g.getGoreSaved(),finale:g.isFinale(),
 coinsSim:S.coins.length,coinsDrawn:c.live(),cn:h.cn,pill:(document.querySelector('.cpill b')||{}).textContent,coarse:matchMedia('(pointer:coarse)').matches,lens:!!(__sbfLens&&__sbfLens.on),...(window.__finNoMeasure?{}:{lensM:__sbfLens.measure(null,__sbfFinBand)})}}"""
# the frame clock: every requestAnimationFrame interval. The finale window starts at the killing blow's frame (its sim step turns the boss to 'dying'
# after this callback has read the state), and stops before the results screenshot. 'idle' = the same fight just before the kill, the control.
RECORD = """()=>{window.__fin={all:[],slow:[],dying:[],idle:[],killed:false,last:performance.now(),stop:false};const f=t=>{const d=performance.now()-window.__fin.last;window.__fin.last=performance.now();
 const S=__sbf.app.S;window.__fin.all.push(d);if(d>40)window.__fin.slow.push([Math.round(d),S.boss.state,S.phase,Math.round(S.boss.st*100)/100]);if(window.__fin.killed&&S.phase==='play')window.__fin.dying.push(d);else if(S.phase==='play'&&!window.__fin.killed)window.__fin.idle.push(d);if(!window.__fin.stop)requestAnimationFrame(f)};requestAnimationFrame(f)}"""
def q(a, p): a = sorted(a); return round(a[min(len(a) - 1, int(len(a) * p))], 2) if a else None
def main():
    prefix = sys.argv[1]
    w = int(sys.argv[2]) if len(sys.argv) > 2 else 1280; h = int(sys.argv[3]) if len(sys.argv) > 3 else 640
    boss = sys.argv[4] if len(sys.argv) > 4 else "champion"
    touch = "touch" in sys.argv[5:]
    noshot = "noshot" in sys.argv[5:]   # frame-time pass: a screenshot stalls the page 200-300 ms, so measure without them
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, bad = [], []
    Path(prefix).parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            pg = br.new_page(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            pg.goto(url); pg.wait_for_function("window.__sbf&&__sbf.view", timeout=30000)
            pg.wait_for_function("window.__sbfWarm", timeout=90000)   # the boot-time shader warm-up of every boss model (view.js) is its own one-off cost, not the finale's
            r = pg.evaluate(START, [boss])
            if r != "ok": print("start:", r); sys.exit(2)
            pg.wait_for_timeout(5000)
            w0 = pg.evaluate("__sbf.wallet.get()")
            pg.evaluate("()=>{for(const b of document.querySelectorAll('button'))if(b.textContent.trim()==='SKIP')b.click()}")
            pg.evaluate("()=>{const S=__sbf.app.S;S.boss.state='idle';S.boss.next=999;S.boss.supT=999}")
            def shot(name):
                f = f"{prefix}_{name}_{w}x{h}.png"
                if not (noshot and name != '3_results'): pg.screenshot(path=f)
                s = pg.evaluate(STATE); print(f, json.dumps(s)); return s
            if noshot: pg.evaluate("window.__finNoMeasure=true")   # reading the lens back stalls the GPU: not in the frame-time pass
            pre = pg.evaluate(STATE); print("BEFORE", json.dumps(pre))
            if pre["finale"] or pre["gore"] != pre["saved"]: bad.append("boost on before the kill")
            pg.keyboard.down("d"); pg.wait_for_timeout(500); pg.keyboard.up("d")
            for i in range(6):
                pg.keyboard.press("f"); pg.wait_for_timeout(130)
                pg.evaluate("()=>{const S=__sbf.app.S;if(S.boss.state==='idle'){S.boss.next=999;S.boss.supT=999}}")
            pg.wait_for_timeout(1500)   # let the warm-up hitches pass before the clock starts
            pg.evaluate(RECORD)
            pg.wait_for_timeout(4200)   # the same length of an ordinary fight frame before the kill: the control for this machine's noise right now
            pg.evaluate("()=>{const S=__sbf.app.S;S.boss.hp=1;window.__fin.killed=true}")
            for i in range(10):
                pg.keyboard.press("f"); pg.wait_for_timeout(100)
                if pg.evaluate("()=>__sbf.app.S.boss.state==='dying'"): break
            # t0 = the first frame the page sees the boss dying
            pg.wait_for_function("()=>__sbf.app.S.boss.state==='dying'||__sbf.app.S.phase==='end'", timeout=5000)
            s0 = shot("0_death")
            if not (s0["state"] == "dying" and s0["finale"] and s0["gore"] == 1): bad.append("finale not on at death: " + json.dumps(s0))
            pg.wait_for_timeout(1000); s1 = shot("1_plus1s")
            pg.wait_for_timeout(1000); s2 = shot("2_plus2s")
            for s in (s0, s1, s2):
                if "lensM" in s and s["lensM"]["band"] is not None and s["lensM"]["band"] >= .15: bad.append("lens blood over the hero/coin band: %s" % s["lensM"])
            if s1["state"] == "dying" and not (s1["finale"] and s1["gore"] == 1): bad.append("finale off during the sequence (+1 s)")
            pg.wait_for_function("()=>__sbf.app.S.phase==='end'", timeout=20000); pg.wait_for_timeout(1800)
            pg.evaluate("()=>{window.__fin.stop=true}")   # the results screenshot stalls the page: the clock stops before it
            s3 = shot("3_results")
            if s3["finale"] or s3["gore"] != s3["saved"]: bad.append("boost still on at the results: " + json.dumps(s3))
            if s3["saved"] != pre["saved"]: bad.append("the saved gore level changed")
            ft = pg.evaluate("()=>{window.__fin.stop=true;return window.__fin}")
            res = pg.evaluate("()=>({cn:__sbf.app.S.heroes[0].cn,gold:__sbf.app.S.heroes[0].gold,wallet:__sbf.wallet.get(),xp:(document.querySelector('#endXp')||{}).textContent,swept:__sbfCoins.stats.swept,spawned:__sbfCoins.stats.spawned,liveMax:__sbfCoins.stats.liveMax})")
            res["delta"] = res["wallet"] - w0; print("RESULTS", json.dumps(res))
            if res["delta"] != res["cn"]: bad.append("wallet delta %s != picked up %s" % (res["delta"], res["cn"]))
            d, a = ft["dying"], ft["all"]
            print("FRAMES finale window (killing blow -> results): n=%d median %s ms  p90 %s  worst %s  (fps at median %s) | whole run: n=%d median %s worst %s" % (
                len(d), q(d, .5), q(d, .9), round(max(d), 2) if d else None, round(1000 / q(d, .5), 1) if d else None, len(a), q(a, .5), round(max(a), 2) if a else None))
            c = ft["idle"]; print("CONTROL same run, 4.2 s before the kill (boss idle): n=%d median %s ms  p90 %s  worst %s" % (len(c), q(c, .5), q(c, .9), round(max(c), 2) if c else None))
            print("SLOW frames (>40 ms): [ms, boss state, phase, boss.st]", ft["slow"][:12])
            print("viewport", w, h, "touch" if touch else "mouse", "coarse:", s0["coarse"], "spawned/liveMax:", res["spawned"], res["liveMax"])
        finally:
            br.close()
    print("errors:", errors[:3]); print("BAD:", bad)
    sys.exit(1 if errors or bad else 0)
main()
