import sys; sys.path.insert(0, __import__('os').path.dirname(__file__))
from _common import *
from playwright.sync_api import sync_playwright
w, h, q, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]
srv, port = serve(); errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=ARGS)
    c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/air-hockey/index.html?{q}')
    pg.wait_for_function('window.__ahReady', timeout=30000); pg.wait_for_timeout(500); pg.screenshot(path=out.replace('.png', '-cover.png'))
    pg.evaluate("window.__ah.start('one')"); pg.wait_for_timeout(2500); pg.screenshot(path=out); b.close()
print('errors:', errs[:8])
