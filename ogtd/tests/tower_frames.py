# Towers and gold popups under real load: wave 20 with eight towers and plenty of kills, at 915x412 and 1280x720.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/tower_frames.py TAG   -> $SHOTS/ogtd_TAG_towers_<WxH>.png
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
tag=sys.argv[1] if len(sys.argv)>1 else 'x'
STAGE="""async ()=>{
  const S=await import('/ogtd/rules/sim.js');const g=__coop.c.g;
  g.gold=1e7;g.lives=9999;g.startLives=9999;for(const e in g.elem)g.elem[e]=3;
  const fam=['ARCHER','CANNON','FIRE 2','WATER 2','NATURE 2','EARTH 2','LIGHT 2','DARK 2'];let k=0,n=0;const b=g.board;
  for(let cy=0;cy<b.rows&&n<8;cy++)for(let cx=0;cx<b.cols&&n<8;cx++){
    if(S.canPlace(g,cx,cy))continue;const near=b.path.some(p=>{const[a,c]=p.split(',').map(Number);return Math.abs(a-cx)+Math.abs(c-cy)===2});
    if(!near||(cx+cy)%2)continue;const r=S.command(g,{c:'build',type:'ARCHER',cx,cy});if(!r.ok)continue;
    const t=g.towers.find(t=>t.id===r.id);t.type=fam[k++%fam.length];t.busy=0;t.invested=100;n++}
  g.wave=19;g.phase='break';g.timer=0;g.interest.on=false;return n}"""
for w,h,m in ((915,412,True),(1280,720,False)):
    with coop(w,h,m) as pg:
        pg.click('#bStart');pg.wait_for_timeout(900)
        pg.evaluate(STAGE);pg.wait_for_timeout(9000)
        # a burst of kills so gold popups pile up
        pg.evaluate("(()=>{const g=__coop.c.g;for(const c of g.creeps.slice(0,14)){c.hp=1;c.stunUntil=0}})()");pg.wait_for_timeout(450)
        pg.screenshot(path=f'{SHOTS}/ogtd_{tag}_towers_{w}x{h}.png')
        print(w,h,'fx on screen',pg.evaluate("__coop.view.fx.map(f=>f.k).reduce((a,k)=>(a[k]=(a[k]||0)+1,a),{})"),'errors',pg.errs[:2])
