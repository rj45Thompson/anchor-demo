"""Where the seconds before START go, from the game's own time marks: a slowed computer and a slowed line, the pieces side by side.
py -3 dday/tests/loadsteps.py [cpu slowdown 4] [Mbps 4, 0 = no limit] [tries 2]   (a quiet computer)"""
import sys, functools, http.server, threading, pathlib, statistics
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; arg = lambda i, d: float(sys.argv[i]) if len(sys.argv) > i else d; CPU, NET, N = arg(1, 4), arg(2, 4), int(arg(3, 2))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
rows, work = {}, {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    for cpu, net in ((1, 0), (CPU, 0), (CPU, NET)):
        for i in range(N):
            c = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); c.add_init_script("localStorage['dday-18'] = '1'; localStorage['dday-seen-reel'] = '1'; localStorage['dday-seen-load'] = '1'")
            g = c.new_page(); d = c.new_cdp_session(g); d.send('Emulation.setCPUThrottlingRate', {'rate': cpu}); d.send('Network.enable')
            if net: d.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 60, 'downloadThroughput': net * 125000, 'uploadThroughput': net * 125000})
            g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/', wait_until='commit'); g.wait_for_function("performance.getEntriesByName('dday ready').length", timeout=240000)
            for n, s in g.evaluate("performance.getEntriesByType('mark').filter(m => m.name.startsWith('dday ')).map(m => [m.name.slice(5), m.startTime / 1000])"): rows.setdefault((cpu, net), {}).setdefault(n, []).append(s)
            for n, s in g.evaluate("performance.getEntriesByType('measure').filter(m => m.name.startsWith('dday work on ')).map(m => [m.name.slice(13), m.duration / 1000])"): work.setdefault((cpu, net), {}).setdefault(n, []).append(s)
            c.close(); print(f'computer {cpu:g}x slower, line {net or "unlimited"}:', ' | '.join(f'{n} {v[-1]:.1f}' for n, v in sorted(rows[cpu, net].items(), key=lambda q: q[1][-1])), '| own work on aeroplanes', round(sum(v[-1] for v in work[cpu, net].values()), 1), flush=True)
    b.close()
for k, r in rows.items():
    print(f'--- computer {k[0]:g}x slower, line {k[1] or "unlimited"} Mbps: seconds from opening the page (middle of {N}), and since the line before'); was = 0
    for n, v in sorted(r.items(), key=lambda q: statistics.median(q[1])): t = statistics.median(v); print(f'{t:7.1f} {t - was:6.1f}  {n}'); was = t
    w = {n: statistics.median(v) for n, v in work[k].items()}; print(f'   our own work on the aeroplanes: {sum(w.values()):.1f} s,', ', '.join(f'{n} {s:.1f}' for n, s in sorted(w.items(), key=lambda q: -q[1])[:6]))
