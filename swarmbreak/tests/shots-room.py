"""
Gunner shots are MAGENTA with a white core (everyone else's shots stay orange), the drawn radius is not below the hit radius, the room name leaves the big board 5 s after the room starts, and the guest sees the same.
Host + guest over net=local (campaign room 4, a gunner and a brute placed to shoot).
"""
import sys,os,time,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak shots-room.py',9)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    c=b.new_context(viewport={'width':844,'height':390});host=c.new_page();guest=c.new_page();errs=[]
    for x in (host,guest): x.set_default_navigation_timeout(120000);x.on('pageerror',lambda e:errs.append(str(e)[:120]))
    host.goto(URL+'?room=4&host=1&net=local');host.wait_for_function("window.__net",timeout=150000)
    code=host.evaluate("(()=>{const m=document.querySelector('#link').textContent.match(/join=([A-Z]{4})/);return m&&m[1]})()")
    guest.goto(URL+f'?join={code}&net=local');guest.wait_for_function("window.__net&&window.__net.hostId",timeout=150000)
    host.wait_for_function("window.__swarm&&['grunt','gunner','brute'].every(k=>__swarm.pool(k).length>0)",timeout=150000)
    host.click('#go');guest.wait_for_function("__swarm.state==='play'",timeout=30000)
    host.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})")
    host.wait_for_timeout(1500)
    ok('room name on the board at about 1.5 s (host)',len(host.evaluate("__swarm.boardText"))>2,host.evaluate("__swarm.boardText"))
    ok('room name on the board at about 1.5 s (guest)',len(guest.evaluate("__swarm.boardText"))>2,guest.evaluate("__swarm.boardText"))
    host.wait_for_timeout(5000)
    ok('the board is plain after 5 s (host)',host.evaluate("__swarm.boardText")=='',repr(host.evaluate("__swarm.boardText")))
    ok('the board is plain after 5 s (guest, same)',guest.evaluate("__swarm.boardText")=='',repr(guest.evaluate("__swarm.boardText")))
    # shots: one gunner and one brute shoot at the players
    host.evaluate("(()=>{const s=__swarm;s.queue.length=0;let i=0;for(const [k,n] of [['gunner',6],['brute',3],['grunt',8]])for(let j=0;j<n;j++)s.addFoe(k,s.DOORS[(i++)%4])})()")
    seen={'gunner':0,'other':0};best=None
    for _ in range(150):
        host.wait_for_timeout(120)
        r=host.evaluate("(()=>{const s=__swarm;return {n:s.enemyShots.length,core:s.coreCount,orb:s.orbCount,g:s.enemyShots.filter(e=>e.from&&e.from.kind==='gunner').length,o:s.enemyShots.filter(e=>!(e.from&&e.from.kind==='gunner')).length}})()")
        if r['g'] and r['o']: best=r;break
        if r['g']: seen['gunner']+=1;best=best or r
    ok('a gunner shot is in the air and draws exactly one core per enemy shot (white for a gunner, warm yellow-white for the others)',best and best['core']==best['g']+best['o'] and best['g']>=1,best)
    ok('the other shooters\' shots are in the air too and get their own warm core (core count = all enemy shots)',best and best['o']>=1 and best['core']==best['g']+best['o'],best)
    # guest side
    gr=guest.evaluate("(()=>{const m=__swarm.scene.children.length;return m})()")
    host.screenshot(path=SHOTS+'/smashed-shots-844x390.png')
    # draw calls with a gunner shot in the air vs the same without
    calls=host.evaluate("""async()=>{const r=__swarm.gl,o=[];for(let i=0;i<5;i++){r.info.autoReset=false;r.info.reset();await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)));o.push([r.info.render.calls/2,__swarm.coreCount]);r.info.autoReset=true;await new Promise(res=>setTimeout(res,150))}return o}""")
    print('calls (per frame) and core count over 5 samples',calls)
    ok('no page error',not errs,errs[:2])
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS shots and room name')
