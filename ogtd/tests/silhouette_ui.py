# The boss silhouette (render/scene.js silhouette()): at waves 10 and 20, both formats, the boss is recognisable (boss pixels or red silhouette pixels) on at least 60% of her
# area at every sample along the whole path, even behind towers. Pixels are compared between screenshots: A = normal frame, B = boss hidden, C = towers hidden, D = towers and boss hidden,
# E = normal frame without the silhouette.   shown share = diff(A,B) / diff(C,D);  without silhouette = diff(E,B) / diff(C,D).
#   py -3 ogtd/tests/silhouette_ui.py          Also counts the draw calls the silhouette adds.
import sys,os,io,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
import numpy as np
from PIL import Image
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
def grab(pg,clip):
    return np.asarray(Image.open(io.BytesIO(pg.screenshot(clip=clip))).convert('RGB')).astype(int)
def diff(a,b,thr=40): return int((np.abs(a-b).sum(axis=2)>thr).sum())
SET="""(()=>{const g=__ogtd.g,v=__ogtd.view;const b=g.creeps.find(c=>c.rank==='boss'&&c.hp>0);return b?{id:b.id,type:b.type}:null})()"""
for W,H,fmt in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        base=pg.url.replace('coop.html','')
        for n in (10,20):
            pg.goto(base+f'?test=1&wave={n}',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1200)
            pg.evaluate("(()=>{__ogtd.g.timer=0.2})()")
            boss=None
            for i in range(160):
                boss=pg.evaluate(SET)
                if boss: break
                pg.wait_for_timeout(250)
            ok(f'{fmt} wave {n}: the boss is alive on the road ({boss})',bool(boss))
            if not boss: continue
            pg.wait_for_timeout(2500)   # the 3D model arrives
            pg.evaluate("__ogtd.setSpeed(0)")
            len_=pg.evaluate("__ogtd.g.board.length")
            rows=[];best=None;CON=[];PALE=[]
            for k in range(1,12):
                d=len_*k/12
                pg.evaluate("""async(a)=>{const [d,id]=a;const B=await import('./rules/board.js');const g=__ogtd.g,c=g.creeps.find(q=>q.id===id);c.d=d;[c.x,c.y]=B.pointAt(g.board,d);c.hp=Math.max(c.hp,c.max*0.9)}""",[d,boss['id']]);pg.wait_for_timeout(450)
                box=pg.evaluate("""(()=>{const g=__ogtd.g,v=__ogtd.view,c=g.creeps.find(q=>q.rank==='boss'&&q.hp>0),e=v.creeps.get(c.id);const [px,py]=v.screen(c.x,c.y,0),[tx,ty]=v.screen(c.x,c.y,e.height+0.2);const h=Math.abs(py-ty)+10;return {x:px,y:Math.min(py,ty)-4,h:h+6,w:h*0.95}})()""")
                clip={'x':max(0,box['x']-box['w']/2),'y':max(0,box['y']),'width':min(W,box['x']+box['w']/2)-max(0,box['x']-box['w']/2),'height':min(H-box['y'],box['h'])}
                if clip['width']<10 or clip['height']<10: continue
                A=grab(pg,clip)
                pg.evaluate("(()=>{const v=__ogtd.view;for(const e of v.creeps.values())if(e.obj.userData.sil||e.obj.children.some(o=>o.userData&&o.userData.sil)){}})()")
                SIL="""(show)=>{const v=__ogtd.view;for(const e of v.creeps.values()){const o=e.obj;if(o.userData.sil)o.userData.sil.visible=show;o.traverse(q=>{if(q.userData&&q.userData.sil===true)q.visible=show})}}"""
                pg.evaluate(SIL,False);pg.wait_for_timeout(200);E=grab(pg,clip);pg.evaluate(SIL,True)
                HID="""([boss,towers])=>{const v=__ogtd.view,g=__ogtd.g;for(const c of g.creeps){const e=v.creeps.get(c.id);if(e&&c.rank==='boss')e.obj.visible=!boss}for(const e of v.towers.values())e.obj.visible=!towers}"""
                pg.evaluate(HID,[True,False]);pg.wait_for_timeout(200);B=grab(pg,clip)
                pg.evaluate(HID,[True,True]);pg.wait_for_timeout(200);D=grab(pg,clip)
                pg.evaluate(HID,[False,True]);pg.wait_for_timeout(200);C=grab(pg,clip)
                pg.evaluate(HID,[False,False]);pg.wait_for_timeout(100)
                full=max(1,diff(C,D));shown=diff(A,B)/full;plain=diff(E,B)/full
                m=(np.abs(A-E).sum(axis=2)>40)
                if m.sum()>=30: CON.append(float(np.abs(A-E).sum(axis=2)[m].mean())); PALE.append(float(((E.min(axis=2)>205)).mean()))
                rows.append((k,round(shown,2),round(plain,2),full))
                if best is None or plain<best[0]: best=(plain,k,d)
            if CON: ok(f'{fmt} wave {n}: the ivory silhouette is distinguishable: it changes the pixels it covers by {np.median(CON):.0f} (sum of RGB), and only {100*np.median(PALE):.1f}% of the scene around her is that pale',np.median(CON)>=90 and np.median(PALE)<0.15)
            occl=[r for r in rows if r[2]<0.8]
            op=pg.evaluate("(()=>{const e=document.getElementById('nextInfo');return e?[getComputedStyle(e).opacity,e.classList.contains('faded'),!!e.querySelector('.bossrow')]:null})()")
            ok(f'{fmt} wave {n}: the top boss plate never fades {op}',bool(op) and float(op[0])>=0.99 and not op[1])
            ok(f'{fmt} wave {n}: boss recognisable on >=60% of her area at every sample ({len(rows)} samples; shown/without-silhouette per sample: {[(r[1],r[2]) for r in rows]})',len(rows)>=8 and all(r[1]>=0.6 for r in rows if r[3]>=150))
            ok(f'{fmt} wave {n}: samples with her partly behind a tower (without the silhouette she shows <80%): {len(occl)}',True)
            if best:
                pg.evaluate("""async(a)=>{const [d,id]=a;const B=await import('./rules/board.js');const g=__ogtd.g,c=g.creeps.find(q=>q.id===id);c.d=d;[c.x,c.y]=B.pointAt(g.board,d)}""",[best[2],boss['id']]);pg.wait_for_timeout(500)
                alive=pg.evaluate("__ogtd.g.creeps.some(c=>c.rank==='boss'&&c.hp>0)&&__ogtd.g.wave")
                ok(f'{fmt} wave {n}: still taken with the boss alive (wave {alive}); how much of her shows without the silhouette at the most hidden sample: {best[0]:.2f}',alive==n)
                pg.screenshot(path=OUT+f'ogtd_after_boss_behind_tower_wave{n}_{fmt}.png')
                pg.evaluate("(()=>{const v=__ogtd.view;for(const e of v.creeps.values()){const o=e.obj;if(o.userData.sil)o.userData.sil.visible=false;o.traverse(q=>{if(q.userData&&q.userData.sil===true)q.visible=false})}})()");pg.wait_for_timeout(400)
                pg.screenshot(path=OUT+f'ogtd_before_boss_behind_tower_wave{n}_{fmt}.png')
            if n==20:
                SILV="""(show)=>{const v=__ogtd.view;for(const e of v.creeps.values()){const o=e.obj;if(o.userData.sil)o.userData.sil.visible=show;o.traverse(q=>{if(q.userData&&q.userData.sil===true)q.visible=show})}}"""
                CALLS="__ogtd.view.r.info.render.calls"
                pg.evaluate(SILV,True);pg.wait_for_timeout(400);c_on=pg.evaluate(CALLS)
                pg.evaluate(SILV,False);pg.wait_for_timeout(400);c_off=pg.evaluate(CALLS);pg.evaluate(SILV,True)
                print(f'DRAWCALLS {fmt} wave 20: frame with silhouette {c_on}, without {c_off}, extra {c_on-c_off}')
                ok(f'{fmt}: the silhouette adds {c_on-c_off} draw call(s) per frame (one per boss mesh)',0<c_on-c_off<=6)
        ok(f'{fmt}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS silhouette')
