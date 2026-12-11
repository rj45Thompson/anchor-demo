"""First-open hitch check for the shop-family backdrops (UC-SBF23): after a scene's models arrive and its shaders are warmed, the frames that follow
must not carry a compile stall. Prints the worst rAF gap over the 90 frames right after `ready` (while the page's own warm-up still runs) and over the 90 after a hide/show once the page is warm.
    py void-titan/polish/tools/scenes_warm.py [hall bets trainer]       exit 1 if a reopen gap exceeds 50 ms or a page error occurs"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
API = {"hall": "__sbfHall3d", "bets": "__sbfBets3d", "trainer": "__sbfTrainer3d"}
names = [a for a in sys.argv[1:] if a in API] or list(API)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
bad = False; errs = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for sc in names:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
            pg.goto(base + "?scene=" + sc)
            r = pg.evaluate("""async(api)=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));
              while(!window[api]||!window[api].ready)await sleep(20);await window[api].ready;
              const gaps=async()=>{const g=[];let last=performance.now();await new Promise(res=>{let k=0;const f=()=>{const t=performance.now();g.push(t-last);last=t;if(++k<90)requestAnimationFrame(f);else res()};requestAnimationFrame(f)});return Math.max(...g)};
              const first=await gaps();                                     // right after the models arrive (the page's own boss warm-up is still running here)
              while(!globalThis.__sbfWarm)await sleep(100);await sleep(1500);
              const s=window[api],el=document.getElementById('devScene');s.hide();await sleep(600);await s.show(el,{boss:new URLSearchParams(location.search).get('boss')||'knight'});
              const reopen=await gaps();return {first90_max:first,reopen90_max:reopen}}""", API[sc])
            print(sc, json.dumps({k: round(v, 1) for k, v in r.items()})); bad |= r["reopen90_max"] > 50
            pg.close()
    finally:
        br.close()
print("errors:", errs); sys.exit(1 if (bad or errs) else 0)
