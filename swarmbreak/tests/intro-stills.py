"""
Stills for the producer, both phone formats (env FMTS default '844x390,390x844'): a 4-seat CROWD scene (campaign room 4, 30 grunts, 10 sprinters, 8 gunners, 5 brutes), and the END SCREEN of a short show (?short=1 ends by itself).
The boss intro stills are made by board-plates.py (smashed-board-plates-WxH-a/b.png). Files: SHOTS/smashed-still-crowd-WxH.png, smashed-still-end-WxH.png
"""
import sys,os,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,390x844').split(',')]
_h.acquire('swarmbreak intro-stills.py',8)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in FM:
        pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
        pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        for _ in range(120):
            if pg.evaluate("['grunt','sprinter','gunner','brute'].every(k=>__swarm.pool(k).length>=({grunt:30,sprinter:10,gunner:8,brute:5})[k])"):break
            pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)   # nobody dies while the models load
        pg.wait_for_timeout(4000)
        for d in range(1,4): pg.evaluate(f"__swarm.join({d})")
        pg.evaluate("(()=>{const s=__swarm;s.seed(5);s.pickMode('campaign');s.clearField();s.room=3;s.startRoom();s.queue.length=0;let i=0;for(const [k,n] of [['grunt',30],['sprinter',10],['gunner',8],['brute',5]])for(let j=0;j<n;j++)s.addFoe(k,s.DOORS[(i++)%4]);s.players.forEach(p=>{p.inv=1e9;p.lives=9})})()")
        assert pg.evaluate("__swarm.state")=='play','the show is not running'
        pg.wait_for_timeout(5000);pg.screenshot(path=SHOTS+f'/smashed-still-crowd-{w}x{h}.png');print('crowd',w,h,flush=True)
        pg.close()
        if os.environ.get('ONLY')=='crowd': continue
        pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL+'?short=1');pg.wait_for_function("window.__swarm&&__swarm.state==='play'",timeout=90000)
        pg.wait_for_function("!document.querySelector('#cover').hidden&&__swarm.state==='over'",timeout=90000);pg.wait_for_timeout(1500)
        pg.screenshot(path=SHOTS+f'/smashed-still-end-{w}x{h}.png');print('end',w,h,flush=True)
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
