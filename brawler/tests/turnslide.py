# Planted-foot speed in the 0.5 s around each turn-while-running of ?demo=turnrun vs the straight runs. Numbers only.
#   py -3 brawler/tests/turnslide.py
import http.server, functools, os, socket, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_context(viewport={'width': 844, 'height': 390}).new_page()
    page.goto(f'http://127.0.0.1:{PORT}/brawler/?demo=turnrun&intro=0' + os.environ.get('Q', '')); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=120000)
    page.evaluate("""() => { window.__r = []; const V = __suds.view.cam.position.constructor, L = new V(), R = new V();
      (function t() { const g = __suds.g, p = g.players[0], q = __suds.view.puppets.get(p.id); if (q) { const B = q.actor.bones; B.LeftFoot.getWorldPosition(L); B.RightFoot.getWorldPosition(R); window.__r.push([performance.now() / 1000, L.x, L.y, L.z, R.x, R.y, R.z, p.x, p.z, p.vx || 0, p.vz || 0, p.face]); } requestAnimationFrame(t); })(); }""")
    page.wait_for_timeout(26000); r = page.evaluate('() => window.__r'); b.close()
# turn frames: where the sign of the body's travel along x flips
sp = []
for a, c in zip(r, r[1:]):
    dt = c[0] - a[0]
    if dt <= 0: continue
    lowL = min(a[2], c[2]) < min(a[5], c[5]); i = (1, 3) if lowL else (4, 6)
    body = abs(c[7]-a[7])/dt
    sp.append((c[0], ((c[i[0]] - a[i[0]]) ** 2 + (c[i[1]] - a[i[1]]) ** 2) ** .5 / dt, min(a[2], c[2], a[5], c[5]), c[7], body, abs(min(a[2],c[2])-min(a[5],c[5]))))
ys = sorted(x[2] for x in sp); ymin = ys[len(ys)//10]; print('frames', len(sp), 'ground y', round(ymin,3), 'median low-foot y', round(ys[len(ys)//2],3))
turns = [r[k][0] for k in range(1, len(r)) if (r[k][7] - r[k-1][7]) * (r[k-1][7] - r[k-2][7] if k > 1 else 1) < 0 and abs(r[k][7] - r[k-1][7]) < 1]
print('turn times', [round(t, 2) for t in turns][:20])
def planted(sel): v = sorted(s[1] for s in sel if s[2] <= ymin + 0.03 and s[5] > 0.04); return (v[len(v) // 2], len(v)) if v else (0, 0)   # the MEDIAN: single foot-swap spikes do not count
near = [s for s in sp if any(abs(s[0] - t) < 0.4 for t in turns)]; far = [s for s in sp if not any(abs(s[0] - t) < 0.4 for t in turns)]
print('median body speed', round(sorted(x[4] for x in sp)[len(sp)//2],2)); print('planted foot MEDIAN u/s: around turns %.2f (%d frames), straight runs %.2f (%d frames)' % (*planted(near), *planted(far)))
for t in turns[:8]:
    w = [s for s in sp if abs(s[0] - t) < 0.4 and s[2] <= ymin + 0.03 and s[5] > 0.04]
    print('  turn at %.2f: planted-foot speed max %.2f mean %.2f' % (t, max([s[1] for s in w] or [0]), sum(s[1] for s in w) / max(1, len(w))))

# pops: a foot that jumps more than 12 u/s in one frame (a pin let go or re-taken) - the visible skate/snap. Per second near the turns and on straight runs.
pops = []
for a, c in zip(r, r[1:]):
    dt = c[0] - a[0]
    if dt <= 0: continue
    v = max(((c[1]-a[1])**2 + (c[3]-a[3])**2)**.5 / dt, ((c[4]-a[4])**2 + (c[6]-a[6])**2)**.5 / dt)
    pops.append((c[0], v > 12))
tn = [x for x in pops if any(abs(x[0] - t) < 0.4 for t in turns)]; st = [x for x in pops if not any(abs(x[0] - t) < 0.4 for t in turns)]
rate = lambda L: sum(1 for x in L if x[1]) / max(1e-6, len(L) / 60)
print('pops/s (a foot >12 u/s in one frame): around turns %.2f, straight runs %.2f' % (rate(tn), rate(st)))
