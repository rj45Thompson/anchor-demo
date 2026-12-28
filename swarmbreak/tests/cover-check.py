"""
Start menu at 844x390 and 667x375 (touch phone): the game's name must be fully inside the viewport and no visible button may be empty (no text, no icon). Prints every visible button's text and rect, the title rect and the cover's scroll size. Exit 1 on FAIL. Files: SHOTS/smashed-cover-<LABEL>-WxH.png. env LABEL.
"""
import sys,os,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
LABEL=os.environ.get('LABEL','after')
_h.acquire('swarmbreak cover-check.py',5)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?lod=lo"
JS="""()=>{const r=e=>{const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom)]};
 const vis=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return b.width>0&&b.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden]')};
 const c=document.querySelector('#cover'),t=document.querySelector('#title');
 return {iw:innerWidth,ih:innerHeight,title:t.textContent,titleRect:r(t),scroll:[c.scrollTop,c.scrollHeight,c.clientHeight],bottom:Math.max(...[...c.querySelectorAll('button,a,p,h1')].filter(vis).map(e=>e.getBoundingClientRect().bottom)),kb:[...c.querySelectorAll('.kb')].some(vis),buttons:[...c.querySelectorAll('button')].filter(vis).map(b=>[b.id||b.dataset.d||'',b.textContent.trim(),r(b),!!b.querySelector('img,svg,canvas')])}}"""
bad=0
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in ((844,390),(667,375)):
        pg=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2).new_page();pg.route('**/void-titan/view.js',lambda r:r.abort());pg.goto(URL);pg.wait_for_timeout(3000)   # view.js never arrives: the cover as a slow phone shows it while the game loads
        r=pg.evaluate(JS);pg.screenshot(path=SHOTS+f'/smashed-cover-{LABEL}-{w}x{h}.png')
        tr=r['titleRect'];okT=bool(r['title'].strip()) and tr[1]>=0 and tr[3]<=r['ih'] and tr[0]>=0 and tr[2]<=r['iw'];empt=[x for x in r['buttons'] if not x[1] and not x[3]];small=[(x[0] or x[1],x[2][3]-x[2][1]) for x in r['buttons'] if x[2][3]-x[2][1]<40];fit=r['bottom']<=r['ih'] and r['scroll'][1]<=r['scroll'][2];nokb=not r['kb']
        print(f"{w}x{h} title '{r['title']}' rect {tr} scroll {r['scroll']} buttons {[(x[0],x[1]) for x in r['buttons']]}");print(f"  {'PASS' if okT else 'FAIL'} title inside the viewport; {'PASS' if not empt else 'FAIL'} no empty button {[x[0] for x in empt]}; {'PASS' if fit else 'FAIL'} everything on screen without scrolling (last bottom {r['bottom']:.0f} of {r['ih']}, scroll {r['scroll'][1]} vs {r['scroll'][2]}); {'PASS' if not small else 'FAIL'} every button >= 40 px high {small}; {'PASS' if nokb else 'FAIL'} no controller/keyboard lines on touch",flush=True)
        bad+=(0 if okT else 1)+(0 if not empt else 1)+(0 if fit else 1)+(0 if not small else 1)+(0 if nokb else 1);pg.close()
    pg=b.new_context(viewport={'width':1280,'height':720}).new_page();pg.route('**/void-titan/view.js',lambda r:r.abort());pg.goto(URL.replace('&lod=lo',''));pg.wait_for_timeout(2500);r=pg.evaluate(JS);ok=r['kb'];print(f"1280x720 mouse: {'PASS' if ok else 'FAIL'} controller/keyboard lines still shown",flush=True);bad+=0 if ok else 1;pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
sys.exit(1 if bad else 0)
