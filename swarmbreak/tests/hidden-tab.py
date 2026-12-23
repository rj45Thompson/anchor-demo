# audio/hidden.js in Smashed TV: hiding the tab silences music and every AudioContext, showing it again restores only what the tab stopped; muted stays muted
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
HIDE="(h)=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))}"
with game(1280,720) as pg:
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000);pg.wait_for_timeout(1500)
    pg.evaluate("window.__ac=new AudioContext();window.__ac.resume()");pg.wait_for_timeout(300)
    playing=lambda:pg.evaluate("[...__hiddenMedia].some(m=>!m.paused)")
    ok('music playing and AudioContext running while visible',playing() and pg.evaluate("__ac.state")=='running',pg.evaluate("__ac.state"))
    pg.evaluate(f"({HIDE})(true)");pg.wait_for_timeout(500)
    ok('hidden: music paused and AudioContext suspended',not playing() and pg.evaluate("__ac.state")=='suspended',pg.evaluate("__ac.state"))
    pg.evaluate(f"({HIDE})(false)");pg.wait_for_timeout(500)
    ok('visible again: AudioContext running (the game itself paused on the way out, so it asks for Resume)',pg.evaluate("__ac.state")=='running')
    # muted stays muted
    pg.evaluate("document.querySelector('#go').click()");pg.wait_for_timeout(300)   # Resume if paused
    pg.evaluate("document.querySelector('#mute').click()");pg.wait_for_timeout(200)
    pg.evaluate(f"({HIDE})(true)");pg.wait_for_timeout(300);pg.evaluate(f"({HIDE})(false)");pg.wait_for_timeout(500)
    ok('muted stays muted after hide/show',not playing())
if bad: print('FAILED',bad);sys.exit(1)
print('PASS hidden tab audio')
