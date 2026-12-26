# Landscape left edge: how far left do tall (level 3 / pure) towers on the first row reach on screen, and how big is a square.  Stills for the producer.
#   py -3 ogtd/tests/edge_check.py before|after
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
TAG=sys.argv[1] if len(sys.argv)>1 else 'after'
MEASURE="""(async()=>{const T=await import('three');const v=__ogtd.view,out=[];
 for(const [id,e] of v.towers){const t=__ogtd.g.towers.find(x=>x.id===id);const b=new T.Box3().setFromObject(e.obj);let mn=1e9,mx=-1e9,my=1e9;
  for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const p=new T.Vector3(x,y,z).project(v.cam);const sx=(p.x+1)/2*v.w,sy=(1-p.y)/2*v.h;mn=Math.min(mn,sx);mx=Math.max(mx,sx);my=Math.min(my,sy)}
  out.push({type:t.type,cx:t.cx,cy:t.cy,left:Math.round(mn*10)/10,right:Math.round(mx*10)/10,top:Math.round(my*10)/10})}
 return out})()"""
res={}
for W,H,fmt in ((915,412,'landscape'),(844,390,'landscape844')):
    with coop(W,H,True) as pg:
        pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(1200)
        pg.evaluate("(()=>{__ogtd.closeModal();const g=__ogtd.g;g.gold=9999;g.lives=60;for(const e in g.elem)g.elem[e]=3;g.timer=99;g.towers.length=0;const S=__ogtd.S;for(const [typ,cx,cy] of [['FIRE 3',1,0],['FIRE+WATER 3',4,0],['FIRE PURE',8,0],['EARTH 3',2,3],['LIGHT 3',6,3],['FIRE 3',3,16],['WATER 3',7,16]]){const t=S.makeTower(g,typ,cx,cy);t.busy=0;g.towers.push(t)}})()");pg.wait_for_timeout(2500)
        m=pg.evaluate(MEASURE);cells=pg.evaluate("(()=>{const t=__ogtd.tapTargets();const c=t.cells.find(x=>x.cx===5&&x.cy===8)||t.cells[0];return {w:c.w,h:c.h}})()")
        left=min(x['left'] for x in m if x['cy']==0);res[fmt]={'min_left_row0':left,'min_left_all':min(x['left'] for x in m),'max_right_all':max(x['right'] for x in m),'cell':cells,'screen':[W,H]}
        pg.screenshot(path=OUT+f'ogtd_{TAG}_edge_{W}x{H}.png')
print('EDGE',TAG,json.dumps(res))
