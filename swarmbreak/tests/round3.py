# panels (P1 top left, room plate top right as one small line, no overlap at 844x390 / 915x412), the player's ghost pass through a pile, pile spawns from three sides,
# prizes (half size, shrink under the player, names only for the expensive ones), helmet colours by type
import sys,os,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak round3.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for W,H in ((844,390),(915,412)):
        pg=b.new_context(viewport={'width':W,'height':H}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(BASE+'?room=4');pg.wait_for_function("window.__swarm&&__swarm.state==='play'",timeout=120000)
        for _ in range(90):
            if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
            pg.wait_for_timeout(1000)
        pg.wait_for_timeout(2500)
        r=pg.evaluate("""(()=>{const q=(s)=>document.querySelector(s).getBoundingClientRect(),h=q('#hud div'),rm=q('#room');return {p1:[h.left,h.top],room:[rm.left,rm.top,rm.right,rm.bottom],h:rm.height,iw:innerWidth,txt:document.querySelector('#room').textContent}})()""")
        ok(f'{W}x{H}: P1 plate top left, room plate top right in one small line',r['p1'][0]<80 and r['room'][2]>r['iw']-30 and r['h']<44,r)
        ok(f'{W}x{H}: the room plate reads like "4/10 53 LEFT"',__import__('re').match(r'^\d+/\d+ \d+ LEFT$',r['txt']) is not None,r['txt'])
        ov=pg.evaluate("""(()=>{const R=(e)=>e.getBoundingClientRect(),room=R(document.querySelector('#room')),out=[];for(const e of document.querySelectorAll('#hud div,#pauseBtn')){if(e.id==='pauseBtn'&&e.hidden)continue;const a=R(e);if(a.left<room.right&&room.left<a.right&&a.top<room.bottom&&room.top<a.bottom)out.push(e.className||e.id||'hud')}return out})()""")
        ok(f'{W}x{H}: nothing overlaps the room plate',not ov,ov)
        # ghost + helmets + items on the first size only
        if W==844:
            g=pg.evaluate("""(()=>{const s=__swarm,P=s.players[0];P.inv=1e9;P.x=0;P.z=0;for(let i=0;i<8;i++)s.addFoe('grunt',s.DOORS[i%4]);for(const f of s.foes){f.x=(Math.random()-.5)*3;f.z=(Math.random()-.5)*3;f.hp=1e9;f.k={...f.k,speed:0}}return P.a.ghost.length})()""")
            pg.wait_for_timeout(700)
            vis=pg.evaluate("__swarm.players[0].a.ghost.some(g=>g.visible)")
            ok('the player has a ghost pass (one extra mesh sharing the skeleton) and it shows while the crowd is round him',g>=1 and vis,(g,vis))
            pg.evaluate("(()=>{const s=__swarm;s.queue.length=0;for(const f of s.foes)f.hp=0})()")
            try: pg.wait_for_function("!__swarm.players[0].a.ghost.some(g=>g.visible)",timeout=15000)
            except Exception: pass
            ok('and hides again when the crowd is gone',pg.evaluate("!__swarm.players[0].a.ghost.some(g=>g.visible)"))
            hc=pg.evaluate("""(()=>{const s=__swarm,out={};for(const k of ['sprinter','gunner','grunt','brute']){const a=s.pool(k)[0];let u=null;a.g.traverse(o=>{if(o.isMesh&&!u){const m=[].concat(o.material)[0];u=m.customProgramCacheKey?m.customProgramCacheKey():null}});out[k]=u}return out})()""")
            ok('each foe type has its own helmet shader key',len(set(hc.values()))==4,hc)
            it=pg.evaluate("""(async()=>{const s=__swarm,P=s.players[0],m=await import('/swarmbreak/prizes.js');s.room=0;P.x=0;P.z=0;P.inv=1e9;
              const a=s.addItem('pizza',4000,6,6),b=s.addItem('jetski',12000,-6,6),c=s.addItem('gnome',1500,0,.2);c.g.position.set(.3,.7,0);
              const lab=(i)=>{let n=0;i.g.traverse(o=>{if(o.isSprite&&o.scale.x>1.2&&o.scale.y<.8)n++});return n};
              s.tickItems(.016);return {cheapLabel:lab(a),dearLabel:lab(b),underScale:c.g.scale.x,farScale:a.g.scale.x}})()""")
            ok('names only for the expensive prizes',it['cheapLabel']==0 and it['dearLabel']>=1,it)
            ok('loot under the player shrinks away, loot far away stays full size',it['underScale']<.4 and it['farScale']==1,it)
        pg.context.close()
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS round 3')
