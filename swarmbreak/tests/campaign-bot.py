# the careful bot plays the whole season on NORMAL with no continue: how often does it finish? (target 30-60%, never 100%)
# env N (runs), DIFF is the page's own default (normal on a desktop), MIN/MAX (the band, default .30/.60)
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
N=int(os.environ.get('N','30'));LO=float(os.environ.get('MIN','.30'));HI=float(os.environ.get('MAX','.60'));SEED0=int(os.environ.get('SEED0','0'))
SIM="""(seeds,SLOPPY,MAXT)=>{const s=__swarm,P=s.players[0],R0=Math.random;const out=[];
 for(const seed of seeds){let a=seed*2654435761%2147483647||1;Math.random=()=>{a=a*16807%2147483647;return a/2147483647};
  s.start();P.dev='bot';let t=0,finished=false,deaths=0,pl=P.lives,room0=s.room,maxRoom=0,ph=P.hits;const hr={},tr=[];
  let wd=0,wild=false,wx=0,wz=0;while(t<MAXT&&s.state==='play'){if(SLOPPY){for(let q=0;q<15&&s.state==='play';q++){if((wd-=1/30)<=0){wd=.2+Math.random()*.3;const r=Math.random()*6.283;wx=Math.sin(r);wz=Math.cos(r);wild=Math.random()<.3;P.dev=wild?'keys':'bot'}if(wild){P.x=Math.max(-13.5,Math.min(13.5,P.x+wx*7.6/30));P.z=Math.max(-8.5,Math.min(8.5,P.z+wz*7.6/30))}s.step(1/30,30)}}else s.step(.5,30);t+=.5;if(P.hits<ph||P.lives<pl){hr[s.room]=(hr[s.room]||0)+1}ph=P.hits;if(P.lives<pl){deaths+=pl-P.lives;pl=P.lives}maxRoom=Math.max(maxRoom,s.room);if(Math.round(t*2)%20===0)tr.push([+t.toFixed(0),s.room,P.hits,P.lives,s.foes.length]);for(const p of s.players)if(p!==P&&p.dev!==null){}}
  finished=s.state==='over'&&s.room>=s.ROOMS.length-1&&P.lives>0;
  out.push({cash:P.cash,seed,finished,maxRoom,deaths,lives:P.lives,state:s.state,t:+t.toFixed(0),hr,tr:seeds.length==1?tr:null})}
 Math.random=R0;return out}"""
_h.acquire('swarmbreak campaign-bot.py',10)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':800,'height':450}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(580000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.evaluate(f"__swarm.setDifficulty('{os.environ.get('DIFF','normal')}')")
    if os.environ.get('CROWD'): pg.evaluate(f"__swarm.DIFFS['{os.environ.get('DIFF','normal')}'].crowd={os.environ['CROWD']}")
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter','mascot'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_timeout(8000);pg.wait_for_function('__swarm.fxReady',timeout=90000);pg.evaluate('__swarm.fxOff=true;__swarm.pause()')
    rows=[]
    for i in range(0,N,5): rows+=pg.evaluate(f"({SIM})({list(range(1+SEED0+i,min(N,i+5)+1+SEED0))},{'true' if os.environ.get('SLOPPY') else 'false'},{os.environ.get('MAXT','900')})")
    if os.environ.get('TRACE'): print(rows[0]['tr'])
    fin=sum(r['finished'] for r in rows)/len(rows)
    hr={}
    for r in rows:
        for k,v in r['hr'].items(): hr[k]=hr.get(k,0)+v
    print('hits by room (all runs):',dict(sorted(hr.items(),key=lambda x:int(x[0]))))
    print(json.dumps({'runs':len(rows),'finish_rate':round(fin,3),'mean_deaths':round(sum(r['deaths'] for r in rows)/len(rows),2),'mean_cash':round(sum(r['cash'] for r in rows)/len(rows)),'furthest_room_hist':{str(k):sum(1 for r in rows if r['maxRoom']==k) for k in range(0,12)}}))
    open(os.environ.get('OUT',SHOTS+'/smashed-campaign-bot.json'),'w').write(json.dumps({'rows':rows,'finish_rate':fin}))
    b.close()
finally:
    srv.shutdown();_h.release()
if not (LO<=fin<=HI): print('FAILED finish rate',fin,'outside',LO,HI);sys.exit(1)
print('PASS campaign bot')
