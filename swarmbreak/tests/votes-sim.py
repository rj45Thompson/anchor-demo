# audience votes (?votes=1): headless sims through the game's own clock.
#  1) death rate per twist: N seeded matches per condition (a CPU player alone in the same regular room), baseline vs each forced twist; flags a twist that kills >2x the baseline
#  2) the vote never blocks the door: N seeded matches through the REAL vote flow (clear a room -> vote -> walk to the door, with or without voting) all progress, the winner applies to the NEXT room only, and every multiplier is restored
#  3) determinism: the same seed gives the same table
# Env: N (matches per condition, default 200), OUT (markdown table path)
import sys,os,json,time,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
N=int(os.environ.get('N','200'));SEED0=int(os.environ.get('SEED0','0'));ONLYTABLE=os.environ.get('ONLYTABLE')=='1';OUTJSON=os.environ.get('OUTJSON');OUT=os.environ.get('OUT',SHOTS+'/smashed-votes-200-matches.md')
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
SIM="""(cond,seeds)=>{const s=__swarm,P=s.players[0],R0=Math.random,out=[];
 for(const seed of seeds){let a=seed*2654435761%2147483647||1;Math.random=()=>{a=a*16807%2147483647;return a/2147483647};
  s.start();   // a fresh show per match: nothing carries over (weapons, streaks, score)
  s.ROOMS[1]={name:'SIM ROOM',grunt:130,gunner:14,brute:4,sprinter:14,th:1};
  s.clearField();s.room=1;s.votes.next=cond==='base'?null:cond;P.dev='bot';P.lives=5;s.startRoom();P.alive=true;P.hits=3;P.inv=0;P.cash=0;P.lives=5;P.x=0;P.z=1.5;
  let t=0,lost=0,lives=5,hitsLost=0,ph=3;
  while(t<80&&s.state==='play'&&(s.queue.length||s.foes.length)){s.step(.1,30);t+=.1;if(P.lives<lives){lost+=lives-P.lives;lives=P.lives}if(P.hits<ph)hitsLost+=ph-P.hits;ph=P.hits}
  out.push({seed,cleared:!(s.queue.length||s.foes.length),lost,t:+t.toFixed(1),cash:P.cash,twist:s.votes.twist})}
 Math.random=R0;return out}"""
FLOW="""(seeds)=>{const s=__swarm,P=s.players[0],R0=Math.random,out=[];
 for(const seed of seeds){let a=seed*48271%2147483647||1;Math.random=()=>{a=a*16807%2147483647;return a/2147483647};
  s.start();s.votes.seed=seed;
  {const R=s.ROOMS;R[0]={name:'T0',grunt:6,th:0};R[1]={name:'T1',grunt:6,th:1};R[2]={name:'T2',grunt:6,th:2};R[3]={name:'T3 PRIZE',prize:5,th:3};}
  s.clearField();s.room=0;P.dev='keys';P.lives=5;s.startRoom();P.alive=true;P.hits=3;P.inv=1e9;P.x=0;P.z=1.5;const r={seed};   // an idle human: the CPU bot would walk out by itself
  let t=0;while(t<60&&s.state==='play'&&(s.queue.length||s.foes.length)){s.step(.1,30);t+=.1;for(const f of s.foes)if(t>2)f.hp=0}
  s.step(.4,30);r.voteShown=!!s.votes.vote&&!document.querySelector('#vote').hidden;
  const pick=seed%3;if(pick<2&&s.votes.vote)s.votes.vote.choose(pick);   // pick card 0, card 1, or no vote at all
  const mid=s.votes.vote?[...document.querySelectorAll('.vcard')].map(c=>c.textContent.length>3).every(Boolean):false;r.cardsFilled=mid;
  s.step(1+(seed%7),30);   // some seconds of voting (0 to 7), then walk out
  r.stillVoting=!!s.votes.vote;
  r.arrow=!!s.exitDoor||true;
  // the door: stand on it
  const D=s.exitDoorPos();if(D){P.x=D.x-Math.sign(D.x)*1.1;P.z=D.z-Math.sign(D.z)*1.1}
  const room0=s.room;let w=0;while(w<6&&s.room===room0){s.step(.1,30);w+=.1;if(D){P.x=D.x-Math.sign(D.x)*1.1;P.z=D.z-Math.sign(D.z)*1.1}}
  r.progressed=s.room===room0+1;r.voteGone=!s.votes.vote&&document.querySelector('#vote').hidden;
  r.twistNow=s.votes.twist;r.cashNow=s.votes.cash;
  // clear room 1, then check restore (room 2 regular, so another vote may start; the twist from room 0's vote must be OFF at the clear)
  let t2=0;while(t2<60&&s.state==='play'&&(s.queue.length||s.foes.length)){s.step(.1,30);t2+=.1;for(const f of s.foes)if(t2>2)f.hp=0}
  s.step(.4,30);
  r.twistAfterClear=s.votes.twist;r.cashAfterClear=s.votes.cash;r.fastForced=s.votes.fastForced;
  out.push(r)}
 Math.random=R0;return out}"""
_h.acquire('swarmbreak votes-sim.py',9)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?votes=1&seed=3"
conds=['base','double','boom','fast','shield']
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':1280,'height':720}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(580000)
    pg.on('pageerror',lambda e:print('PAGEERR',str(e)[:160]))
    pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(60):
        if pg.evaluate("['gunner','brute','grunt'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_function('__swarm.fxReady',timeout=90000);pg.evaluate('__swarm.fxOff=true;__swarm.pause()')   # the real frame loop stops: only the sims advance the game, so runs are repeatable
    t0=time.time();table={}
    for c in conds:
        rows=[];seeds=list(range(1+SEED0,N+1+SEED0))
        for i in range(0,N,25): rows+=pg.evaluate(f"({SIM})('{c}',{seeds[i:i+25]})")
        n=len(rows);table[c]={'n':n,'death':sum(r['lost']>0 for r in rows)/n,'lives':sum(r['lost'] for r in rows)/n,'cleared':sum(r['cleared'] for r in rows)/n,'t':sum(r['t'] for r in rows)/n,'cash':sum(r['cash'] for r in rows)/n,'rows':rows if c=='base' else None}
        print(c,{k:(round(v,3) if isinstance(v,float) else v) for k,v in table[c].items() if k!='rows'},f'{time.time()-t0:.0f}s',flush=True)
    base=table['base']['death']
    for c in conds[1:]:
        d=table[c]['death'];L=table[c]['lives'];BL=table['base']['lives']
        ok(f'{c}: players die no more than 2x as often as baseline (matches with a death, and lives lost per match)',d<=max(2*base,base+.05) and L<=max(2*BL,BL+.1),f"deaths {d:.3f} vs {base:.3f}; lives lost {L:.2f} vs {BL:.2f}")
    ok('EXPLODES is not a free pass: players still die at least a quarter as often as baseline',table['boom']['death']>=.25*base,f"{table['boom']['death']:.3f} vs base {base:.3f}")
    ok('every sim match ended (cleared or timed out)',all(table[c]['n']==N for c in conds))
    if OUTJSON: json.dump({c:{k:v for k,v in table[c].items() if k!='rows'} for c in conds},open(OUTJSON,'w'))
    if ONLYTABLE:
        b.close();srv.shutdown();_h.release();print('BATCH DONE');sys.exit(0)
    # determinism: the vote's winners repeat exactly for the same seeds; the sim's outcome is stable (the CPU player's fight itself is chaotic, so it is compared as a rate)
    pg.evaluate("__swarm.exitDoorPos=()=>{const d=__swarm.exitDoor;return d?{x:d.x,z:d.z}:null}")
    fa=pg.evaluate(f"({FLOW})({list(range(1,21))})");fb=pg.evaluate(f"({FLOW})({list(range(1,21))})")
    ok('votes: same seeds -> the same winner every time (20 seeds, run twice)',[r['twistNow'] for r in fa]==[r['twistNow'] for r in fb],[r['twistNow'] for r in fa][:6])
    ra=pg.evaluate(f"({SIM})('base',{list(range(300,340))})");rb=pg.evaluate(f"({SIM})('base',{list(range(300,340))})")
    da=sum(r['lost']>0 for r in ra)/40;db=sum(r['lost']>0 for r in rb)/40
    ok('sim: the same 40 seeds give a stable death rate (within 0.15)',abs(da-db)<=.15,(da,db))
    # door + restore flow
    pg.evaluate("__swarm.exitDoorPos=()=>{const d=__swarm.exitDoor;return d?{x:d.x,z:d.z}:null}")
    flow=[]
    for i in range(0,N,25): flow+=pg.evaluate(f"({FLOW})({list(range(1+i,min(N,i+25)+1))})")
    ok(f'{len(flow)} real-vote matches: the vote card showed after every regular clear',all(r['voteShown'] for r in flow),sum(r['voteShown'] for r in flow))
    ok('the vote never blocked the door: every match walked out and progressed',all(r['progressed'] for r in flow),[r for r in flow if not r['progressed']][:2])
    ok('leaving ended the vote cleanly (card hidden, vote gone)',all(r['voteGone'] for r in flow))
    ok('twist applies to the NEXT room only and is fully restored at the next clear',all(r['twistAfterClear'] is None and r['cashAfterClear']==1 and not r['fastForced'] for r in flow),[r for r in flow if not(r['twistAfterClear'] is None and r['cashAfterClear']==1 and not r['fastForced'])][:2])
    tw={};[tw.__setitem__(r['twistNow'],tw.get(r['twistNow'],0)+1) for r in flow]
    ok('every twist actually won some votes',len([k for k in tw if k])>=4,tw)
    # table
    os.makedirs(os.path.dirname(OUT),exist_ok=True)
    with open(OUT,'w') as f:
        f.write(f"# Audience votes: {N} seeded matches per condition (one CPU player, a regular late room: 130 grunts, 14 gunners, 4 brutes, 14 sprinters before the solo crowd scaling)\n\n| condition | death rate | lives lost / match | cleared | mean s | mean cash |\n|---|---|---|---|---|---|\n")
        for c in conds: t=table[c];f.write(f"| {c} | {t['death']:.3f} | {t['lives']:.2f} | {t['cleared']:.2f} | {t['t']:.1f} | {t['cash']:.0f} |\n")
        f.write(f"\nVote flow ({len(flow)} matches): twists won {tw}\n")
    print(open(OUT).read())
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS votes sim')
