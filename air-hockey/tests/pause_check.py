# py -3 air-hockey/tests/pause_check.py : a hidden tab pauses the match (CPU opponent stops too), coming back resumes it
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from _common import *
from playwright.sync_api import sync_playwright
srv, port = serve(); BASE = f'http://127.0.0.1:{port}/air-hockey/index.html'
fails = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); p = c.new_page(); errs = []
    p.on('pageerror', lambda e: errs.append(str(e)[:200]))
    p.goto(f'{BASE}?cpu=1'); p.wait_for_function('window.__ahReady', timeout=30000)
    p.evaluate("window.__ah.startMatch('one')"); p.wait_for_timeout(2500)
    snap = "(() => { const S = window.__ah.S; return JSON.stringify(S.pucks.map(q => [q.x.toFixed(2), q.y.toFixed(2)]).concat([S.paddles ? S.paddles.map(q => [q.x.toFixed(2), q.y.toFixed(2)]) : []])); })()"
    moving = p.evaluate(snap); p.wait_for_timeout(400); moving2 = p.evaluate(snap)
    print('running: state changes', moving != moving2)
    p.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))")
    p.wait_for_timeout(300); a = p.evaluate(snap); p.wait_for_timeout(1500); a2 = p.evaluate(snap)
    held = a == a2; print('hidden: state holds still for 1.5 s (CPU too)', held)
    if not held: fails.append('state moved while hidden')
    p.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'))")
    p.wait_for_timeout(1200); r = p.evaluate(snap); res = r != a2; print('visible again: match runs again', res)
    if not res: fails.append('match did not resume')
    print('page errors', errs); b.close()
print('ALL PASS' if not fails and not errs else 'FAIL ' + str(fails + errs))
