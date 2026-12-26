"""
The 10th number of the player tuple (p.prot) is the LAST and optional: an older page reads a 10-number snapshot without error, the new page reads a 9-number one without error (protection simply absent).
Two pages on ONE origin (so net=local reaches both): /new/ = this tree, /old/ = the previous squash (OLD env, default D:/code/anchor-demo-loop-guest9). Pair 1: new host + old guest; pair 2: old host + new guest. Also prints the snapshot bytes at 53 foes and 4 players with and without the 10th number.
"""
import sys,os,threading,http.server,socketserver
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
NEW=_h.ROOT;OLD=os.environ.get('OLD','D:/code/anchor-demo-loop-guest9')
class MH(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def translate_path(self,path):
        path=path.split('?')[0].split('#')[0]
        if path.startswith('/new/'): root,rest=NEW,path[4:]
        elif path.startswith('/old/'): root,rest=OLD,path[4:]
        else: root,rest=NEW,path
        return os.path.normpath(os.path.join(root,rest.lstrip('/')))
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak snap-compat.py',7)
srv=S(('127.0.0.1',0),MH);threading.Thread(target=srv.serve_forever,daemon=True).start()
B=f"http://127.0.0.1:{srv.server_address[1]}"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for hostv,guestv in (('new','old'),('old','new')):
        c=b.new_context(viewport={'width':844,'height':390});host=c.new_page();guest=c.new_page();errs=[]
        for x in (host,guest): x.set_default_navigation_timeout(120000);x.on('pageerror',lambda e,errs=errs:errs.append(str(e)[:120]))
        host.goto(f"{B}/{hostv}/swarmbreak/?mode=rush&room=1&host=1&net=local");host.wait_for_function("window.__net",timeout=150000)
        code=host.evaluate("(()=>{const m=document.querySelector('#link').textContent.match(/join=([A-Z]{4})/);return m&&m[1]})()")
        guest.goto(f"{B}/{guestv}/swarmbreak/?join={code}&net=local");guest.wait_for_function("window.__net&&window.__net.hostId",timeout=150000)
        host.wait_for_function("window.__swarm&&__swarm.pool('grunt').length>0",timeout=120000)
        host.click('#go');guest.wait_for_function("__swarm.state==='play'",timeout=30000);guest.wait_for_timeout(5000)
        gp=guest.evaluate("__swarm.players.some(p=>p.dev==='me')")
        ok(f'host {hostv} + guest {guestv}: the guest is in the show and reads snapshots',gp)
        ok(f'host {hostv} + guest {guestv}: no page error on either side',not errs,errs[:2])
        c.close()
    c=b.new_context(viewport={'width':844,'height':390});pg=c.new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(f"{B}/new/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(120):
        if pg.evaluate("['grunt','sprinter','gunner','brute'].every(k=>__swarm.pool(k).length>=({grunt:30,sprinter:10,gunner:8,brute:5})[k])"):break
        pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)
    for d in range(1,4): pg.evaluate(f"__swarm.join({d})")
    pg.evaluate("(()=>{const s=__swarm;s.pickMode('campaign');s.clearField();s.room=3;s.startRoom();s.queue.length=0;let i=0;for(const [k,n] of [['grunt',30],['sprinter',10],['gunner',8],['brute',5]])for(let j=0;j<n;j++)s.addFoe(k,s.DOORS[(i++)%4])})()");pg.wait_for_timeout(1500)
    n1=pg.evaluate("__swarm.snapshotBytes(false)");n0=pg.evaluate("__swarm.snapshotBytes(true)")
    print('snapshot bytes, 53 foes + 4 players: without the 10th number',n0,'with',n1,'extra',n1-n0,f'({(n1-n0)/n0*100:.2f}%)')
    ok('the 10th number costs under 1% of the snapshot',(n1-n0)/n0<.01)
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS snapshot compat')
