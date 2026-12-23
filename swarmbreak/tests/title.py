# the name is one constant: the page, the cover and the log prefix read it; no other string literal of the name in the script (static check, then a page check)
import sys,os,re,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
src=open(os.path.join(_h.ROOT,'swarmbreak','index.html'),encoding='utf8').read()
js=src.split('<script type="module">',1)[1]
lits=[m.start() for m in re.finditer(r"SMASHED TV",js,flags=re.I)]
bad=[]
print('name literals in the module script:',len(lits))
if len(lits)!=1: bad.append(('the name appears more than once in the script',len(lits)))
if len(re.findall(r'Smashed TV',src.split('<script',1)[0]))!=1: bad.append('static <title> fallback count')
_h.acquire('swarmbreak title.py',4)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':1280,'height':720}).new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=90000)
    r=pg.evaluate("({t:__swarm.TITLE,h1:document.querySelector('#title').textContent,doc:document.title})")
    print(r)
    if not(r['h1']==r['t'] and r['doc']=='Smashed TV'): bad.append(('page does not follow TITLE',r))
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS title in one place')
