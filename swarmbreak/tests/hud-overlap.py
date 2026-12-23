# the room plate and the popup line never overlap the HUD plates or the pause button, at phone sizes (touch and not) and desktop, with 1 and 4 players
import sys,os,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
_h.acquire() if '_h' in dir() else __import__('_h').acquire()
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
CHK="""()=>{const r=(e)=>e.getBoundingClientRect(),room=r(document.querySelector('#room')),say=document.querySelector('#say'),sr=r(say);
 const hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1,out=[];
 const boxes=[...document.querySelectorAll('#hud div')].map(r);const pb=document.querySelector('#pauseBtn');if(pb&&!pb.hidden)boxes.push(r(pb));
 boxes.forEach((b,i)=>{if(hit(room,b))out.push(['room x hud',i])});
 say.style.opacity=1;say.textContent='JACKPOT!  +$10,000';const s2=r(say);
 const txt=document.createRange();txt.selectNodeContents(say);const tr=txt.getBoundingClientRect();
 boxes.forEach((b,i)=>{if(hit(tr,b))out.push(['popup x hud',i])});if(hit(tr,room))out.push(['popup x room']);
 return {out,room:[room.left,room.top,room.right,room.bottom].map(Math.round),n:boxes.length}}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h,touch in ((915,412,False),(915,412,True),(844,390,False)):
        for seats in ((1,4) if not touch else (1,)):
            c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch);pg=c.new_page();pg.set_default_navigation_timeout(150000)
            pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1200)
            (pg.tap if touch else pg.click)('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
            for d in range(1,seats): pg.evaluate(f"__swarm.join({d})")
            pg.wait_for_timeout(1500);pg.evaluate("__swarm.players.forEach(p=>{p.lives=5})");pg.wait_for_timeout(600)
            r=pg.evaluate(CHK);ok=not r['out']
            print(('ok   ' if ok else 'FAIL ')+f'{w}x{h} {"touch" if touch else "mouse"} {seats} seat(s): room plate + popup clear of HUD',r)
            if not ok: bad.append((w,h,touch,seats,r['out']))
            if seats==4 and not touch: pg.screenshot(path=SHOTS+f'/smashed-hud-{w}x{h}-4seats.png')
            c.close()
    b.close()
finally:
    srv.shutdown()
    __import__('_h').release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS hud overlap')
