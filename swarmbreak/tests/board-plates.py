"""
At 1280x720 with four seats and a boss announced, no HUD plate (P1..P4, room name, say line) may cover the boss name on the arena board.
Boss room (?mode=rush&room=1, THE CHAMPION), four players joined, a still saved to for-rj, the board title's screen rectangle (projected from the real camera) must not overlap any HUD plate.
env VW, VH (default 1280x720)
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
VW=int(os.environ.get('VW','1280'));VH=int(os.environ.get('VH','720'))
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak board-plates.py',6)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':VW,'height':VH}).new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(URL+'?mode=rush&room=1');pg.wait_for_function("window.__swarm&&__swarm.pool('grunt').length>=30&&__swarm.pool('sprinter').length>=8",timeout=120000);pg.wait_for_timeout(8000)
    pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    pg.evaluate("[1,2,3].forEach(d=>__swarm.join(d))")
    pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})")
    pg.wait_for_timeout(3000)
    # restart the boss room so the intro camera (the board in view with the boss name) runs again, sampling every 80 ms for 3.2 s
    pg.evaluate("""()=>{const s=__swarm;window.__smp=[];s.clearField();s.step(1/30,30);s.room=0;s.startRoom();{const q=s.players[3];if(q){q.rapid=30;q.gun='SPREAD';q.x2=10;q.pc=3}}const t0=performance.now();
      window.__iv=setInterval(()=>{const q=sel=>[...document.querySelectorAll(sel)].filter(e=>e.offsetParent&&e.textContent.trim()).map(e=>{const b=e.getBoundingClientRect();return {t:e.textContent.slice(0,6),l:b.left,r:b.right,t0:b.top,b:b.bottom}});
        __smp.push({ms:performance.now()-t0,title:s.boardTitleRect,plates:q('#hud div').concat(q('#room'))})},80);setTimeout(()=>clearInterval(__iv),3200)}""")
    pg.wait_for_timeout(500);pg.screenshot(path=SHOTS+f'/smashed-board-plates-{VW}x{VH}-a.png')
    pg.wait_for_timeout(700);pg.screenshot(path=SHOTS+f'/smashed-board-plates-{VW}x{VH}-b.png')
    pg.wait_for_timeout(2300)
    S_=pg.evaluate("window.__smp")
    seen=[x for x in S_ if x['title']['t']<VH and x['title']['b']>0 and x['title']['r']>0 and x['title']['l']<VW]
    ok('the board title was in view during the boss intro',len(seen)>=3,(len(S_),len(seen)))
    bad_s=[]
    for x in seen:
        T=x['title']
        for pl in x['plates']:
            if pl['l']<T['r']+8 and pl['r']>T['l']-8 and pl['t0']<T['b']+8 and pl['b']>T['t']-8:   # 8 px of air counts as clear
             bad_s.append((round(x['ms']),pl['t'],round(T['l']),round(T['r']),round(T['t']),round(T['b']),round(pl['l']),round(pl['r']),round(pl['b'])))
    sz=[(round(x['ms']),[(round(q['r']-q['l']),round(q['b']-q['t0'])) for q in x['plates'] if q['t'][0]=='P']) for x in seen]
    uneq=[(ms,s_) for ms,s_ in sz if s_ and (max(w for w,h in s_)-min(w for w,h in s_)>1 or max(h for w,h in s_)-min(h for w,h in s_)>1)]
    ok('all four seat plates are the same size during the boss intro (P4 has RAPID, a gun and x2)',not uneq,(uneq[:2],sz[:1]))
    if seen: print('first title rect',{k:round(v) for k,v in seen[0]['title'].items()},'plates',[(p_['t'],round(p_['l']),round(p_['r']),round(p_['b'])) for p_ in seen[0]['plates']])
    ok('no plate covers the boss name on the board at any sample',not bad_s,bad_s[:3])
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS board plates')
