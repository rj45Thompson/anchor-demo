"""Frame cost of the coins (1a): median frame time over a few seconds with 0 coins and with 300, in the same fight, vsync off.

    py void-titan/polish/tools/coins_perf.py [W H] [seconds] [rounds]
The 300 coins are fed to the view as spawn events (the same numbers the sim sends), so the cost is the draw + the per-frame physics and
instance upload. Also prints coins3d's own per-frame time. One headless browser, closed at the end.
"""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
START = """async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');
 if(!m.pickBoss(A.S,'champion'))return 'pick failed';const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=99999;return 'ok'}"""
# sample rAF deltas for `ms` ms; coins: 0 or n resting-then-falling coins spread over the walkway and the platforms
SAMPLE = """async([ms,n])=>{const C=__sbfCoins;C.clear();if(n){const f=[];for(let i=0;i<n;i++)f.push(1000+i,-10+20*((i*0.618)%1),3+(i%9),((i*7)%11-5)*.8,2+(i%5),1);C.event(['cs',1,f])}
 await new Promise(r=>setTimeout(r,1200));const d=[];let t0=performance.now(),last=t0;const cf=[];C.stats.frameMs=0;
 await new Promise(res=>{const tick=now=>{d.push(now-last);last=now;cf.push(C.stats.frameMs);if(now-t0<ms)requestAnimationFrame(tick);else res()};requestAnimationFrame(tick)});
 d.shift();const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]};return {n,live:C.live(),frames:d.length,median:med(d),mean:d.reduce((a,b)=>a+b,0)/d.length,coinFrameMedian:med(cf)}}"""
def main():
    w = int(sys.argv[1]) if len(sys.argv) > 1 else 1280; h = int(sys.argv[2]) if len(sys.argv) > 2 else 640
    secs = float(sys.argv[3]) if len(sys.argv) > 3 else 4; rounds = int(sys.argv[4]) if len(sys.argv) > 4 else 3
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"])
        try:
            pg = br.new_page(viewport={"width": w, "height": h})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            pg.goto(url); pg.wait_for_function("window.__sbf&&__sbf.view", timeout=30000)
            if pg.evaluate(START) != "ok": print("start failed"); sys.exit(2)
            pg.wait_for_timeout(5000)
            pg.evaluate("()=>{const S=__sbf.app.S;S.boss.state='idle';S.boss.next=999;S.boss.supT=999}")
            res = {0: [], 300: []}
            for r in range(rounds):
                for n in (0, 300, 0, 300):
                    res[n].append(pg.evaluate(SAMPLE, [int(secs * 1000), n]))
            for n in (0, 300):
                ms = sorted(x["median"] for x in res[n]); cf = sorted(x["coinFrameMedian"] for x in res[n])
                print(f"{n:>3} coins: frame median {ms[len(ms)//2]:.2f} ms over {len(ms)} runs ({[round(x['median'],2) for x in res[n]]}), live {res[n][-1]['live']}, coins3d frame {cf[len(cf)//2]:.3f} ms")
        finally:
            br.close()
    print("errors:", errors[:3]); sys.exit(1 if errors else 0)
main()
