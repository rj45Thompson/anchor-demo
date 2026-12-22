import sys; sys.path.insert(0, __import__('os').path.dirname(__file__))
from _common import *
from playwright.sync_api import sync_playwright
srv, port = serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=ARGS); pg = b.new_page(viewport={'width': 412, 'height': 915})
    pg.goto(f'http://127.0.0.1:{port}/air-hockey/index.html?seed=3&mute=1'); pg.wait_for_function('window.__ahReady')
    pg.evaluate("window.__ah.start('camera'); window.__ah.fast(6)"); pg.wait_for_timeout(600); pg.screenshot(path=sys.argv[1]); b.close()
