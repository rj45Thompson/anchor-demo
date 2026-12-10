"""Line-up of every hero portrait in one image (UC-SBF10 step 3 evidence).   py void-titan/polish/tools/lineup.py <out.png>"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = br.new_page(viewport={"width": 1320, "height": 560})
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
    n = pg.evaluate("""async()=>{const R=__sbf.ROSTER,urls=await Promise.all(R.map((_,i)=>__sbf.view.heroPortrait(i)));
      const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:99999;background:#1b1530;display:grid;grid-template-columns:repeat(11,1fr);gap:6px;padding:10px';
      R.forEach((r,i)=>{const c=document.createElement('div');c.style.cssText='background:#2a2245;border-radius:8px;text-align:center;font:700 13px sans-serif;color:'+r.col;
        c.innerHTML=`<img src="${urls[i]}" style="width:100%;aspect-ratio:1"><div style="padding:2px 0 6px">${r.n}${r.lock?' 🔒':''}</div>`;d.appendChild(c)});document.body.appendChild(d);return R.length}""")
    pg.wait_for_timeout(800); pg.screenshot(path=sys.argv[1]); br.close()
srv.shutdown(); print(sys.argv[1], n)
