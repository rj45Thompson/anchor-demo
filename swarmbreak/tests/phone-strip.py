# phone-size picture strip + checks for the test entry URLs, the cards, the fade of blocking brutes, the solo phone HUD and the new floors
# SIZES env "915x412,844x390"; the strip goes to for-rj/smashed-phone-strip-WxH.png
import sys,os,io,time,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image,ImageDraw
SIZES=[tuple(map(int,s.split('x'))) for s in os.environ.get('SIZES','915x412,844x390').split(',')]
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak phone-strip.py',10)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
def waitpools(pg):
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for (W,H) in SIZES:
        frames=[]
        def page(q):
            c=b.new_context(viewport={'width':W,'height':H});pg=c.new_page();pg.set_default_navigation_timeout(120000)
            pg.on('pageerror',lambda e:print('PAGEERR',str(e)[:160]))
            pg.goto(BASE+q);pg.wait_for_function("window.__swarm&&__swarm.state==='play'",timeout=120000);return pg
        def shot(pg,label):
            pg.wait_for_timeout(600);im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB');d=ImageDraw.Draw(im);d.rectangle((0,H-14,W,H),fill=(0,0,0));d.text((4,H-12),label,fill=(255,225,77));frames.append(im)
        # 1) the vote, reached by URL
        pg=page('?mode=arena&room=2&votes=1&clear=1&seed=3');waitpools(pg);pg.wait_for_function("!!__swarm.votes.vote",timeout=60000);pg.wait_for_timeout(2500)
        ok(f'{W}x{H}: ?mode=arena&room=2&votes=1&clear=1 starts in room 2 with the vote open',pg.evaluate("__swarm.room")==1 and pg.evaluate("!document.querySelector('#vote').hidden"))
        r=pg.evaluate("(()=>{const c=[...document.querySelectorAll('.vcard')].map(e=>e.getBoundingClientRect());return {w:(c[0].width+c[1].width)/innerWidth,top:Math.min(c[0].top,c[1].top),img:!!document.querySelector('.vcard img')?.naturalWidth}})()")
        ok(f'{W}x{H}: the two vote cards take about 60% of the width, with pictures',.5<=r['w']<=.7 and r['img'],r)
        pg.keyboard.press('1');pg.wait_for_timeout(1800);shot(pg,'vote: two big cards, crowd bars, countdown (?mode=arena&room=2&votes=1&clear=1)')
        hud=pg.evaluate("[...document.querySelectorAll('#hud div')].map(e=>e.innerText)")
        ok(f'{W}x{H}: phone solo: only P1 in the HUD (no join boxes)',len(hud)==1 and 'join' not in hud[0],hud)
        ok(f'{W}x{H}: P1 bigger and lives/hp as icons',pg.evaluate("document.querySelector('#hud').classList.contains('solo')&&document.querySelectorAll('#hud img.ic').length>=4"))
        pg.context.close()
        # 2) later rooms: same neon stage, other colours
        for q,lab in (('?room=2','room 2'),('?room=6','room 6 (bonus)'),('?room=7','room 7')):
            pg=page(q);pg.wait_for_timeout(3500);shot(pg,lab+': the same neon stage in a new colour');pg.context.close()
        # 3) heavy enemies + fading blockers
        pg=page('?room=4');waitpools(pg);pg.wait_for_timeout(5000)
        pg.evaluate("""(()=>{const s=__swarm,P=s.players[0];P.inv=1e9;P.x=0;P.z=2;let f=s.foes.find(q=>q.kind==='brute');if(!f){s.addFoe('brute',s.DOORS[1]);f=s.foes.find(q=>q.kind==='brute')}f.k={...f.k,speed:0,shoot:0};window.__b=f;f.hp=1e9;for(const o of s.foes)if(o!==f&&!o.boss)o.hp=0})()""")
        pg.wait_for_timeout(500)
        op=1
        for _ in range(16):   # the crowd pushes the brute about: put it back between the camera and the player right before reading
            pg.evaluate("""(()=>{const s=__swarm,c=s.cam.position,P=s.players[0],f=__b;const t=.55;f.x=c.x+(P.x-c.x)*t;f.z=c.z+(P.z-c.z)*t})()""");pg.evaluate('(()=>{const P=__swarm.players[0];P.x=0;P.z=2;P.alive=true;P.inv=1e9})()');pg.wait_for_timeout(300)
            op=pg.evaluate("(()=>{let o=1;__b.a.g.traverse(m=>{if(m.isMesh)o=Math.min(o,[].concat(m.material)[0].opacity)});return o})()")
            if abs(op-.4)<.05: break
        ok(f'{W}x{H}: a brute between the camera and the player fades to 40%',abs(op-.4)<.05,op)
        shot(pg,'heavy enemy between camera and player: faded to 40%, ring + marker + P1 tag through the crowd')
        pg.evaluate("(()=>{const f=__b;f.x=12;f.z=-6})()");pg.wait_for_timeout(700)
        op2=pg.evaluate("(()=>{let o=1;__b.a.g.traverse(m=>{if(m.isMesh)o=Math.min(o,[].concat(m.material)[0].opacity)});return o})()");ok(f'{W}x{H}: and is solid again when it steps aside',op2==1,op2)
        shot(pg,'room 4: brutes, sprinters, drones in the crowd')
        # a close shot of the player (a crop of the real frame, scaled up)
        xy=pg.evaluate("(()=>{const s=__swarm,T=s.T,c=s.cam,P=s.players[0];c.updateMatrixWorld(true);const v=new T.Vector3(P.x,1.1,P.z).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})()")
        im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB');r=int(min(W,H)*.2);cx,cy=int(xy[0]),int(xy[1])
        crop=im.crop((max(0,cx-r),max(0,cy-r),min(W,cx+r),min(H,cy+r))).resize((W,H));d=ImageDraw.Draw(crop);d.rectangle((0,H-14,W,H),fill=(0,0,0));d.text((4,H-12),'close shot of the player in room 4 (crop, scaled up)',fill=(255,225,77));frames.append(crop)
        pg.context.close()
        # 4) boss rooms by URL
        pg=page('?mode=rush&room=1');waitpools(pg)
        for _ in range(60):
            if pg.evaluate("!!__swarm.foes.find(f=>f.boss)"):break
            pg.wait_for_timeout(1000)
        pg.wait_for_timeout(3000);ok(f'{W}x{H}: ?mode=rush&room=1 reaches the Champion',pg.evaluate("!!__swarm.foes.find(f=>f.boss)"));shot(pg,'?mode=rush&room=1: the Champion');pg.context.close()
        pg=page('?mode=rush&room=3');waitpools(pg)
        for _ in range(90):
            if pg.evaluate("!!__swarm.foes.find(f=>f.boss)"):break
            pg.wait_for_timeout(1000)
        pg.wait_for_timeout(2500);ok(f'{W}x{H}: ?mode=rush&room=3 reaches the Tank',pg.evaluate("!!__swarm.foes.find(f=>f.boss)"));shot(pg,'?mode=rush&room=3: the Tank');pg.context.close()
        cols=3;w,h=W//1,H//1;rows=(len(frames)+cols-1)//cols
        sheet=Image.new('RGB',(cols*w,rows*h))
        for i,f in enumerate(frames): sheet.paste(f,((i%cols)*w,(i//cols)*h))
        os.makedirs(SHOTS,exist_ok=True);sheet.save(SHOTS+f'/smashed-phone-strip-{W}x{H}.png');print('saved strip',W,H,len(frames))
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS phone strip')
