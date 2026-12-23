# The shot sounds have 3 extra versions each (bow, cannon, hit, boom): every file loads (no 404), they play after the first tap, never the same version twice running,
# and nothing starts while muted; a hidden tab suspends the context.   py -3 ogtd/tests/sounds_variants.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
INIT="""window.__starts=[];window.__ids=new WeakMap();let n=0;const cs=AudioContext.prototype.createBufferSource;
AudioContext.prototype.createBufferSource=function(){const s=cs.call(this);const st=s.start.bind(s);s.start=(...a)=>{if(s.buffer){if(!__ids.has(s.buffer))__ids.set(s.buffer,++n);window.__starts.push([__ids.get(s.buffer),s.buffer.duration])}return st(...a)};return s};"""
with coop(1280,720) as pg:
    pg.add_init_script(INIT)
    resp={}
    pg.on('response',lambda r: resp.__setitem__(r.url.split('/ogtd/')[-1],r.status) if '/sfx/' in r.url else None)
    pg.goto(pg.url,wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__coop',timeout=90000)
    pg.mouse.click(300,300);pg.wait_for_timeout(300)
    pg.evaluate("import('/ogtd/app/sound.js').then(s=>s.unlock())");pg.wait_for_timeout(3500)
    var=[f'sfx/{k}v-{i}.mp3' for k in ('bow','cannon','hit','boom') for i in (1,2,3)]
    ok('all 12 new sound files were fetched, none a 404',all(resp.get(f)==200 for f in var),{f:resp.get(f) for f in var if resp.get(f)!=200})
    ok('and every other sound the game asks for loaded ('+str(len(resp))+' files, no error)',all(v==200 for v in resp.values()),{k:v for k,v in resp.items() if v!=200})
    pg.evaluate("window.__starts.length=0")
    for k in ('bow','cannon','hit','boom'):
        pg.evaluate(f"window.__starts.length=0")
        for i in range(28): pg.evaluate(f"import('/ogtd/app/sound.js').then(s=>s.play('{k}'))");pg.wait_for_timeout(190)
        st=pg.evaluate("window.__starts.map(a=>a[0])")
        ids=set(st);same=sum(1 for a,b in zip(st,st[1:]) if a==b)
        ok(f'{k}: plays after the first tap ({len(st)} starts), {len(ids)} different versions, never the same twice running',len(st)>=20 and len(ids)>=3 and same==0,(len(st),sorted(ids),same))
    pg.evaluate("import('/ogtd/app/sound.js').then(s=>{if(!s.muted)s.toggleMute()})");pg.wait_for_timeout(200)
    pg.evaluate("window.__starts.length=0")
    for k in ('bow','cannon','hit','boom','coin'): pg.evaluate(f"import('/ogtd/app/sound.js').then(s=>s.play('{k}'))");pg.wait_for_timeout(200)
    ok('muted: nothing starts',pg.evaluate("window.__starts.length")==0)
    pg.evaluate("import('/ogtd/app/sound.js').then(s=>s.toggleMute())");pg.wait_for_timeout(200)
    pg.evaluate("window.__starts.length=0;import('/ogtd/app/sound.js').then(s=>s.play('bow'))");pg.wait_for_timeout(300)
    ok('unmuted: it plays again',pg.evaluate("window.__starts.length")>=1)
    pg.evaluate("(h)=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});document.dispatchEvent(new Event('visibilitychange'))}",True);pg.wait_for_timeout(500)
    ok('hidden tab: the audio context is suspended (silent)',pg.evaluate("import('/ogtd/app/sound.js').then(s=>s.audioState().state)")=='suspended')
    ok('no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS sound variants')
