# PLAY REVIEW: the bug hunter's live.py driver (real touch, 1/2/3 foes) with the play log on (?log=1): prints every WARNING line of the log (BACKWARD, WRONGWAY, ARMS, HITCH). Original header: the bug hunter's live.py (rule/body wrong-way moments, real touch) on the local build, with a snapshot of the stick and the fighter in each 'rule' episode. py -3 brawler/tests/bodyface2.py <seconds> <WxH>
import sys, time, random, json
from playwright.sync_api import sync_playwright
import os, http.server, functools, socket, threading
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/brawler/index.html?autostart=story&log=1'
SECS=int(sys.argv[1]) if len(sys.argv)>1 else 100
JS_SETUP="""(n)=>{const S=__suds,g=S.g,C=S.core;const p=g.players[0];p.hp=1e7;
 
 const have=g.fighters.filter(f=>f.team===1&&f.state!=='ko').length;
 for(let i=have;i<n;i++){const e=C.spawnForTest(g,'baker',p.x+(i%2?-1:1)*(1.6+i),p.z+(i-1)*.5);e.hp=1e7;e.max=1e7;}
 window.__bad=[];window.__cur={};window.__stickCmd=0;
 const chk=(k,bad,t)=>{const c=window.__cur;if(bad){if(c[k]==null)c[k]=t;}else{if(c[k]!=null&&t-c[k]>0.35)window.__bad.push({k,dur:+(t-c[k]).toFixed(2),t:+t.toFixed(1),state:p.state});c[k]=null;}};
 const t0=performance.now();
 const loop=()=>{const t=(performance.now()-t0)/1000;const pu=S.view.puppets.get(p.id);
  const s=window.__stickCmd; const foes=g.fighters.filter(f=>f.team===1&&!['ko','held'].includes(f.state)&&!(f.state==='down'&&f.y<=0.4)&&!f.away&&Math.abs(f.x-p.x)>=0.25);
  foes.sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x));
  const free=(p.state==='walk'||p.state==='idle');
  let want=0; if(Math.abs(s)>0.15) want=Math.sign(s); else if(foes[0]&&Math.abs(foes[0].x-p.x)<12&&1) want=Math.sign(foes[0].x-p.x);
  if(!free){window.__cur.rule=null;window.__cur.body=null;}
  {const kn=document.querySelector('#stick i'),tr=kn&&kn.style.transform.match(/-?[\\d.]+/);const R=document.querySelector('#stick').clientWidth*0.36;const bad=free&&want!==0&&p.face!==want;if(bad)window.__rs={s,want,face:p.face,knob:+(((tr?+tr[0]:0))/R).toFixed(2),st:p.state,foe:foes[0]&&+(foes[0].x-p.x).toFixed(1),n:foes.length,turnT:p.turnT,landT:p.landT,bstun:p.bstun,held:p.held,blk:!!p.hold};chk('rule',bad,t);if(window.__bad.length&&!window.__bad[window.__bad.length-1].rs&&window.__rs)window.__bad[window.__bad.length-1].rs=window.__rs;}
  if(pu&&free){const y=pu.root.rotation.y;const drawn=Math.cos(y)>0?1:-1;chk('body',drawn!==p.face,t);}
  requestAnimationFrame(loop);};loop();}"""
res={}
with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True)
  for (w,h) in [tuple(map(int,sys.argv[2].split("x")))]:
   for n in (1,2,3):
    c=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True); pg=c.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:120]))
    pg.goto(URL,wait_until='load'); pg.wait_for_function('window.__suds&&__suds.g',timeout=90000); time.sleep(2)
    for _ in range(4):
      try: pg.click('text=SKIP',timeout=700)
      except Exception: pass
    for _ in range(40):
      if pg.evaluate("()=>{const e=document.querySelector('#stick');return !!e&&e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=='hidden'&&__suds.mode==='play'}"): break
      for sel in ('text=SKIP','text=Skip','text=START','text=OK'):
        try: pg.click(sel,timeout=300)
        except Exception: pass
      time.sleep(0.5)
    ok=pg.evaluate("()=>{const e=document.querySelector('#stick');return !!e&&e.getBoundingClientRect().width>0&&__suds.mode==='play'}")
    print('READY' if ok else 'NOT READY','mode',pg.evaluate("()=>__suds.mode"),w,h,'foes',n,flush=True)
    if not ok:
      pg.screenshot(path=f'C:/Users/r_jay/AppData/Local/Temp/notready_{w}x{h}.png'); print('stopped: screenshot saved',flush=True); b.close(); sys.exit(2)
    pg.evaluate(JS_SETUP,n)
    z=pg.locator('#stick').bounding_box() or pg.locator('#stickZone').bounding_box(); cx,cy=z['x']+z['width']/2,z['y']+z['height']/2; r=z['width']*0.36
    sz=pg.locator('#stickZone')
    cdp=c.new_cdp_session(pg)
    def ev(typ,x,y,pid=3):
      T={'pointerdown':'touchStart','pointermove':'touchMove','pointerup':'touchEnd'}[typ]
      cdp.send('Input.dispatchTouchEvent',{'type':T,'touchPoints':([] if T=='touchEnd' else [{'x':x,'y':y,'id':pid}])})
    rnd=random.Random(1000+n+w); t0=time.time(); down=False; nxt=0; hitnext=t0+8; blurnext=t0+35; blurs=[]
    while time.time()-t0<SECS:
      now=time.time()
      if now>=nxt:
        m=rnd.choice([0,0.25,0.35,0.5,0.8,0.0]); d=rnd.choice([-1,1]); nxt=now+0.4+rnd.random()*1.4
        if m==0:
          if down: ev('pointerup',cx,cy); down=False
          pg.evaluate("window.__stickCmd=0")
        else:
          if not down: ev('pointerdown',cx+d*m*r,cy); down=True
          else: ev('pointermove',cx+d*m*r,cy)
          pg.evaluate("(v)=>window.__stickCmd=v",d*m)
        if rnd.random()<0.3: pg.evaluate("()=>{const p=__suds.g.players[0];if(p.state==='idle'||p.state==='walk')__suds.core.damage(__suds.g,p,3,-p.face,2,false,null)}")
      if now>=blurnext:
        blurnext=now+40
        if not down: ev('pointerdown',cx+0.6*r,cy); down=True; pg.evaluate("()=>window.__stickCmd=0.6")
        pg.evaluate("()=>window.dispatchEvent(new Event('blur'))"); time.sleep(.2)
        a=pg.evaluate("()=>__suds.g.players[0].x"); time.sleep(.8); b2=pg.evaluate("()=>__suds.g.players[0].x")
        ev('pointerup',cx,cy); down=False; pg.evaluate("()=>window.__stickCmd=0")   # finger lifted after the app switch
        time.sleep(.3); ev('pointerdown',cx-0.6*r,cy); down=True; pg.evaluate("()=>window.__stickCmd=-0.6"); time.sleep(.6)
        x1=pg.evaluate("()=>__suds.g.players[0].x"); time.sleep(.5); x2=pg.evaluate("()=>__suds.g.players[0].x")
        blurs.append({'driftAfterBlurWithFingerDown':round(b2-a,2),'newTouchMovesLeft':round(x2-x1,2)})
      time.sleep(0.05)
    bad=pg.evaluate("()=>window.__bad"); res[f'{w}x{h}_foes{n}']={'log':pg.evaluate("()=>window.__sudsLog.filter(l=>l.includes('WARNING')||l.includes('HITCH')).slice(0,60)"),'logLines':pg.evaluate("()=>window.__sudsLog.length"),'bad':bad,'blur':blurs,'errors':errs[:3]}
    c.close()
  b.close()
print(json.dumps(res,indent=1))
