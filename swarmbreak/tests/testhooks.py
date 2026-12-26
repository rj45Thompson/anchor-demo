"""
The grader hook (testhooks.js, window.__smashed): PART=A: without ?test=1 nothing exists and testhooks.js is never requested; with it the hook exists.
PART=B (ROOM=4|5, SECS=60): the dodge-only bot (no shooting) in that room on EASY, real time: how long it lives, its hits with the strict verdict.
PART=C (ROOM=4, SECS=420): dodge + nearest-foe shooter: how long it takes to clear rooms 4 and 5 (room number changes), whether it survives, the hit log, a still at the end.
"""
import sys,os,time,threading,functools,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
PART=os.environ.get('PART','A');ROOM=int(os.environ.get('ROOM','4'));SECS=int(os.environ.get('SECS','60'))
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak testhooks.py',10)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
def load(b,q,w=844,h=390):
    pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000);reqs=[];errs=[]
    pg.on('request',lambda r:reqs.append(r.url));pg.on('pageerror',lambda e:errs.append(str(e)[:120]))
    pg.goto(URL+q);pg.wait_for_function('window.__swarm',timeout=90000);return pg,reqs,errs
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required"])
    if PART=='A':
        pg,reqs,errs=load(b,'?room=4');pg.wait_for_timeout(4000)
        ok('without ?test=1 window.__smashed does not exist',pg.evaluate("typeof window.__smashed")=='undefined')
        ok('without ?test=1 testhooks.js is never requested',not any('testhooks.js' in r for r in reqs))
        ok('without ?test=1 no input hook exists',pg.evaluate("typeof window.__smashedInput")=='undefined')
        pg,reqs,errs=load(b,'?test=1&room=4');pg.wait_for_function("window.__smashed",timeout=30000)
        ok('with ?test=1 the hook exists',pg.evaluate("typeof __smashed.dodge")=='function' and pg.evaluate("typeof __smashed.state")=='function')
        ok('and no page error',not errs,errs[:2])
    else:
        q=f'?test=1&room={ROOM}'
        pg,reqs,errs=load(b,q);pg.wait_for_function("window.__smashed&&__swarm.state==='play'",timeout=90000)
        for _ in range(120):
            if pg.evaluate("['grunt','gunner','brute','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
            pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=5})");pg.wait_for_timeout(1000)
        pg.evaluate("__swarm.players.forEach(p=>{p.inv=0})")
        shoot=PART=='C'
        pg.evaluate(f"__smashed.dodge(true,{{shoot:{'true' if shoot else 'false'}}})")
        t0=time.time();rooms={};last=ROOM
        rooms[ROOM]=0
        while time.time()-t0<SECS:
            time.sleep(2)
            st=pg.evaluate("__smashed.state()")
            if st['room']!=last: rooms[st['room']]=round(time.time()-t0);last=st['room'];print('  room',st['room'],'reached after',rooms[st['room']],'s, lives',st['lives'],'hits',st['hits'],flush=True)
            if st['state']!='play':break
        st=pg.evaluate("__smashed.state()");v=pg.evaluate("__smashed.verdicts()")
        print('END state',st['state'],'room',st['room'],'lives',st['lives'],'deaths',st['deaths'],'time',round(time.time()-t0),'s; hits',st['hitsTotal'],'verdicts',v,flush=True)
        for h in st['hitLog'][:12]: print('   hit',h)
        print('rooms reached (room: seconds after start)',rooms)
        pg.screenshot(path=SHOTS+f'/smashed-hook-{PART}-room{ROOM}.png')
        ok('no page error',not errs,errs[:2])
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS' if PART=='A' else 'DONE', 'hook part',PART)
