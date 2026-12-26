"""
One still per format (844x390, 1280x720): sprinters (orange), gunners (violet) and brutes in the field with their shots in the air, so the gunners' magenta shots with the white core can be told from orange sprinters and from the brutes' orange shots.
Files: SHOTS/smashed-shots-WxH.png (+ -bw.png)
"""
import sys,os,threading,functools,io
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image
FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,1280x720').split(',')]
_h.acquire('swarmbreak shots-stills.py',8)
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
            pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)
        pg.wait_for_timeout(3000)
        for d in range(1,4): pg.evaluate(f"__swarm.join({d})")
        pg.evaluate("(()=>{const s=__swarm;s.seed(5);s.pickMode('campaign');s.clearField();s.room=3;s.startRoom();s.queue.length=0;let i=0;for(const [k,n] of [['sprinter',10],['gunner',6],['brute',3],['grunt',14]])for(let j=0;j<n;j++)s.addFoe(k,s.DOORS[(i++)%4]);s.players.forEach(p=>{p.inv=1e9;p.lives=9})})()")
        got=False
        for _ in range(120):
            pg.wait_for_timeout(100)
            r=pg.evaluate("(()=>{const s=__swarm;return [s.enemyShots.filter(e=>e.from&&e.from.kind==='gunner').length,s.enemyShots.filter(e=>!(e.from&&e.from.kind==='gunner')).length]})()")
            if r[0]>=3 and r[1]>=1: got=True;break
        print(w,h,'shots in the air (gunner, other)',r,'both kinds',got,flush=True)
        png=pg.screenshot(path=SHOTS+f'/smashed-shots-{w}x{h}.png');Image.open(io.BytesIO(png)).convert('L').save(SHOTS+f'/smashed-shots-{w}x{h}-bw.png')
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
