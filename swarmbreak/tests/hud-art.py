"""
First play frame: the top-left box must show the head picture (life.svg) and the heart images, decoded, for each seat, at 0.2 s and 1.0 s after the first play frame; and the start button must stay disabled until those files have arrived (their downloads are slowed by 2 s here). Prints the numbers; exit 1 on FAIL.
"""
import sys,os,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
_h.acquire('swarmbreak hud-art.py',5)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1"
HUD="""()=>{const d=[...document.querySelectorAll('#hud div')];return d.map(x=>{const im=[...x.querySelectorAll('img.ic')];return [im.length,im.filter(i=>i.naturalWidth>0).length,x.getBoundingClientRect().width>0]})}"""
ENTRIES="""()=>['life.svg','heart-on.svg','heart-off.svg'].map(n=>{const e=performance.getEntries().find(x=>x.name.endsWith('/ui/'+n));return e?[n,Math.round(e.responseEnd)]:[n,null]})"""
bad=0
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':844,'height':390}).new_page();pg.set_default_navigation_timeout(120000)
    def slow(route):
        time.sleep(2);route.continue_()
    pg.route(lambda u:any(u.endswith('/ui/'+n) for n in ('life.svg','heart-on.svg','heart-off.svg')),slow)
    pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000)
    pg.wait_for_function("!document.querySelector('#go').disabled",timeout=120000)
    ent=pg.evaluate(ENTRIES);ok=all(e[1] for e in ent);print('files finished before the start button became active (name, ms):',ent,'PASS' if ok else 'FAIL (the start button was active while they were still to come)',flush=True);bad+=0 if ok else 1
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for ms in (200,1000):
        pg.wait_for_timeout(ms if ms==200 else 800);r=pg.evaluate(HUD)
        ok=bool(r) and all(x[0]>0 and x[1]==x[0] and x[2] for x in r);print(f"t={ms/1000:.1f} s after the first play frame: per seat (images, decoded, visible) {r}",'PASS' if ok else 'FAIL',flush=True);bad+=0 if ok else 1
    b.close()
finally:
    srv.shutdown();_h.release()
sys.exit(1 if bad else 0)
