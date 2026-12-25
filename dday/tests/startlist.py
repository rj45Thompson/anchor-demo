"""Everything that happens before START, on the live page with an empty cache: each file with its size and when it came, the game's own steps, and the costliest warm-up pieces.
py -3 dday/tests/startlist.py [URL] [pc|phone|both] [tries 2]   (needs a turn; a quiet computer)"""
import sys, statistics
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'https://rj45thompson.github.io/anchor-demo/dday/'; FORM = sys.argv[2] if len(sys.argv) > 2 else 'both'; N = int(sys.argv[3]) if len(sys.argv) > 3 else 2
with sync_playwright() as p:
    for form, W, H in (('pc', 1280, 720), ('phone', 390, 844)):
        if FORM not in (form, 'both'): continue
        for i in range(N):
            # a new browser each time: nothing kept, not even built shaders
            b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
            c = b.new_context(viewport={'width': W, 'height': H}, has_touch=form == 'phone', is_mobile=form == 'phone'); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); d = c.new_cdp_session(g); d.send('Network.enable')
            req, files, t0 = {}, [], []
            def sent(e): t0 or t0.append(e['timestamp']); req[e['requestId']] = (e['request']['url'], e['timestamp'])
            def done(e):
                u, s = req.get(e['requestId'], ('?', e['timestamp'])); files.append((s - t0[0], e['timestamp'] - t0[0], e['encodedDataLength'] / 1024, u.split('?')[0].replace('https://', '').split('/dday/')[-1]))
            d.on('Network.requestWillBeSent', sent); d.on('Network.loadingFinished', done)
            g.goto(URL, wait_until='commit'); g.wait_for_function("performance.getEntriesByName('dday ready').length", timeout=120000)
            marks = g.evaluate("performance.getEntriesByType('mark').filter(m => m.name.startsWith('dday ')).map(m => [m.name.slice(5), m.startTime / 1000])"); ready = dict(map(tuple, marks))['ready']; parts = g.evaluate('window.__warmParts || []'); warm = g.evaluate('window.__warmMs')
            before = [f for f in files if f[1] <= ready]
            print(f'=== {form} try {i + 1}: START after {ready:.1f} s | {len(before)} files, {sum(f[2] for f in before) / 1024:.1f} MB before it | warm-up {warm / 1000:.1f} s'); was = 0
            for n, t in sorted(marks, key=lambda m: m[1]):
                if t <= ready: print(f'  step {t:5.1f} s  (+{t - was:4.1f})  {n}'); was = t
            if i == N - 1:
                for s, e, k, u in sorted(before, key=lambda f: -f[2])[:28]: print(f'  file {k:7.0f} KB  from {s:4.1f} to {e:4.1f} s  {u}')
                print('  the last files to come in:', ', '.join(f'{u} {e:.1f}' for s, e, k, u in sorted(before, key=lambda f: -f[1])[:6]))
                for ms, what in sorted(parts, reverse=True)[:10]: print(f'  warm-up {ms} ms  {what[:110]}')
            sys.stdout.flush(); b.close()
