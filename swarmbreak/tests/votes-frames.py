# frame strip for the audience votes: the vote card on the walk to the door (before and after the player's pick), the winner's banner, and each twist in action
import sys,os,time,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image,ImageDraw
W,H=int(os.environ.get('W',1280)),int(os.environ.get('H',720))
_h.acquire('swarmbreak votes-frames.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?votes=1&seed=3"
frames=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':W,'height':H}).new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(60):
        if pg.evaluate("['gunner','brute','grunt'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    def shot(name,label):
        pg.wait_for_timeout(500);im=Image.open(__import__('io').BytesIO(pg.screenshot())).convert('RGB');d=ImageDraw.Draw(im);d.rectangle((0,H-26,W,H),fill=(0,0,0));d.text((8,H-20),label,fill=(255,225,77));frames.append(im)
    pg.evaluate("""(()=>{const s=__swarm,R=s.ROOMS;R[0]={name:'T0',grunt:8,th:0};R[1]={name:'T1',grunt:40,gunner:4,th:1};R[2]={name:'T2',grunt:8,th:2};R[3]={name:'PRIZE',prize:5,th:3};
      s.clearField();s.room=0;s.startRoom();const P=s.players[0];P.inv=1e9;P.lives=9;window.__clear=()=>{let t=0;while(t<40&&(s.queue.length||s.foes.length)){s.step(.1,30);t+=.1;for(const f of s.foes)if(t>1)f.hp=0}}})()""")
    pg.evaluate("__clear()");pg.wait_for_timeout(1200);shot(0,'1  room cleared: the vote opens (8 s, door and arrow stay usable)')
    pg.keyboard.press('2');pg.wait_for_timeout(2500);shot(1,'2  player picks card 2: gold plate, the crowd meter swings')
    pg.wait_for_timeout(4500);shot(2,'3  countdown nearly out')
    # walk out
    pg.evaluate("(()=>{const s=__swarm,d=s.exitDoor,P=s.players[0];P.x=d.x-Math.sign(d.x)*1.1;P.z=d.z-Math.sign(d.z)*1.1})()");pg.wait_for_timeout(900)
    pg.evaluate("(()=>{const s=__swarm,d=s.exitDoor;if(d){const P=s.players[0];P.x=d.x-Math.sign(d.x)*1.1;P.z=d.z-Math.sign(d.z)*1.1}})()");pg.wait_for_timeout(1500)
    shot(3,'4  the winner announced as the next room starts: '+str(pg.evaluate("__swarm.votes.twist")))
    for i,(tw,label) in enumerate((('boom','EVERYTHING EXPLODES'),('fast','EVERYONE FAST'),('double','DOUBLE CASH + DOUBLE ENEMIES'),('shield','SHIELDS FOR ALL'))):
        pg.evaluate(f"(()=>{{const s=__swarm,P=s.players[0];s.clearField();s.room=1;s.votes.next='{tw}';s.startRoom();P.alive=true;P.inv=1e9;P.x=0;P.z=2}})()")
        pg.wait_for_timeout(3500);shot(4+i,f'{5+i}  twist in action: {label}')
    b.close()
finally:
    srv.shutdown();_h.release()
cols=4;w,h=W//2,H//2;rows=(len(frames)+cols-1)//cols
sheet=Image.new('RGB',(cols*w,rows*h))
for i,f in enumerate(frames): sheet.paste(f.resize((w,h)),((i%cols)*w,(i//cols)*h))
sheet.save(SHOTS+f'/smashed-votes-strip-{W}x{H}.png');print('saved strip',len(frames))
