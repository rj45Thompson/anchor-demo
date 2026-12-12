"""Does the low-HP card rim really pulse? (lowhp-rim-restarts)

    py void-titan/polish/tools/lowrim_probe.py OUT

Starts a live fight (Storm + 3 CPUs, Celestial Knight) at 1280x640 and 800x400 (touch) and holds the local hero at 11 %. It samples the
card's painted background colour in the page every 40 ms for 1.6 s, takes 10 crops of the card, then heals to full and checks the card
stops. Exits 1 unless the red channel swings by at least 30 levels at 11 % and the card is not .low at full HP. 2 if no fight, 3 on a
page error. One headless browser.
"""
import sys, io, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(1280, 640, False), (800, 400, True)]
START = """async()=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n==='Storm');
 const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],3);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');
 return m.pickBoss(A.S,'knight')?'ok':'pick failed'}"""
HOLD = """f=>{clearInterval(window.__hold);window.__hold=setInterval(()=>{const A=__sbf.app;for(const h of A.S.heroes)if(A.myIds.includes(h.id)){h.hp=Math.max(1,h.maxHp*f);h.inv=999}},30)}"""
SAMPLE = """async()=>{const out=[];for(let i=0;i<40;i++){const e=document.querySelector('#party .pf.me');const c=getComputedStyle(e);
 const s=c.backgroundImage==='none'?c.backgroundColor:c.backgroundImage;const m=s.match(/rgba?\\((\\d+)/);out.push(m?+m[1]:-1);await new Promise(r=>setTimeout(r,40))}return out}"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def redness(im):
    px = list(im.convert("RGB").getdata())
    return sum(r - (g + b) / 2 for r, g, b in px) / len(px)


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = serve(); errors = []; bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=60000)
                if pg.evaluate(START) != "ok": print("FAILED to start"); sys.exit(2)
                pg.wait_for_timeout(9000)
                pg.evaluate(HOLD, 0.11); pg.wait_for_timeout(500)
                reds = pg.evaluate(SAMPLE)
                box = pg.query_selector("#party .pf.me").bounding_box()
                clip = {k: box[k] for k in ("x", "y", "width", "height")}
                shots = []
                for i in range(10):
                    pg.wait_for_timeout(70 + 13 * i)
                    shots.append(Image.open(io.BytesIO(pg.screenshot(clip=clip))).convert("RGB"))
                shots.sort(key=redness)
                pair = Image.new("RGB", (shots[0].width * 2 + 8, shots[0].height), (255, 255, 255))
                pair.paste(shots[0], (0, 0)); pair.paste(shots[-1], (shots[0].width + 8, 0))
                pair.save(out / f"card_{w}x{h}.png")
                pg.evaluate(HOLD, 1.0); pg.wait_for_timeout(500)
                healed = pg.evaluate("!!document.querySelector('#party .pf.me.low')")
                swing = max(reds) - min(reds)
                ok = swing >= 30 and not healed
                bad += 0 if ok else 1
                print(f"{w}x{h}: rim red channel {min(reds)}..{max(reds)} (swing {swing}); crop redness {redness(shots[0]):.1f}..{redness(shots[-1]):.1f}; low at full HP {healed}  {'PASS' if ok else 'FAIL'}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    sys.exit(1 if bad else 0)


main()
