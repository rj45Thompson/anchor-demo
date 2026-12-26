# a foe that can hurt you must never be invisible: a guest whose model for a foe kind (or the boss) is not loaded draws a stand-in at once, and swaps in the right model when it arrives.
# Two pages over ?net=local: the host adds foes, the guest has its sprinter pool and boss models emptied first. Every foe in the guest's snapshot must have something visible within a few frames.
import sys,os,time,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak guest-standin.py',8)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
SEEN="""()=>__swarm.foes.map(f=>{const g=(f.boss||f.a).g;let v=g.visible,o=g.parent;while(o){v=v&&o.visible;o=o.parent}return [f.kind||('boss:'+f.bk),v,!!f.stand,+(f.boss?f.boss.g:g).scale.x.toFixed(2)]})"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    c=b.new_context(viewport={'width':1280,'height':720});host=c.new_page();guest=c.new_page()
    for x in (host,guest): x.set_default_navigation_timeout(120000)
    host.goto(URL+'?short=1&host=1&net=local');host.wait_for_function("window.__net",timeout=60000)
    code=host.evaluate("(()=>{const m=document.querySelector('#link').textContent.match(/join=([A-Z]{4})/);return m&&m[1]})()")
    guest.goto(URL+f'?short=1&join={code}&net=local');guest.wait_for_function("window.__net&&window.__net.hostId",timeout=60000)
    for pg in (host,guest): pg.wait_for_function("window.__swarm&&__swarm.pool('sprinter').length>=8&&__swarm.pool('grunt').length>=30&&Object.keys(__swarm.bosses).length>=2",timeout=120000)
    guest.wait_for_function("__swarm.state==='play'&&document.querySelector('#cover').hidden",timeout=60000)
    host.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})")
    # the guest has not loaded sprinters nor either boss
    guest.evaluate("(()=>{const s=__swarm;window.__sp=s.pool('sprinter').splice(0);window.__bs={...s.bosses};for(const k in s.bosses)delete s.bosses[k]})()")
    host.evaluate("(()=>{const s=__swarm;s.queue.length=0;for(let i=0;i<5;i++)s.addFoe('sprinter',s.DOORS[i%4]);for(let i=0;i<3;i++)s.addFoe('grunt',s.DOORS[i%4])})()")
    t0=time.time();time.sleep(1.2)
    hostN=host.evaluate("__swarm.foes.filter(f=>f.hp>0&&f.kind==='sprinter').length")
    seen=guest.evaluate(SEEN);sp=[s for s in seen if s[0]=='sprinter']
    ok('the guest has every sprinter the host has, none dropped',len(sp)==hostN and hostN>=5,(len(sp),hostN))
    ok('and every one is visible (stand-in) at the real size',all(s[1] and s[2] for s in sp),sp[:3])
    ok('grunts the guest does have are drawn with their own model',all(s[1] and not s[2] for s in seen if s[0]=='grunt'))
    # the right model arrives: they swap
    guest.evaluate("window.__sp.forEach(a=>__swarm.pool('sprinter').push(a))");time.sleep(1.0)
    seen=guest.evaluate(SEEN);sp=[s for s in seen if s[0]=='sprinter']
    ok('when sprinters load, the stand-ins swap to the right model',sp and all(s[1] and not s[2] for s in sp),sp[:3])
    # nothing loaded at all: a ring on the floor
    guest.evaluate("(()=>{const s=__swarm;window.__all={};for(const k of ['grunt','sprinter','gunner','brute','drone','mascot'])window.__all[k]=s.pool(k).splice(0)})()")
    host.evaluate("(()=>{const s=__swarm;s.queue.length=0;s.addFoe('gunner',s.DOORS[0])})()");time.sleep(1.2)
    seen=guest.evaluate(SEEN);gn=[s for s in seen if s[0]=='gunner']
    hg=host.evaluate("__swarm.foes.filter(f=>f.hp>0&&f.kind==='gunner').length")
    ok('with no model loaded at all a foe still shows (ring)',len(gn)==hg and all(s[1] for s in gn) and any(s[2] for s in gn),(gn,hg))
    # a boss the guest has no model for: a second pair on the Champion room (?mode=rush&room=1), the host presses start
    c2=b.new_context(viewport={'width':1280,'height':720});h2=c2.new_page();g2=c2.new_page()
    for x in (h2,g2): x.set_default_navigation_timeout(120000)
    h2.goto(URL+'?mode=rush&room=1&host=1&net=local');h2.wait_for_function("window.__net",timeout=60000)
    code=h2.evaluate("(()=>{const m=document.querySelector('#link').textContent.match(/join=([A-Z]{4})/);return m&&m[1]})()")
    g2.goto(URL+f'?join={code}&net=local');g2.wait_for_function("window.__net&&window.__net.hostId",timeout=60000)
    for pg in (h2,g2): pg.wait_for_function("window.__swarm&&Object.keys(__swarm.bosses).length>=2",timeout=120000)
    g2.evaluate("(()=>{const s=__swarm;window.__bs={...s.bosses};for(const k in s.bosses)delete s.bosses[k]})()")
    h2.click('#go')
    try: g2.wait_for_function("__swarm.state==='play'",timeout=30000)
    except Exception as e: print('guest did not start',e)
    h2.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})")
    for _ in range(40):
        time.sleep(.5)
        if h2.evaluate("__swarm.foes.some(f=>f.boss)"): break
    time.sleep(1.5)
    hb=h2.evaluate("__swarm.foes.filter(f=>f.boss).length");seen=g2.evaluate(SEEN);bs=[s for s in seen if str(s[0]).startswith('boss:')]
    ok('the host has a boss',hb==1,hb)
    ok('the guest draws the missing boss as a visible stand-in',len(bs)==1 and bs[0][1] and bs[0][2],bs)
    g2.screenshot(path=SHOTS+'/smashed-guest-standin-boss.png')
    g2.evaluate("Object.assign(__swarm.bosses,window.__bs)");time.sleep(1.5)
    seen=g2.evaluate(SEEN);bs=[s for s in seen if str(s[0]).startswith('boss:')]
    ok('when the boss model arrives it swaps in',len(bs)==1 and bs[0][1] and not bs[0][2],bs)
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS guest stand-in')
