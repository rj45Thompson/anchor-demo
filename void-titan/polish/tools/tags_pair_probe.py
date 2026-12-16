"""ally-tags-stack-in-fight: two allies on one spot wear their plates side by side on one line, and the plates do not swap while the two jitter.

    py void-titan/polish/tools/tags_pair_probe.py OUT.png  -> exit 1 if stacked, overlapping, swapping or a page error
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
START = """async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';const R=Math.random;Math.random=()=>0;__sbf.startLocal([0],2);Math.random=R;await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');if(!m.pickBoss(A.S,'knight'))return 'pick failed';return 'ok'}"""
PIN = """()=>{window.__gap=0;window.__jit=0;let k=0;setInterval(()=>{const S=__sbf.app.S,H=S.heroes;if(!H||H.length<3)return;S.boss.next=999;k++;const j=window.__jit?(Math.floor(k/6)%2?.08:-.08):0;
 [[11,0],[-9.5-window.__gap/2+j,0],[-9.5+window.__gap/2-j,0]].forEach((p,i)=>{const h=H[i];h.x=p[0];h.y=p[1];h.vx=0;h.vy=0;h.hp=h.maxHp;h.inv=999})},8)}"""
MEAS = "[...document.querySelectorAll('.tag.cpu')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {n:e.textContent,x0:r.left,y0:r.top,x1:r.right,y1:r.bottom}})"
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
out = sys.argv[1]; bad = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        ctx = br.new_context(viewport={"width": 1280, "height": 640})
        ctx.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        pg = ctx.new_page(); pg.on("pageerror", lambda e: bad.append("pageerror " + str(e)))
        pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"); pg.wait_for_function("window.__sbf&&__sbf.view", timeout=60000)
        r = pg.evaluate(START)
        if r != "ok": print(r); sys.exit(2)
        pg.evaluate(PIN)
        pg.wait_for_function("__sbf.app.S.phase==='play'", timeout=40000); pg.wait_for_timeout(5000)
        t = pg.evaluate(MEAS); print("together", [(a["n"], round(a["x0"]), round(a["y0"]), round(a["x1"]), round(a["y1"])) for a in t])
        if len(t) != 2: bad.append("expected 2 ally plates, saw %d" % len(t))
        else:
            a, b = t
            if abs(a["y0"] - b["y0"]) > 4: bad.append("stacked: dy %.0f" % abs(a["y0"] - b["y0"]))
            if min(a["x1"], b["x1"]) > max(a["x0"], b["x0"]) and min(a["y1"], b["y1"]) > max(a["y0"], b["y0"]): bad.append("overlapping")
            cx, cy = (min(a["x0"], b["x0"]) + max(a["x1"], b["x1"])) / 2, min(a["y0"], b["y0"])
            pg.screenshot(path=out, clip={"x": max(0, min(960, cx - 160)), "y": max(0, min(400, cy - 40)), "width": 320, "height": 240})
            pg.evaluate("window.__jit=1"); last = None; swaps = 0
            for _ in range(30):
                pg.wait_for_timeout(70)
                s = [x["n"] for x in sorted(pg.evaluate(MEAS), key=lambda x: (round(x["x0"]), x["y0"]))]
                if last and s != last: swaps += 1
                last = s
            print("order changes while jittering:", swaps)
            if swaps > 1: bad.append("plates swapped %d times" % swaps)
        pg.evaluate("window.__jit=0;window.__gap=7"); pg.wait_for_timeout(1500)
        t = pg.evaluate(MEAS); print("apart", [(a["n"], round(a["x0"]), round(a["y0"]), round(a["x1"]), round(a["y1"])) for a in t])
    finally:
        br.close()
print("FAIL " + "; ".join(bad) if bad else "PASS"); sys.exit(1 if bad else 0)