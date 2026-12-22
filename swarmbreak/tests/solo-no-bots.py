# CPU players menu: Off (default) / 1 / 2 / 3, remembered; Off = solo is only the player; N fills only empty seats up to N CPU players; no overlapping menu at 915x412 and portrait
import sys,os,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for _ in range(900):
    try: os.mkdir(LOCK);break
    except FileExistsError: time.sleep(1)
srv=S(('127.0.0.1',0),functools.partial(H,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
OVER="""()=>{const els=[...document.querySelectorAll('#cover button,#cover #cpu span,#cover h1')].filter(e=>e.offsetParent),r=els.map(e=>e.getBoundingClientRect());let bad=[];
 for(let i=0;i<r.length;i++){if(r[i].left<0||r[i].right>innerWidth+1)bad.push(['off-screen',els[i].textContent]);for(let j=i+1;j<r.length;j++)if(r[i].left<r[j].right-1&&r[j].left<r[i].right-1&&r[i].top<r[j].bottom-1&&r[j].top<r[i].bottom-1)bad.push([els[i].textContent,els[j].textContent])}
 const small=[...document.querySelectorAll('#cpu button')].filter(b=>b.getBoundingClientRect().height<44||b.getBoundingClientRect().width<44).length;return {bad,small}}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    def page(ctx):
        pg=ctx.new_page();pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=60000);pg.wait_for_timeout(1200);return pg
    bots=lambda pg:pg.evaluate("__swarm.players.filter(p=>p.dev==='bot').length")
    c=b.new_context(viewport={'width':1280,'height':720});pg=page(c)
    ok('default is Off',pg.evaluate("document.querySelector('#cpu .sel').textContent")=='OFF')
    pg.click('#go');pg.wait_for_timeout(1200);ok('Off: solo has only the player',bots(pg)==0 and pg.evaluate("__swarm.players.filter(p=>p.dev!==null).length")==1)
    for n in (1,2,3):
        pg.reload();pg.wait_for_function('window.__swarm',timeout=60000);pg.wait_for_timeout(1000)
        pg.click(f'#cpu [data-cpu="{n}"]');pg.reload();pg.wait_for_function('window.__swarm',timeout=60000);pg.wait_for_timeout(1000)
        ok(f'{n}: remembered after reload',pg.evaluate("document.querySelector('#cpu .sel').dataset.cpu")==str(n))
        pg.click('#go');pg.wait_for_timeout(1200);ok(f'{n}: exactly {n} CPU player(s) beside the human',bots(pg)==n and pg.evaluate("__swarm.players.filter(p=>p.dev!==null).length")==n+1,bots(pg))
    # a human joiner takes a CPU seat over, total never above 4
    pg.evaluate("__swarm.join(1)");pg.wait_for_timeout(300)
    ok('human joiner takes a CPU seat; seats stay <= 4',bots(pg)==2 and pg.evaluate("__swarm.players.filter(p=>p.dev!==null).length")<=4,bots(pg))
    pg.evaluate("localStorage.removeItem('swarmbreak-cpu-v1')");pg.close()
    for name,vp in (('915x412',(915,412)),('412x915-portrait',(412,915))):
        c=b.new_context(viewport={'width':vp[0],'height':vp[1]});pg=page(c)
        r=pg.evaluate(OVER);ok(f'{name}: nothing overlaps or leaves the screen, CPU buttons >= 44px',not r['bad'] and not r['small'],r)
        os.makedirs(SHOTS,exist_ok=True);pg.screenshot(path=f'{SHOTS}/smashed-menu-{name}.png');c.close()
    b.close()
finally:
    srv.shutdown()
    try: os.rmdir(LOCK)
    except OSError: pass
if bad: print('FAILED',bad);sys.exit(1)
print('PASS CPU players menu')
