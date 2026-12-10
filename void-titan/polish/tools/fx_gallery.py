"""Contact sheet of the pack effects (UC-SBF11): on the title screen, play N effects in a grid in front of the camera and save a frame.

    py void-titan/polish/tools/fx_gallery.py <out.png> <delay_s> <effect id> [...]

One headless browser. Exits 1 on any page error, 2 when an id is not in fx/fx.json.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


def main():
    out, delay, ids = sys.argv[1], float(sys.argv[2]), sys.argv[3:]

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?s=" + __import__("os").environ.get("FXS", "2.2"))
            pg.wait_for_function("window.__sbfFx&&__sbfFx.doc", timeout=30000)
            pg.add_style_tag(content="#title,#select,.hud{display:none!important}")
            bad = pg.evaluate("""(ids)=>{const F=__sbfFx;F.timeScale=0;const bad=ids.filter(i=>!F.doc.effects[i]);if(bad.length)return bad;const n=ids.length,cols=Math.min(n,5),S=+(new URLSearchParams(location.search).get('s')||2.2);
              ids.forEach((id,i)=>{const c=i%cols,r=Math.floor(i/cols);F.spawn(id,(c-(cols-1)/2)*3.2,8.5-r*4.2,6,{scale:S})});return []}""", ids)
            if bad:
                print("NOT IN fx.json:", bad); sys.exit(2)
            pg.evaluate("(d)=>{const F=__sbfFx;F.timeScale=0;for(let t=0;t<d;t+=1/60)F.step(1/60)}", delay)
            pg.wait_for_timeout(300)
            Path(out).parent.mkdir(parents=True, exist_ok=True)
            pg.screenshot(path=out); print(out)
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
