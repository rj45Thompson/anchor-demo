# What is drawn: renderer.info (triangles, draw calls) per frame plus a breakdown by owner and by repeated geometry, at wave 1 and wave 30 (4 seats),
# on the desktop path (1280x720) and the phone path (915x412, 844x390, 390x844 touch). Frames go to $SHOTS. With --budget it fails when over budget.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/perf_profile.py TAG [--budget] [--quick]
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
tag=sys.argv[1] if len(sys.argv)>1 and not sys.argv[1].startswith('--') else 'x'
BUDGET='--budget' in sys.argv
# triangles and draw calls per frame, counting the shadow pass where there is one (renderer.info adds the passes of one render() call)
LIMIT={'desktop':{'tris':600000,'calls':360},'phone':{'tris':500000,'calls':330}}
STAGE="""async (cfg)=>{
  const S=await import('/ogtd/rules/sim.js');const g=__coop.c.g;
  g.gold=1e7;g.lives=9999;g.startLives=9999;for(const e in g.elem)g.elem[e]=3;
  const fam=['ARCHER','CANNON','ARCHER','CANNON','FIRE 1','ARCHER'];let k=0,n=0;const b=g.board;
  for(let cy=0;cy<b.rows&&n<cfg.towers;cy++)for(let cx=0;cx<b.cols&&n<cfg.towers;cx++){
    if(S.canPlace(g,cx,cy))continue;const near=b.path.some(p=>{const[a,c]=p.split(',').map(Number);return Math.abs(a-cx)+Math.abs(c-cy)===2});
    if(!near||(cx+cy)%2)continue;const r=S.command(g,{c:'build',type:'ARCHER',cx,cy});if(!r.ok)continue;
    const t=g.towers.find(t=>t.id===r.id);t.type=fam[k++%fam.length];t.busy=0;t.invested=100;n++}
  if(cfg.wave>1){g.wave=cfg.wave-1;g.phase='break';g.timer=0;g.interest.on=false}
  return n}"""
PROBE="""()=>new Promise(res=>{requestAnimationFrame(()=>requestAnimationFrame(()=>{
  const v=__coop.view,info=v.r.info.render,own=new Map();
  for(const [k,m] of [['towers',v.towers],['creeps',v.creeps]])for(const e of m.values())e.obj.traverse(o=>own.set(o,k));
  v.board.traverse(o=>{if(!own.has(o))own.set(o,'board')});
  const cat={},geo={};let vis=0;
  v.scene.traverseVisible(o=>{if(!o.isMesh&&!o.isSprite)return;let p=o,c='other';while(p){if(own.has(p)){c=own.get(p);break}p=p.parent}
    const g=o.geometry,one=g?((g.index?g.index.count:g.attributes.position.count)/3):2,t=one*(o.isInstancedMesh?o.count:1);
    cat[c]=cat[c]||{meshes:0,tris:0};cat[c].meshes++;cat[c].tris+=t;vis++;
    const key=(g?g.uuid.slice(0,6):'sprite')+' '+(o.name||o.parent&&o.parent.name||'');geo[key]=geo[key]||{n:0,tris:0,each:Math.round(one)};geo[key].n+=o.isInstancedMesh?o.count:1;geo[key].tris+=t});
  const top=Object.entries(geo).sort((a,b)=>b[1].tris-a[1].tris).slice(0,6).map(([k,x])=>`${k}: x${x.n} @${x.each} = ${Math.round(x.tris)}`);
  res({tris:info.triangles,calls:info.calls,visibleMeshes:vis,byOwner:Object.fromEntries(Object.entries(cat).map(([k,x])=>[k,[x.meshes,Math.round(x.tris)]])),top,creeps:__coop.c.g.creeps.length,m3d:[...v.creeps.values()].filter(e=>e.m3d).length,sprites:[...v.creeps.values()].filter(e=>e.sprite).length,geometries:v.r.info.memory.geometries,textures:v.r.info.memory.textures})}))})"""
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
runs=[('desktop','pc',1280,720,False),('phone','phone_land',915,412,True)]
if '--quick' not in sys.argv: runs+=[('phone','phone_short',844,390,True),('phone','phone_port',390,844,True)]
out={}
for kind,name,w,h,m in runs:
    for seats,wave,towers,wait in ((1,1,0,1500),(4,30,16,6500)):
        with coop(w,h,m) as pg:
            pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(120)
            for i in range(seats-1 if seats>1 else 0):
                pg.evaluate(f"window.__pads[{i}]={{down:[0]}}");pg.wait_for_timeout(110);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(110)
            if seats>1: pg.click('#bJoinScreen');pg.wait_for_timeout(200)
            pg.click('#bStart');pg.wait_for_timeout(900)
            pg.evaluate(STAGE,{'wave':wave,'towers':towers});pg.wait_for_timeout(wait)
            r=pg.evaluate(PROBE);pg.screenshot(path=f'{SHOTS}/ogtd_{tag}_perf_{name}_w{wave}_{seats}seat.png')
            out[f'{name} wave{wave} {seats}seat']=r
            print(f'{name} {w}x{h} wave {wave} {seats} seat(s): {r["tris"]} tris, {r["calls"]} calls, {r["visibleMeshes"]} meshes, creeps {r["creeps"]} (3D {r["m3d"]}, sprites {r["sprites"]})  by owner {r["byOwner"]}')
            for t in r['top'][:4]: print('      ',t)
            if BUDGET:
                L=LIMIT[kind]
                ok(f'{name} wave{wave} {seats}seat: triangles {r["tris"]} <= {L["tris"]}',r['tris']<=L['tris'])
                ok(f'{name} wave{wave} {seats}seat: draw calls {r["calls"]} <= {L["calls"]}',r['calls']<=L['calls'])
            ok(f'{name} wave{wave}: no page errors',not pg.errs,pg.errs[:2])
json.dump(out,open(f'{SHOTS}/ogtd_{tag}_perf.json','w'),indent=1)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS perf profile')
