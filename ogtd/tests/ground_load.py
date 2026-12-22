# The board is not shown until its painted ground and road have loaded (or failed twice), and a missing picture never shows the kit's teal.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/ground_load.py
import sys,os,time,threading,http.server,functools,pathlib;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
def open_page(p,ctx_hook):
    for _ in range(600):
        try: os.mkdir(LOCK); break
        except FileExistsError: time.sleep(1)
    srv=S(('127.0.0.1',0),functools.partial(H,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    ctx=b.new_context(viewport={'width':1280,'height':720});ctx.route('**/phonepad-relay*/**',lambda r:r.abort());held=ctx_hook(ctx)
    pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/ogtd/coop.html",wait_until='domcontentloaded',timeout=60000)
    return srv,b,pg,errs,held
def close(srv,b):
    b.close();srv.shutdown()
    try: os.rmdir(LOCK)
    except OSError: pass
with sync_playwright() as p:
    # 1. the ground picture is slow: the loading screen holds, nothing is drawn, then the game starts with the picture on
    held=[]
    def hold(ctx): ctx.route('**/assets/art/grass-ground.webp',lambda r:held.append(r)); return held
    srv,b,pg,errs,_=open_page(p,hold)
    pg.wait_for_timeout(5000)
    ok('slow ground picture: the request is waiting',len(held)==1)
    ok('slow ground picture: the loading screen is still up after 5 s and no game exists yet',pg.evaluate("!!document.getElementById('loading')&&!window.__coop"))
    for r in held: r.continue_()
    pg.wait_for_function('window.__coop',timeout=90000);pg.wait_for_timeout(800)
    ok('slow ground picture: it arrived, the loading screen is gone',pg.evaluate("!document.getElementById('loading')"))
    ok('slow ground picture: the lawn is painted (picture on)',pg.evaluate("__coop.view.groundTex['grass-ground.webp'].on.value===1&&__coop.view.groundTex['road.webp'].on.value===1"))
    ok('slow ground picture: no page errors',not errs,errs[:2]);close(srv,b)
    # 2. the picture never comes: one retry, then the flat dark green; never teal
    seen=[]
    def block(ctx): ctx.route('**/assets/art/grass-ground.webp*',lambda r:(seen.append(r.request.url),r.abort())); return seen
    srv,b,pg,errs,_=open_page(p,block)
    pg.wait_for_function('window.__coop',timeout=90000);pg.wait_for_timeout(1200)
    ok('blocked ground picture: asked twice (one retry), then gave up',len(seen)==2,seen)
    ok('blocked ground picture: the game still starts, picture off',pg.evaluate("__coop.view.groundTex['grass-ground.webp'].on.value===0&&__coop.view.groundTex['grass-ground.webp'].failed===true"))
    pg.click('#bStart');pg.wait_for_timeout(1500)
    pg.screenshot(path=SHOTS+'/ogtd_ground_blocked.png')
    pts=pg.evaluate("""async()=>{const S=await import('/ogtd/rules/sim.js'),g=__coop.c.g,b=g.board,v=__coop.view,out=[];
      for(const [cx,cy] of [[5,6],[3,9],[8,9],[5,12],[2,6],[6,9]])if(!S.canPlace(g,cx,cy)){const [x,y]=v.screen((cx+.5)*b.tile,(cy+.5)*b.tile);out.push([Math.round(x),Math.round(y)])}return out}""")
    from PIL import Image;im=Image.open(SHOTS+'/ogtd_ground_blocked.png').convert('RGB')
    cols=[im.getpixel(tuple(q)) for q in pts]
    ok('blocked ground picture: the lawn is dark green, not teal (blue well under green)',len(cols)>=3 and all(g>r and b<g*0.75 for r,g,b in cols),(pts,cols))
    ok('blocked ground picture: no page errors',not errs,errs[:2]);close(srv,b)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS ground load')
