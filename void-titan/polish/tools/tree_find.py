import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
JS = sys.argv[1]; q = sys.argv[2] if len(sys.argv) > 2 else ""
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *x): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = br.new_page(viewport={"width": 1280, "height": 720})
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html{q}"); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfWarm", timeout=90000)
    print(pg.evaluate(JS)); br.close(); srv.shutdown()
