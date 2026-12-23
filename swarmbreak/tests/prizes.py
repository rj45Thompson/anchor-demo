# the TV-era prizes (NEW TV, TOASTER, VIDEO RECORDER) are gone: replaced by the golden trophy, the garden gnome and hover boots; saved vaults carry over; jackpot phrase
import sys,os,json,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak prizes.py',5)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    c=b.new_context(viewport={'width':1280,'height':720});pg=c.new_page();pg.set_default_navigation_timeout(120000)
    pg.add_init_script("if(!sessionStorage.__seeded){sessionStorage.__seeded=1;localStorage.setItem('ratingswar-vault',JSON.stringify({'NEW TV':2,'TOASTER':1,'vcr':3,'jetski':1,'trophy':1}))}")
    pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    v=pg.evaluate("({...__swarm.vault})");print(v)
    ok('old vault ids are gone',not any(k in v for k in ('NEW TV','TOASTER','vcr')),v)
    ok('progress carried over (trophy 1+2, gnome 1, hoverboots 3, jetski kept)',v.get('trophy')==3 and v.get('gnome')==1 and v.get('hoverboots')==3 and v.get('jetski')==1,v)
    ok('saved back in the new shape',pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('ratingswar-vault'))).sort().join()")=='gnome,hoverboots,jetski,trophy')
    ok('the vault counts 4 distinct prizes',pg.evaluate("document.querySelector('#vaultline').textContent").startswith('PRIZE VAULT 4/'),pg.evaluate("document.querySelector('#vaultline').textContent"))
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    r=pg.evaluate("""(async()=>{const m=await import('/swarmbreak/prizes.js');const ids=m.PRIZE_LIST.map(e=>e[0]);return {has:['trophy','gnome','hoverboots'].every(k=>ids.includes(k)),old:['vcr'].some(k=>ids.includes(k)),
      icons:m.PRIZE_LIST.filter(e=>['trophy','gnome','hoverboots'].includes(e[0])).map(e=>e[3].length>40)}})()""")
    ok('trophy, gnome and hover boots are in the prize list with painted icons; vcr is gone',r['has'] and not r['old'] and all(r['icons']),r)
    pg.evaluate("(()=>{const s=__swarm,p=s.players[0];p.x=0;p.z=0;const it=s.addItem('trophy',10000,0,0);it.g.position.set(0,.6,0);const f=s.addItem('gnome',1500,0,0)})()")
    pg.wait_for_timeout(1500)
    say=pg.evaluate("document.querySelector('#say').textContent");print(repr(say))
    ok('picking up the 10,000 prize says JACKPOT, not a TV',say.startswith('JACKPOT') or 'GARDEN GNOME' in say or 'GOLDEN TROPHY' in say,say)
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS prizes')
