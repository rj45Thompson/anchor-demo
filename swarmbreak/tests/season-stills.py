"""
ONE whole season (campaign, normal difficulty) played by the careful bot, headless rules stepped one second at a time with the real renderer drawing a still
in every room (6 s after the room starts) and at the end. Prints the season time, deaths, rooms reached; saves a contact sheet of the stills.
Parity makes the headless numbers count. env VW, VH, SEED (default 1), DIFF (default normal)
"""
import sys,os,io,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image,ImageDraw
VW=int(os.environ.get('VW','844'));VH=int(os.environ.get('VH','390'));SEED=int(os.environ.get('SEED','1'));DIFF=os.environ.get('DIFF','normal')
_h.acquire('swarmbreak season-stills.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
stills=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':VW,'height':VH}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(300000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?lod=lo");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.evaluate(f"__swarm.setDifficulty('{DIFF}')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter','mascot'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_timeout(5000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
    pg.evaluate(f"(()=>{{const s=__swarm,P=s.players[0];s.seed({SEED});s.start();s.setDifficulty('{DIFF}');s.resetFx();P.dev='bot';s.seed({SEED});s.hookOff();window.__t=0;window.__room=s.room;window.__lives=P.lives;window.__deaths=0}})()")
    last_room=-1;room_t=0;t=0
    while t<1500:
        r=pg.evaluate("(()=>{const s=__swarm,P=s.players[0];s.step(1,30);__t+=1;if(P.lives<__lives){__deaths+=__lives-P.lives}__lives=P.lives;return {st:s.state,room:s.room,lives:P.lives,hits:P.hits,t:__t,d:__deaths}})()")
        t=r['t']
        if r['room']!=last_room: last_room=r['room'];room_t=t
        if t-room_t==6 or (r['st']!='play'):
            pg.evaluate("__swarm.frame(1/30,true)")
            im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB');d=ImageDraw.Draw(im)
            lab=f"room {r['room']+1}  t={int(t)}s  hearts {r['hits']}  lives {r['lives']}  {r['st']}"
            d.rectangle((0,0,min(VW,360),14),fill=(0,0,0));d.text((4,2),lab,fill=(255,225,77));stills.append(im)
        if r['st']!='play': break
    print(json.dumps({'format':f'{VW}x{VH}','difficulty':DIFF,'seed':SEED,'season_seconds':t,'season_minutes':round(t/60,1),'final_state':r['st'],'final_room':r['room']+1,'deaths':r['d'],'lives_left':r['lives'],'stills':len(stills)}))
    cols=5 if VW>VH else 6;w=VW//2;h=VH//2;rows=(len(stills)+cols-1)//cols;sheet=Image.new('RGB',(cols*w,rows*h))
    for i,f in enumerate(stills): sheet.paste(f.resize((w,h)),((i%cols)*w,(i//cols)*h))
    os.makedirs(SHOTS,exist_ok=True);out=os.environ.get('OUT',SHOTS+f'/smashed-season-stills-{VW}x{VH}.png');sheet.save(out);print('saved',out)
    b.close()
finally:
    srv.shutdown();_h.release()
