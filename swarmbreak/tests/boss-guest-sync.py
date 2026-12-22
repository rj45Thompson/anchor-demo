# an online guest sees what the host's boss telegraphs: a floor decal for every floor attack (before it lands), the wind-up glow, the volley cone and the phase banner.
# Host and guest are two pages talking over the local BroadcastChannel (?net=local); the relay hostname is not touched.
import sys,os,json,threading,http.server,functools,socketserver,pathlib,time
from playwright.sync_api import sync_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
ROOT=_h.ROOT;SHOTS=_h.SHOTS;LOCK=_h.LOCK
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for _ in range(600):
    try: os.mkdir(LOCK);break
    except FileExistsError: time.sleep(1)
srv=_h.S(('127.0.0.1',0),functools.partial(_h.H,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?net=local"
SAMPLER="""()=>{window.__log=[];setInterval(()=>{const s=__swarm,f=s.foes.find(f=>f.boss);if(!f)return;
 if(s.players[0]){s.players[0].hits=99;s.players[0].lives=9}
 for(const o of s.foes)if(!o.boss)o.hp=0;
 const a=f.atk;window.__log.push({t:performance.now(),host:a?{id:a.id,type:a.type,stage:a.stage,t:a.t,tel:a.tel}:null,ph:f.ph,g:s.gboss,pop:document.querySelector('#pop').textContent,hp:f.hp/f.max})},40)}"""
try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",headless=True,args=["--use-angle=d3d11","--ignore-gpu-blocklist","--disable-background-timer-throttling","--disable-renderer-backgrounding","--disable-backgrounding-occluded-windows"])
        c=b.new_context(viewport={'width':1280,'height':720})
        host,guest=c.new_page(),c.new_page();errs=[]
        for pg in (host,guest):
            pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=60000);pg.wait_for_timeout(800)
        host.evaluate("__swarm.pickMode('rush')")
        host.click('#online');host.wait_for_function("window.__net",timeout=30000)
        code=host.evaluate("(()=>{const m=document.querySelector('#link').textContent.match(/join=([A-Z]{4})/);return m&&m[1]})()")
        ok('host has a room code',bool(code),code)
        guest.goto(URL+f"&join={code}");guest.wait_for_function('window.__swarm',timeout=60000)
        guest.wait_for_function("window.__net&&window.__net.hostId",timeout=30000)
        host.wait_for_function("window.__net.peers.size>=1",timeout=30000)
        host.click('#go');host.wait_for_timeout(1500)
        for _ in range(40):
            if host.evaluate("(()=>{const s=__swarm;s.clearField();s.room=0;s.startRoom();return !!s.foes.find(f=>f.boss)})()"):break
            host.wait_for_timeout(1000)
        guest.wait_for_function("__swarm.state==='play'&&__swarm.foes.some(f=>f.boss)",timeout=30000)
        host.evaluate(SAMPLER)
        # the guest samples its own view at the same moments; read both logs after the fight
        guest.evaluate(SAMPLER.replace("const s=__swarm,f=s.foes.find(f=>f.boss);if(!f)return;","const s=__swarm,f=s.foes.find(f=>f.boss);if(!f)return;window.__log.push({t:performance.now(),g:s.gboss,pop:document.querySelector('#pop').textContent});return;").replace("window.__log=[];","window.__log=[];"))
        shot=False;t0=time.time();forced=[False,False]
        while time.time()-t0<75:
            host.wait_for_timeout(250)
            hp=host.evaluate("(()=>{const f=__swarm.foes.find(f=>f.boss);return f?f.hp/f.max:0})()")
            el=time.time()-t0
            if el>25 and not forced[0]: host.evaluate("(()=>{const f=__swarm.foes.find(f=>f.boss);f.hp=f.max*.6})()");forced[0]=True
            if el>45 and not forced[1]: host.evaluate("(()=>{const f=__swarm.foes.find(f=>f.boss);f.hp=f.max*.3})()");forced[1]=True
            if not shot and guest.evaluate("__swarm.gboss.n>0&&__swarm.gboss.stage==='tel'"):
                guest.wait_for_timeout(300)
                if guest.evaluate("__swarm.gboss.n>0"):
                    os.makedirs(SHOTS,exist_ok=True);guest.screenshot(path=SHOTS+'/swarmbreak-guest-boss-decal.png');shot=True
        hl=host.evaluate("window.__log");gl=guest.evaluate("window.__log")
        ok('no page errors',not errs,errs[:2])
        floor={'charge','slam','summon','shells'}
        ids={}
        for r in hl:
            a=r['host']
            if a: ids.setdefault(a['id'],a['type'])
        fl={i:t for i,t in ids.items() if t in floor}
        print('host attacks',{t:list(ids.values()).count(t) for t in set(ids.values())})
        ok('host telegraphed >= 6 floor attacks',len(fl)>=6,len(fl))
        # guest: for every host floor attack id, a guest sample with that id in stage tel and a decal on screen
        seen={}
        for r in gl:
            g=r['g']
            if g['stage']=='tel' and g['n']>0: seen[g['id']]=seen.get(g['id'],0)+1
        miss=[(i,t) for i,t in fl.items() if i not in seen]
        ok('guest drew a floor decal for every floor attack the host telegraphed',not miss,miss)
        # the guest only counts a decal while its own boss state is 'tel', i.e. before the blow lands
        glow=max((r['g']['glow'] for r in gl),default=0)
        ok('guest boss glows during wind-up',glow>.3,glow)
        ok('guest saw the volley cone',any(r['g']['tell'] for r in gl))
        pops=[r['pop'] for r in gl]
        ok('guest shows PHASE 2 banner','PHASE 2' in pops,sorted(set(pops)))
        ok('guest shows FINAL PHASE banner','FINAL PHASE' in pops)
        ok('guest phase matches host',gl[-1]['g']['ph']==max(r['ph'] for r in hl),(gl[-1]['g']['ph']))
        ok('guest decal screenshot saved',shot)
        b.close()
finally:
    srv.shutdown()
    try: os.rmdir(LOCK)
    except OSError: pass
if bad: print('FAILED',bad);sys.exit(1)
print('PASS guest sees boss telegraphs in sync')
