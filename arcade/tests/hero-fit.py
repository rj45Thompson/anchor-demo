# 12-23: every hero (and none below scale 0.8), upright 390x844 at the start place: its projected box lies fully inside the picture (lobby.js fitHero scales the wide ones down)
import functools, http.server, socketserver, threading, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent.parent
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}
    def log_message(self,*a):pass
class S(socketserver.ThreadingTCPServer): daemon_threads=True
srv=S(('127.0.0.1',0),functools.partial(H,directory=str(ROOT)));threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{srv.server_address[1]}/'
UA='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36'
BOX="""(ch)=>new Promise(async res=>{const L=__arcade.lobby,me=L.me,cam=__arcade.view.showcase.camera,T=__arcade.view.showcase.THREE;L.setHero(ch,false);
 for(let i=0;i<300&&!(me.heroCh===ch&&me.hero&&me.hero.group.parent);i++)await new Promise(r=>setTimeout(r,100));
 await new Promise(r=>setTimeout(r,9000));cam.updateMatrixWorld();
 const bb=new T.Box3();me.hero.group.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh||o.isSkinnedMesh){o.geometry.computeBoundingBox&&0}});bb.setFromObject(me.hero.group,true);
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const x of [bb.min.x,bb.max.x])for(const y of [bb.min.y,bb.max.y])for(const z of [bb.min.z,bb.max.z]){const p=new T.Vector3(x,y,z).project(cam);const px=(p.x+1)/2*innerWidth,py=(1-p.y)/2*innerHeight;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py)}
 res({ch,box:[x0,y0,x1,y1].map(Math.round),scale:+me.hero.group.scale.x.toFixed(2)})})"""
with sync_playwright() as p:
    br=p.chromium.launch(channel='chrome',args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    c=br.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,user_agent=UA); c.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg=c.new_page(); pg.goto(BASE+'arcade/?offline'); pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null',timeout=120000); pg.wait_for_timeout(3000)
    lst=pg.evaluate("import('../arcade/profile.js').then(m=>m.AVATARS)")
    bad=0
    for ch in lst:
        r=pg.evaluate(BOX,ch); ins=r['box'][0]>=0 and r['box'][2]<=390 and r['box'][1]>=0 and r['box'][3]<=844 and r['scale']>=0.8
        bad+=not ins; print(('ok  ' if ins else 'OUT ')+json.dumps(r),flush=True)
    print('hero fit: ok' if not bad else f'FAIL hero fit ({bad} heroes out of the picture)'); br.close(); sys.exit(1 if bad else 0)
