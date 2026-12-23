# The boss warning on the pictures AND the sound, at the same moment, in the two-player screen (two live phones, both lanes), in co-op and in solo.
# The sound is recorded by wrapping OscillatorNode.start (the horn is built from oscillators), the picture by watching for the .bosswarn strip.
#   py -3 ogtd/tests/bosswarn_live.py
import sys,os,time,mimetypes,pathlib,re
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];LIVE='https://rj45thompson.github.io/anchor-demo/'
SHOTS='C:/Users/r_jay/.claude/games-polish/for-rj'
MIME={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.webp':'image/webp','.glb':'model/gltf-binary','.css':'text/css','.html':'text/html','.png':'image/png','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff2':'font/woff2'}
def serve(route):
    rel=route.request.url[len(LIVE):].split('?')[0]
    if rel.endswith('/') or rel=='': rel+='index.html'
    f=ROOT/rel
    if f.is_file(): route.fulfill(status=200,body=f.read_bytes(),content_type=MIME.get(f.suffix.lower()) or mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
    else: route.fulfill(status=404,body='not found')
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
INIT="""window.__osc=[];const os=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...a){window.__osc.push(performance.now());return os.apply(this,a)};
window.__strips=[];const watch=()=>new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.classList&&n.classList.contains('bosswarn'))window.__strips.push([performance.now(),window.__tick?window.__tick():null,n.getBoundingClientRect().toJSON()])}).observe(document.documentElement,{childList:true,subtree:true});
if(document.documentElement)watch();else new MutationObserver((_,o)=>{if(document.documentElement){o.disconnect();watch()}}).observe(document,{childList:true});"""
UNLOCK="import('./app/sound.js').then(s=>s.unlock())"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required"])
    def ctx(w,h,mobile=False):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile);c.route(LIVE+'**',serve);c.add_init_script(INIT);return c
    # ---- two-player screen with two live phones
    hc=ctx(915,412,True);host=hc.new_page();errs=[];host.on('pageerror',lambda e:errs.append(str(e)[:160]))
    host.goto(LIVE+'ogtd/together.html',wait_until='domcontentloaded',timeout=60000)
    host.wait_for_function('window.__mp&&__mp.phones&&__mp.phones.code',timeout=60000);code=host.evaluate('__mp.phones.code')
    host.evaluate("(()=>{window.__tick=()=>__mp.m?[__mp.m.p[0].t,__mp.m.p[1].t]:null})()")
    pcs=[]
    for i in range(2):
        pc=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);pc.route(LIVE+'**',serve);pg=pc.new_page()
        pg.goto(LIVE+f'join/#{code}',wait_until='domcontentloaded',timeout=60000);pg.wait_for_url(re.compile(r'^https://phonepad-relay\.'),timeout=30000);pcs.append(pg);pg.wait_for_timeout(1500)
    host.wait_for_function("__mp.phones.connected(0)&&__mp.phones.connected(1)",timeout=40000)
    host.mouse.click(300,300);host.evaluate(UNLOCK);host.wait_for_timeout(500)
    host.evaluate("__mp.start()");host.wait_for_function("__mp.state==='play'",timeout=10000)
    host.evaluate("(()=>{for(const g of __mp.m.p){g.lives=g.startLives=99999;g.wave=9;g.phase='break';g.timer=0}})()")
    host.wait_for_function("window.__strips.length>=2",timeout=15000);host.wait_for_timeout(600)
    s=host.evaluate("window.__strips");o=host.evaluate("window.__osc")
    ok('two-player screen: BOTH lanes draw the BOSS INCOMING strip',len(s)==2,len(s))
    ok('two-player screen: both strips appear in the same instant and the same game tick of both lanes',abs(s[0][0]-s[1][0])<120 and s[0][1] is not None and abs(s[0][1][0]-s[0][1][1])<0.2,[s[0][1],s[1][1],round(s[1][0]-s[0][0])])
    ok('two-player screen: the horn and the strip come from the same event (within 400 ms: the strip is seen after the whole event batch), and the horn plays only once (three oscillators)',len(o)>=3 and all(abs(t-s[0][0])<400 for t in o[:3]) and len(o)<=3,(len(o),[round(t-s[0][0]) for t in o[:4]]))
    ok('two-player screen: no page errors',not errs,errs[:2]);hc.close()
    # ---- co-op, phone-size picture
    cc=ctx(915,412,True);cp=cc.new_page();cerr=[];cp.on('pageerror',lambda e:cerr.append(str(e)[:160]))
    cp.goto(LIVE+'ogtd/coop.html',wait_until='domcontentloaded',timeout=60000);cp.wait_for_function('window.__coop',timeout=60000)
    cp.evaluate("(()=>{window.__tick=()=>__coop.c?__coop.c.g.t:null})()");cp.mouse.click(300,300);cp.evaluate(UNLOCK);cp.wait_for_timeout(300)
    cp.click('#bStart');cp.wait_for_timeout(800)
    cp.evaluate("(()=>{const g=__coop.c.g;g.lives=g.startLives=99999;g.wave=9;g.phase='break';g.timer=0})()")
    cp.wait_for_function("window.__strips.length>=1",timeout=15000);cp.wait_for_timeout(500)
    s=cp.evaluate("window.__strips");o=cp.evaluate("window.__osc")
    ok('co-op: one strip and one horn at the same moment',len(s)==1 and len(o)>=3 and abs(o[0]-s[0][0])<400,(len(s),len(o),round(o[0]-s[0][0]) if o else None))
    geo=cp.evaluate("""(()=>{const b=document.querySelector('.wbanner.bosswarn');if(!b)return null;const r=b.getBoundingClientRect();
      const hud=[...document.querySelectorAll('#cstats, #cseats .cp, #cbar .btn, #bPause')].map(e=>e.getBoundingClientRect()).filter(q=>q.width>0&&q.top<innerHeight*.45);
      const v=__coop.view,bd=__coop.c.g.board,pts=[];for(const l of bd.legs)for(let d=0;d<=l.len;d+=20){const k=d/l.len;pts.push(v.screen(l.ax+(l.bx-l.ax)*k,l.ay+(l.by-l.ay)*k))}
      return {hit:hud.filter(q=>r.left<q.right-.5&&r.right>q.left+.5&&r.top<q.bottom-.5&&r.bottom>q.top+.5).length,road:pts.filter(([x,y])=>x>r.left-22&&x<r.right+22&&y>r.top-22&&y<r.bottom+22).length,text:b.innerText}})()""")
    ok('co-op 915x412: the strip does not touch the HUD or the road',geo and geo['hit']==0 and geo['road']==0,geo)
    cp.screenshot(path=SHOTS+'/ogtd_bossWarn_phone.png')
    ok('co-op: no page errors',not cerr,cerr[:2]);cc.close()
    b.close()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS boss warning in two-player screen and co-op')
