# Monsters, juice and frame time in headless Chrome: a showcase of every monster, wave 20 and a 4-seat wave 30 on PC and on phone
# viewports (390x844 portrait, 844x390 landscape, touch = the low sprite sheet). Frames go to $SHOTS (default games-polish/for-rj; never git).
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/coop_wave.py [--quick]
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
def tap(pg,i,btn,ms=110):
    pg.evaluate(f"window.__pads[{i}]={{down:[{btn}]}}");pg.wait_for_timeout(ms);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(ms)
def start(pg,seats):
    pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(150)
    for i in range(seats-1 if seats>1 else 0): tap(pg,i,0)
    if seats>1: pg.click('#bJoinScreen');pg.wait_for_timeout(200)
    pg.click('#bStart');pg.wait_for_timeout(900)
STAGE="""async (cfg)=>{
  const S=await import('/ogtd/rules/sim.js');const g=__coop.c.g;
  g.gold=1e7;g.lives=9999;g.startLives=9999;for(const e in g.elem)g.elem[e]=3;
  const fam=['ARCHER','CANNON','ARCHER','CANNON','FIRE 1','ARCHER'];
  let k=0,n=0;const b=g.board;
  for(let cy=0;cy<b.rows&&n<cfg.towers;cy++)for(let cx=0;cx<b.cols&&n<cfg.towers;cx++){
    if(S.canPlace(g,cx,cy))continue;const near=b.path.some(p=>{const[a,c]=p.split(',').map(Number);return Math.abs(a-cx)+Math.abs(c-cy)===2});
    if(!near||(cx+cy)%2)continue;const r=S.command(g,{c:'build',type:'ARCHER',cx,cy});if(!r.ok)continue;
    const t=g.towers.find(t=>t.id===r.id);t.type=fam[k++%fam.length];t.busy=0;t.invested=100;n++}
  g.wave=cfg.wave-1;g.phase='break';g.timer=0;g.interest.on=false;
  return n}"""
SHOW="""async ()=>{
  const S=await import('/ogtd/rules/sim.js');const g=__coop.c.g;const b=g.board;
  g.phase='idle';g.towers.length=0;g.creeps.length=0;
  const kinds=['runner','brute','flyer','medic','splitter','burrower','warden','mini','bossBrute','bossQueen','bossWyrm','bossWarlord','bossTitan'];
  const pts=[];for(const l of b.legs){for(let d=0;d<l.len;d+=l.len/ (l.len>1500?6:1.01)){const k=d/l.len;pts.push([l.ax+(l.bx-l.ax)*k,l.ay+(l.by-l.ay)*k,l])}}
  kinds.forEach((t,i)=>{const boss=t.startsWith('boss');const c=S.spawnCreep(g,{wave:1,armor:'composite',hp:1000,type:t,rank:boss?'boss':'wave',fly:t==='flyer'||t==='bossWyrm',shield:t==='warden'?500:0,aura:t==='medic',spd:1});
    c.stunUntil=1e9;c.shield=t==='warden'?400:0;c.shieldMax=t==='warden'?500:0;const p=pts[(i*2+1)%pts.length];c.x=p[0]+(i%2?40:-40);c.y=p[1];});
  return kinds.length}"""
PERF="""()=>new Promise(res=>{const d=[];let l=performance.now(),n=0;const f=t=>{d.push(t-l);l=t;if(++n<150)requestAnimationFrame(f);else{d.shift();d.sort((a,b)=>a-b);const v=__coop.view;res({p50:d[d>>1],p95:d[Math.floor(d.length*.95)],max:d[d.length-1],calls:v.r.info.render.calls,tris:v.r.info.render.triangles,creeps:__coop.c.g.creeps.length,sprites:[...v.creeps.values()].filter(e=>e.sprite||e.m3d).length,m3d:[...v.creeps.values()].filter(e=>e.m3d).length,wave:__coop.c.g.wave,towers:__coop.c.g.towers.length,lives:__coop.c.g.lives})}};requestAnimationFrame(f)})"""
quick='--quick' in sys.argv
def scene(tag,w,h,mobile,seats,wave,towers,run_ms):
    with coop(w,h,mobile) as pg:
        start(pg,seats)
        ok(f'{tag}: {seats} seat(s) playing',pg.evaluate("__coop.state")=='play' and pg.evaluate("__coop.c.n")==seats)
        n=pg.evaluate(STAGE,{'wave':wave,'towers':towers});pg.wait_for_timeout(run_ms)
        pg.screenshot(path=f'{SHOTS}/ogtd_{tag}.png')
        r=pg.evaluate(PERF);print('     perf',json.dumps({k:(round(v,1) if isinstance(v,float) else v) for k,v in r.items()}))
        ok(f'{tag}: wave {r["wave"]} is on screen with monsters',r['creeps']>=8 and r['wave']>=wave,r)
        ok(f'{tag}: painted sprites are drawn',r['sprites']>=3,r['sprites'])
        ok(f'{tag}: frame time p95 under 50 ms ({r["p95"]:.1f}) headless on this GPU',r['p95']<50)
        pg.evaluate("document.querySelector('.wbanner')");
        ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
        return r
with coop(1280,720) as pg:
    start(pg,1);pg.evaluate(SHOW);pg.wait_for_timeout(700)
    pg.wait_for_timeout(2500)
    print('     showcase: sprites',pg.evaluate("[...__coop.view.creeps.values()].filter(e=>e.sprite).length"),'3D models',pg.evaluate("[...__coop.view.creeps.values()].filter(e=>e.m3d).length"))
    ok('showcase: 13 monsters drawn (Tripo models where made, painted sprites for the rest)',pg.evaluate("[...__coop.view.creeps.values()].filter(e=>e.sprite||e.m3d).length")==13)
    pg.screenshot(path=SHOTS+'/ogtd_monsters_sheet.png')
    ok('showcase: no page errors',not pg.errs,pg.errs[:2])
for tag,wave,w,h,m in (('banner_boss10',10,1280,720,False),('banner_elite25_phone',25,844,390,True),('banner_wave8_portrait',8,390,844,True)):
    with coop(w,h,m) as pg:
        start(pg,1);pg.evaluate(STAGE,{'wave':wave,'towers':6});pg.wait_for_timeout(750)
        ok(f'{tag}: the wave banner is up',pg.evaluate("!!document.querySelector('.wbanner')"))
        pg.screenshot(path=f'{SHOTS}/ogtd_{tag}.png')
        ok(f'{tag}: banner text fits its plate',pg.evaluate("(()=>{const p=document.querySelector('.wbanner .plate').getBoundingClientRect();return [...document.querySelectorAll('.wbanner .plate *')].every(e=>{const r=e.getBoundingClientRect();return r.left>=p.left-1&&r.right<=p.right+1})})()"))
        ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
if not quick:
    scene('wave20_pc',1280,720,False,1,20,8,6500)
    scene('wave30_4seat_pc',1280,720,False,4,30,16,6500)
    scene('wave30_4seat_phone_portrait',390,844,True,4,30,16,6500)
    scene('wave30_4seat_phone_landscape',844,390,True,4,30,16,6500)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS monsters, juice and frame time')
