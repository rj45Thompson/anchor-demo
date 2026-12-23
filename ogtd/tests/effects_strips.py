# My own effects in slow motion: the game's clock for effects (performance.now) is frozen and stepped 70 ms per frame, 8 frames each,
# so the build pop, the gold sparkles and the castle star shower can be looked at one frame at a time. -> $SHOTS/ogtd_effects_strip.png
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/effects_strips.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
from PIL import Image,ImageDraw
INIT="window.__fake=null;const _r=performance.now.bind(performance);performance.now=()=>window.__fake===null?_r():window.__fake;"
rows=[]
with coop(1280,720) as pg:
    pg.add_init_script(INIT)
    pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
    pg.click('text=Play solo');pg.wait_for_timeout(800)
    def spot(wx,wy): return pg.evaluate(f"(()=>{{const [x,y]=__ogtd.view.screen({wx},{wy},0.5);return [x,y]}})()")
    def strip(label,center,steps=8,dt=70):
        frames=[]
        cx,cy=center;box={'x':max(0,cx-150),'y':max(0,cy-130),'width':300,'height':220}
        for i in range(steps):
            pg.evaluate(f"window.__fake+={dt}");pg.wait_for_timeout(110)
            pg.screenshot(path=f'{SHOTS}/_e.png',clip=box);frames.append(Image.open(f'{SHOTS}/_e.png').convert('RGB'))
        rows.append((label,frames))
    # 1. build pop
    tile=pg.evaluate("(()=>{const g=__ogtd.g,b=g.board;return [3,6]})()")
    pg.evaluate("window.__fake=performance.now()")
    pg.evaluate("__ogtd.cmd({c:'build',type:'ARCHER',cx:3,cy:6})");pg.evaluate("__ogtd.advance(0.5)");pg.wait_for_timeout(150)
    pg.evaluate("__ogtd.advance(0.6)")       # the build finishes here: the view sees it on the next frame
    c=spot(3.5*160,6.5*160);strip('build pop',c)
    # 2. gold sparkles: a kill next to the tower
    pg.evaluate("""(()=>{const g=__ogtd.g,S=__ogtd.S;const c=S.spawnCreep(g,{wave:1,armor:'composite',hp:5,bounty:9,type:'runner'});c.stunUntil=1e9;c.x=3.5*160+120;c.y=6.5*160;S.hurt(g,c,1e9,'composite',null);__ogtd.advance(0.05)})()""")
    strip('gold sparkles',spot(3.5*160+120,6.5*160))
    # 3. star shower over the castle
    pg.evaluate("(()=>{__ogtd.g.events.push({e:'cleared',n:1});__ogtd.advance(0.05)})()")
    b=pg.evaluate("__ogtd.g.board.castle");strip('star shower',spot((b[0]+0.5)*160,(b[1]-0.2)*160))
    print('errors',pg.errs)
W,H=300,220;sheet=Image.new('RGB',(W*8,H*3+0),(20,14,6));d=ImageDraw.Draw(sheet)
for r,(label,fr) in enumerate(rows):
    for i,f in enumerate(fr): sheet.paste(f,(i*W,r*H));d.text((i*W+6,r*H+6),f"{label} {i*70} ms",fill=(255,233,168))
sheet.save(f'{SHOTS}/ogtd_effects_strip.png');os.remove(f'{SHOTS}/_e.png');print('saved')
