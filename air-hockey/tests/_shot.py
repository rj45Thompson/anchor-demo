import sys; sys.path.insert(0, __import__('os').path.dirname(__file__))
from _common import *
from playwright.sync_api import sync_playwright
w, h, q, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]; wait = float(sys.argv[5]) if len(sys.argv) > 5 else 3
srv, port = serve(); errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=ARGS)
    c = b.new_context(viewport={'width': w, 'height': h}); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('C:' + m.text) if m.type in ('error', 'warning') else None)
    pg.goto(f'http://127.0.0.1:{port}/air-hockey/index.html?{q}')
    try: pg.wait_for_function('window.__ahReady', timeout=20000)
    except Exception as e: print('NOT READY')
    pg.wait_for_timeout(int(wait * 1000)); pg.screenshot(path=out); b.close()
print('errors:', errs[:8])
