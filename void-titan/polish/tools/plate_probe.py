"""Do damage numbers read through the boss tell plate? (numbers-through-plate)

    py void-titan/polish/tools/plate_probe.py OUT

A fight held still at 1280x640, 920x1000 and 800x400 (touch), a real tell banner on #warn, then the same frame without and with big
white damage numbers placed behind the plate. Bleed = how far the numbers move the pixels inside the banner's text lines (95th
percentile of the luminance change). Exits 1 if any size bleeds more than 24 levels, 2 if the fight or banner could not start, 3 on a
page error. One headless browser.
"""
import sys, io, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(1280, 640, False), (920, 1000, False), (800, 400, True)]
LIMIT = 24
START = """async()=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n==='Storm');const A=__sbf.app;A.role='local';A.mode='solo';
 __sbf.startLocal([ch],3);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');return m.pickBoss(A.S,'knight')?'ok':'pick failed'}"""
BANNER = """()=>{__sbf.app.paused=true;const w=document.getElementById('warn');w.innerHTML='DEVOUR<small>it drains you to heal - jump out of the pull</small>';
 w.style.transition='none';w.style.opacity='1';for(const e of document.querySelectorAll('.dmg,#warn2,#tutor'))e.style.visibility='hidden';
 const r=document.createRange();r.selectNodeContents(w);return [...r.getClientRects()].map(q=>[q.left,q.top,q.right,q.bottom])}"""
NUMBERS = """()=>{const q=document.getElementById('warn').getBoundingClientRect();for(let i=0;i<8;i++){const d=document.createElement('div');d.className='dmg probe';
 d.textContent=['210','150','CRITICAL!','70','100','40','210','150'][i];d.style.cssText=`left:${q.left+q.width*(i+.5)/8}px;top:${q.top+q.height*(i%2?.68:.34)}px;font-size:26px`;
 document.body.appendChild(d)}return 1}"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def bleed(a, b, rects):
    d = ImageChops.difference(a.convert("L"), b.convert("L")); v = []
    for l, t, r, bt in rects:
        v += list(d.crop((int(l), int(t), int(r), int(bt))).getdata())
    v.sort()
    return v[int(len(v) * .95)] if v else -1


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
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                res = pg.evaluate(START)
                if res != "ok": print("FAILED", res); sys.exit(2)
                pg.wait_for_timeout(9000)   # past the intro
                rects = pg.evaluate(BANNER); pg.wait_for_timeout(1500)
                plain = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
                pg.evaluate(NUMBERS); pg.wait_for_timeout(700)
                over = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
                box = pg.evaluate("(()=>{const q=document.getElementById('warn').getBoundingClientRect();return [q.left,q.top,q.right,q.bottom]})()")
                over.crop(tuple(int(x) for x in box)).save(out / f"plate_{w}x{h}.png")
                b = bleed(plain, over, rects)
                if b < 0: print("FAILED: banner has no text"); sys.exit(2)
                bad += b > LIMIT
                print(f"{w}x{h}: numbers move the banner text area by {b} levels (limit {LIMIT})  {'PASS' if b <= LIMIT else 'FAIL'}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    sys.exit(1 if bad else 0)


main()
