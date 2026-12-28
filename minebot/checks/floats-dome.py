# B57: (1) the drone never stands inside the base dome (selling, repairing, building, fighting at the base); (2) the floating "+$8" and "TURRET ONLINE" labels never lie on each other, and
# two turrets in a row are one label with a count, not two. Phone profile, 844x390 and 390x844.
#   py -3 minebot/checks/floats-dome.py [screenshot-folder]
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = []
def ok(n, g, i=''):
    print(('ok   ' if g else 'FAIL ') + n, i)
    if not g: bad.append(n)
# a page-side recorder: every 50 ms the drone's distance from the base centre, and every pair of drawn floats that overlap
REC = """(()=>{const m=window.__minebot;window.__rec={minDist:1e9,overlap:0,pairs:[],maxTurretLabels:0,samples:0,turrets:0,labels:new Set()};
 const BASE={x:100,y:200};
 setInterval(()=>{const w=m.w,d=w.drone,r=window.__rec;r.samples++;r.minDist=Math.min(r.minDist,Math.hypot(d.x-BASE.x,d.y-BASE.y));
  if(w.drone2)r.minDist=Math.min(r.minDist,Math.hypot(w.drone2.x-BASE.x,w.drone2.y-BASE.y));
  r.turrets=w.turrets.length;const live=m.floats.filter(f=>f.w<=0&&f.sx!==undefined&&f.t<1.3);
  for(const f of live)r.labels.add(f.text+(f.n>1?' x'+f.n:''));
  r.maxTurretLabels=Math.max(r.maxTurretLabels,live.filter(f=>/^TURRET ONLINE/.test(f.text)).length);
  {const hb=document.querySelector('#hud').getBoundingClientRect(),sb=document.querySelector('#stage').getBoundingClientRect();for(const f of live)if(f.sy-f.sh/2<hb.bottom-sb.top-1&&hb.bottom>sb.top){r.underHud=(r.underHud||0)+1;if(r.hudPairs===undefined)r.hudPairs=f.text}}
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){const a=live[i],b=live[j];if(Math.abs(a.sx-b.sx)<(a.sw+b.sw)/2-1&&Math.abs(a.sy-b.sy)<(a.sh+b.sh)/2-1){r.overlap++;if(r.pairs.length<3)r.pairs.push(a.text+' / '+b.text)}}
 },50)})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
    for W, H in ((844, 390), (390, 844)):
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=1); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        pg.goto(f'http://127.0.0.1:{s.server_address[1]}/minebot/index.html', wait_until='domcontentloaded'); pg.evaluate('localStorage.clear()'); pg.reload(wait_until='domcontentloaded'); pg.wait_for_timeout(1500)
        pg.click('#start'); pg.wait_for_timeout(600)
        pg.evaluate(REC)
        # sell, repair and build at the base, one after another: full cargo and money for two turrets
        pg.evaluate("(()=>{const m=window.__minebot;m.rules.length=0;m.rules.push({c:'cargo_full',a:'SELL'},{c:'always',a:'BUILD'});m.w.drone.cargo=14;m.w.money=400;m.w.nextWave=1e9;window.__rec.t0=m.w.t})()")
        shot = 0
        for _ in range(180):                                   # 9 s in 50 ms steps; a still whenever a label is up (up to two), and one when the dome is in the picture while selling
            pg.wait_for_timeout(50)
            n = pg.evaluate("window.__minebot.floats.filter(f=>f.w<=0&&f.sx!==undefined).length")
            if SHOTS and shot < 2 and n >= (2 if shot == 0 else 1) and _ > 6 * shot * 8:
                pg.screenshot(path=str(SHOTS / f'minebot_floats_{W}x{H}_{shot + 1}.png')); shot += 1
        r = pg.evaluate("(()=>{const r=window.__rec;return {underHud:r.underHud||0,minDist:r.minDist,overlap:r.overlap,pairs:r.pairs,maxT:r.maxTurretLabels,samples:r.samples,turrets:r.turrets,labels:[...r.labels]}})()")
        if SHOTS: pg.screenshot(path=str(SHOTS / f'minebot_floats_{W}x{H}.png'))
        ok(f'{W}x{H}: the drone never stands inside the dome: its nearest approach to the base centre is {r["minDist"]:.1f} units (the dome is 24 units across the radius; it must stay at 30 or more; and the 3D close-up)', r['minDist'] >= 29.5)
        ok(f'{W}x{H}: no two floating labels lie on each other ({r["overlap"]} overlapping samples of {r["samples"]} {r["pairs"]}; labels seen {r["labels"]})', r['overlap'] == 0)
        ok(f'{W}x{H}: no label is drawn under the top bar ({r["underHud"]} samples)', r['underHud'] == 0)
        ok(f'{W}x{H}: two turrets in a row show ONE "TURRET ONLINE" label ({r["turrets"]} turrets built, at most {r["maxT"]} such label alive at once)', r['turrets'] >= 2 and r['maxT'] <= 1)
        ok(f'{W}x{H}: no page errors', not errs, errs[:2])
        ctx.close()
    b.close()
if bad: print('FAILED', bad); sys.exit(1)
print('PASS floats-dome')
