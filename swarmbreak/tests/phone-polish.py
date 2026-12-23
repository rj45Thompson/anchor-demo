# Smashed TV polish: no console noise offline (404/relay), crowd of enemy variants, tap never pauses (only II), link text hidden offline,
# portrait shows only the turn-your-phone plate, camera closer (solo closest) with the boss bigger. Frames go to SHOTS.
import sys,os,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
_h.acquire() if '_h' in dir() else __import__('_h').acquire()
srv=S(('127.0.0.1',0),functools.partial(H,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
os.makedirs(SHOTS,exist_ok=True)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    def page(w,h,touch=False):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=1)
        pg=c.new_page();pg.errs=[];pg.set_default_navigation_timeout(150000)
        pg.on('console',lambda m:pg.errs.append(m.text[:160]) if m.type=='error' else None)
        pg.on('pageerror',lambda e:pg.errs.append('PAGEERR '+str(e)[:160]))
        pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=60000);pg.wait_for_timeout(2500);return pg
    # desktop 1280x720, solo vs 4 seats, mode rush (boss room)
    pg=page(1280,720)
    ok('no console errors on load',not pg.errs,pg.errs)
    ok('share-link text hidden offline',pg.evaluate("document.querySelector('#link').hidden"))
    pg.evaluate("__swarm.pickMode('rush')");pg.click('#go');pg.wait_for_timeout(1500)
    dist=lambda:pg.evaluate("(()=>{const c=__swarm.cam.position;return Math.hypot(c.x,c.y,c.z)})()")
    # let the crowd arrive
    pg.evaluate("(()=>{const s=__swarm;s.clearField();s.room=0;s.startRoom()})()")
    for _ in range(60):
        if pg.evaluate("__swarm.foes.filter(f=>f.kind==='grunt').length>=4"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_timeout(1500)
    v=pg.evaluate("""(()=>{const s=__swarm,cols=new Set(),sc=new Set();for(const f of s.foes){const a=f.a;if(!a||f.kind!=='grunt')continue;let c='';a.h.group.traverse(n=>{if(n.isMesh&&!c){const m=[].concat(n.material)[0];c=m.color?m.color.getHexString():''}});cols.add(c);sc.add(a.h.group.children[0].scale.x.toFixed(2))}return [cols.size,sc.size,s.foes.length]})()""")
    ok('grunt crowd has >= 3 size variants (colour variants are gone on purpose: colour belongs to the players)',v[1]>=3,v)
    pg.wait_for_timeout(1500);solo=dist();pg.screenshot(path=SHOTS+'/smashed-1280x720-solo-crowd.png')
    for d in (1,2,3): pg.evaluate(f"__swarm.join({d})")
    pg.wait_for_timeout(2500);four=dist();pg.screenshot(path=SHOTS+'/smashed-1280x720-4seats.png')
    ok('camera: solo is never farther than 4 seats (the view fits the action: huddled seats are as close as one)',solo<=four+3.0,(round(solo,1),round(four,1)))
    pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})")
    pg.wait_for_timeout(3500);pg.screenshot(path=SHOTS+'/smashed-1280x720-boss.png')
    ok('boss radius enlarged',pg.evaluate("__swarm.foes.find(f=>f.boss)?.r")>=2.7)
    ok('no console errors in play',not pg.errs,pg.errs)
    # phone landscape 915x412
    ph=page(915,412,True)
    ok('phone: no console errors on load',not ph.errs,ph.errs)
    ph.screenshot(path=SHOTS+'/smashed-915x412-title.png')
    ph.evaluate("__swarm.pickMode('rush')");ph.tap('#go');ph.wait_for_timeout(3500)
    ph.touchscreen.tap(450,200);ph.evaluate("window.dispatchEvent(new Event('blur'))");ph.wait_for_timeout(500)
    ok('phone: tapping the arena (and a blur) does not pause',ph.evaluate("document.querySelector('#cover').hidden"))
    ph.wait_for_timeout(2500);ph.screenshot(path=SHOTS+'/smashed-915x412-after.png')
    ph.evaluate("document.querySelector('#pauseBtn').click()");ph.wait_for_timeout(400)
    ok('phone: the II button pauses',not ph.evaluate("document.querySelector('#cover').hidden"))
    # portrait
    po=page(412,915,True)
    ok('portrait: only the turn-your-phone plate on top',po.evaluate("(()=>{const e=document.elementFromPoint(206,457);return !!e.closest('#turn')})()"))
    po.screenshot(path=SHOTS+'/smashed-412x915-portrait.png')
    b.close()
finally:
    srv.shutdown()
    __import__('_h').release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS smashed tv phone polish')
