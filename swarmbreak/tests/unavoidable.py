# share of hits that were unavoidable: at the frame before a hit, no safe direction existed for 0.5 s of movement in any of 16 directions
# (foes chase straight at the player at their speed, enemy shots fly straight; contact = body radius). The CPU bot plays a regular late room.
# env N (matches), DIFF (easy|normal|hard), TAG, MAX_UNAVOID (fail above this share, default off)
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
SEED0=int(os.environ.get('SEED0','0'));N=int(os.environ.get('N','60'));DIFF=os.environ.get('DIFF','normal');MAXU=os.environ.get('MAX_UNAVOID')
SIM="""(seeds,diff,SLOPPY)=>{const s=__swarm,P=s.players[0],R0=Math.random;let total=0,unav=0,matches=0,cleared=0,lostRuns=0;const why={},ago=[];const AX=14,AZ=9;
 const safeAny=(P)=>{const sp=P.fast>0?11.5:7.6;for(let k=0;k<16;k++){const a=k*Math.PI/8,dx=Math.sin(a),dz=Math.cos(a);let ok=true;
   for(let t=.1;t<=.5001&&ok;t+=.1){const px=Math.max(-AX,Math.min(AX,P.x+dx*sp*t)),pz=Math.max(-AZ,Math.min(AZ,P.z+dz*sp*t));
    for(const f of s.foes){const sx=px-f.x,sz=pz-f.z,d=Math.hypot(sx,sz)||1,v=(f.k?f.k.speed:3)*t,fx=f.x+sx/d*Math.min(v,d),fz=f.z+sz/d*Math.min(v,d);if(Math.hypot(px-fx,pz-fz)<(f.r||.5)+.35){ok=false;break}}
    if(!ok)break;for(const e of s.enemyShots){const ex=e.m.position.x+e.vx*t,ez=e.m.position.z+e.vz*t;if(Math.hypot(px-ex,pz-ez)<.6){ok=false;break}}}
   if(ok)return true}return false};
 for(const seed of seeds){let a=seed*2654435761%2147483647||1;Math.random=()=>{a=a*16807%2147483647;return a/2147483647};
  s.start();s.setDifficulty&&s.setDifficulty(diff);s.ROOMS[1]={name:'SIM ROOM',grunt:130,gunner:14,brute:4,sprinter:14,th:1};
  s.clearField();s.room=1;P.dev='bot';P.lives=5;s.startRoom();P.alive=true;P.hits=3;P.inv=0;P.cash=0;P.lives=5;P.x=0;P.z=1.5;
  let t=0,ph=P.hits,pl=P.lives,safe=true,lost=false;matches++;
  let wd=0,wx=0,wz=0,wild=false,tU=null,closer='';while(t<80&&s.state==='play'&&(s.queue.length||s.foes.length)){safe=safeAny(P);if(safe){tU=null}else if(tU===null){tU=t;let kk='none',bd=9;for(const f of s.foes){const d=Math.hypot(f.x-P.x,f.z-P.z)-(f.r||.5);if(d<bd){bd=d;kk=f.kind+':'+(f.role||'-')+(f.cs?':'+f.cs:'')}}closer=kk+((Math.abs(P.x)>AX-2||Math.abs(P.z)>AZ-2)?'+wall':'')+(s.waveB?'+burst':'')+(s.foes.some(f=>f.cs==='charge')?'+charge':'')+':n3='+s.foes.filter(o=>Math.hypot(o.x-P.x,o.z-P.z)<3).length;}if(SLOPPY){if((wd-=1/30)<=0){wd=.2+Math.random()*.3;const q=Math.random()*6.283;wx=Math.sin(q);wz=Math.cos(q);wild=Math.random()<.7;P.dev=wild?'keys':'bot'}if(wild){P.x=Math.max(-13.5,Math.min(13.5,P.x+wx*7.6/30));P.z=Math.max(-8.5,Math.min(8.5,P.z+wz*7.6/30))}}s.step(1/30,30);t+=1/30;
   if(P.hits<ph||P.lives<pl){total++;if(!safe){unav++;let k='shot/other',bd=2.6;for(const f of s.foes){const d=Math.hypot(f.x-P.x,f.z-P.z)-(f.r||.5);if(d<bd){bd=d;k=f.kind+':'+(f.role||'-')+(f.cs?':'+f.cs:'')}}k+=((Math.abs(P.x)>AX-2||Math.abs(P.z)>AZ-2)?':wall':':open')+(wild?':wild':':bot')+':n'+s.foes.filter(o=>Math.hypot(o.x-P.x,o.z-P.z)<3).length;why[k]=(why[k]||0)+1;ago.push([+(tU===null?0:t-tU).toFixed(2),closer,wild?'wild':'bot'])}if(P.lives<pl)lost=true}ph=P.hits;pl=P.lives}
  if(!(s.queue.length||s.foes.length))cleared++;if(lost)lostRuns++}
 Math.random=R0;return {total,unav,matches,cleared,lostRuns,why,ago}}"""
_h.acquire('swarmbreak unavoidable.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':800,'height':450}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(580000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(60):
        if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_function('__swarm.fxReady',timeout=90000);pg.evaluate('__swarm.fxOff=true;__swarm.pause()')
    why={};ago=[]
    tot=dict(total=0,unav=0,matches=0,cleared=0,lostRuns=0)
    for i in range(0,N,10):
        r=pg.evaluate(f"({SIM})({list(range(1+SEED0+i,min(N,i+10)+1+SEED0))},'{DIFF}',{'true' if os.environ.get('SLOPPY') else 'false'})")
        for k in tot: tot[k]+=r[k]
        for k,v in r['why'].items(): why[k]=why.get(k,0)+v
        ago+=r['ago']
    import collections
    print('unavoidable: way out existed this long before the hit (s):',sorted(a[0] for a in ago))
    print('what closed it:',dict(collections.Counter(a[1].split(':n3=')[0] for a in ago).most_common(12)))
    print('by who was moving:',dict(collections.Counter(a[2] for a in ago)))
    print('unavoidable by case:',dict(sorted(why.items(),key=lambda x:-x[1])))
    share=tot['unav']/max(1,tot['total'])
    print(json.dumps({**tot,'unavoidable_share':round(share,4),'diff':DIFF}))
    open(os.environ.get('OUT',SHOTS+'/smashed-unavoidable.json'),'w').write(json.dumps({**tot,'unavoidable_share':share,'diff':DIFF}))
    b.close()
finally:
    srv.shutdown();_h.release()
if MAXU and tot['unav']/max(1,tot['total'])>float(MAXU): print('FAILED unavoidable share above',MAXU);sys.exit(1)
print('MEASURED')
