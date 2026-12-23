# Sound follows the tab: hidden -> the AudioContext is suspended, visible -> running again, and a muted player stays muted through it.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/audio_hidden.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
SET_HIDDEN="(h)=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});document.dispatchEvent(new Event('visibilitychange'))}"
# audio/hidden.js (one script line in each page's head) wraps AudioContext; the test watches the context the game really makes.
with coop(1280,720) as pg:
    ok('hidden.js is in the page head (coop.html)',pg.evaluate("[...document.scripts].some(s=>/audio\\/hidden\\.js/.test(s.src))"))
    pg.mouse.click(300,300);pg.wait_for_timeout(300)
    # make the game build its context through our recorder (it extends hidden.js's SafeContext)
    pg.evaluate("window.__ctxs=[];(()=>{const B=window.AudioContext;window.AudioContext=class extends B{constructor(...a){super(...a);window.__ctxs.push(this)}};})()")
    st=pg.evaluate("(async()=>{const s=await import('/ogtd/app/sound.js');s.unlock();await new Promise(r=>setTimeout(r,600));return [window.__ctxs.length,window.__ctxs[0]&&window.__ctxs[0].state,s.muted]})()")
    ok('the game built an audio context and it is running after the first tap',st[0]>=1 and st[1]=='running',st)
    SET="(h)=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});document.dispatchEvent(new Event('visibilitychange'))}"
    pg.evaluate(SET,True);pg.wait_for_timeout(500)
    ok('hidden tab: the context is suspended',pg.evaluate("window.__ctxs[0].state")=='suspended')
    pg.evaluate(SET,False)
    try: pg.wait_for_function("window.__ctxs[0].state==='running'",timeout=5000)
    except Exception: pass
    ok('visible again: running',pg.evaluate("window.__ctxs[0].state")=='running')
    pg.evaluate("import('/ogtd/app/sound.js').then(s=>{if(!s.muted)s.toggleMute()})");pg.wait_for_timeout(200)
    pg.evaluate(SET,True);pg.wait_for_timeout(500);pg.evaluate(SET,False)
    try: pg.wait_for_function("window.__ctxs[0].state==='running'",timeout=5000)
    except Exception: pass
    g=pg.evaluate("import('/ogtd/app/sound.js').then(s=>[s.muted,s.audioState().gain,window.__ctxs[0].state])")
    ok('a muted player stays muted after hide and show (gain 0, context running again)',g[0] is True and g[1]==0 and g[2]=='running',g)
    ok('no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS audio hidden tab')
