"""
FAIRNESS PART 2 measure: every campaign room 1..10, EASY and NORMAL, the dodge bot of the hook (testhooks.js) in headless stepped runs (the rules run in the page, 30 fps game time).
MODE=dodge: the dodge-only bot (no shooting) for SECS (default 200) game seconds per room: hits, judged by the strict verdict, per-source list.
MODE=shoot: the dodge + nearest-foe shooter plays each room fresh until it is cleared (cap CAP seconds): clear time, hits, hits per minute, per-source list.
env ROOMS (default 1-10), DIFFS (default easy,normal), SEED, SECS, CAP. Prints one block per (diff, room) and a total per diff.
"""
import sys,os,json,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
MODE=os.environ.get('MODE','dodge');SECS=int(os.environ.get('SECS','200'));CAP=int(os.environ.get('CAP','300'));SEED=int(os.environ.get('SEED','7'))
ROOMS=[int(x) for x in os.environ.get('ROOMS','1,2,3,4,5,6,7,8,9,10').split(',')];DIFFS=os.environ.get('DIFFS','easy,normal').split(',')
SIM="""(room,diff,mode,secs,seed)=>{const s=__swarm,H=__smashed,P=s.players[0];
 s.start();s.setDifficulty(diff);s.resetFx();s.clearField();s.seed(seed);P.dev='keys';
 s.room=room-1;s.seed(seed);s.startRoom();P.alive=true;P.hits=s.DIFFS[diff].hits;P.inv=0;P.lives=9;P.cash=0;P.x=0;P.z=1.5;
 const tally=(arr)=>{const c={};for(const k of arr)c[k]=(c[k]||0)+1;return c};H.reset();H.dodge(true,{shoot:mode==='shoot'});let t=0,r0=room;const out={room,diff,mode,q0:tally(s.queue),f0:tally(s.foes.map(f=>f.kind||'boss'))};
 while(t<secs&&s.state==='play'){s.step(.5,30);t+=.5;if(P.lives<5)P.lives=9;if(mode==='shoot'&&s.room!==room-1){out.cleared=true;break}}
 H.dodge(false);const st=H.state();out.t=+t.toFixed(1);out.state=s.state;out.hits=st.hitLog.length;out.log=st.hitLog.map(h=>({t:h.t,c:h.cause,s:h.source,w:h.wayOut,y:h.why,bk:h.byKind,at:h.byAt,cs:h.byCs,lt:h.lastHitT}));
 out.cleared=out.cleared||false;out.q1=tally(s.queue);out.f1=tally(s.foes.map(f=>f.kind||'boss'));return out}"""
_h.acquire('swarmbreak fairness-rooms.py',10)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':844,'height':390}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(580000)
    pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(120):
        if pg.evaluate("['gunner','brute','grunt','sprinter','mascot','drone'].every(k=>__swarm.pool(k).length>0)&&Object.keys(__swarm.bosses).length>=2"):break
        pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)
    pg.wait_for_timeout(5000);pg.wait_for_function('__swarm.fxReady',timeout=90000);pg.evaluate('__swarm.fxOff=true;__swarm.pause()')
    for diff in DIFFS:
        tot={'hits':0,'unav':0,'unjudged':0,'secs':0}
        for room in ROOMS:
            t0=time.time();r=pg.evaluate(f"({SIM})({room},'{diff}','{MODE}',{SECS if MODE=='dodge' else CAP},{SEED})")
            judged=[h for h in r['log'] if h['w'] is not None];un=[h for h in judged if not h['w']];nj=[h for h in r['log'] if h['w'] is None]
            by={}
            for h in r['log']:
                k=(h['s'] or h['c'])+(' [UNAVOIDABLE: '+h['y'].split(' (')[0]+']' if h['w'] is False else ' [unjudged]' if h['w'] is None else ' [way out]')
                by[k]=by.get(k,0)+1
            print(f"   foes: queue at start {r['q0']} | alive at end: {r['f1']} | queue left {r['q1']}",flush=True)
            for h in un: print(f"   UNAVOIDABLE at t={h['t']}: cause {h['c']} by {h['bk']} state {h['at']}/{h['cs']} lastHit t={h['lt']}: {h['y']}",flush=True)
            tot['hits']+=r['hits'];tot['unav']+=len(un);tot['unjudged']+=len(nj);tot['secs']+=r['t']
            hpm=round(r['hits']/max(r['t'],1)*60,2)
            print(f"{diff} room {room:2d}: {r['t']:6.1f}s {'CLEARED' if r['cleared'] else r['state']:8s} hits {r['hits']:2d} unavoidable {len(un)} unjudged {len(nj)} hits/min {hpm}  {by}  (wall {time.time()-t0:.0f}s)",flush=True)
        print(f"== {diff} TOTAL {MODE}: hits {tot['hits']} unavoidable {tot['unav']} unjudged {tot['unjudged']} over {tot['secs']:.0f}s",flush=True)
    b.close()
finally:
    srv.shutdown();_h.release()
