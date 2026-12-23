# A scripted newbie's first three minutes in headless Chrome (solo): 8 frames stitched into one strip, plus the timeline table.
# The newbie (same as balance_sim.mjs playNewbie): reads for 8 s, builds a tower, then one more about every 25 s (Watchtower, Drum Cannon, ...), never upgrades, never taps Send.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/first3min.py [strip|cute] TAG
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
mode=sys.argv[1] if len(sys.argv)>1 else 'strip';tag=sys.argv[2] if len(sys.argv)>2 else 'x'
TILES="""()=>{const S=__ogtd.S,g=__ogtd.g,b=g.board,pts=[];for(const l of b.legs)for(let d=0;d<l.len;d+=40){const k=d/l.len;pts.push([l.ax+(l.bx-l.ax)*k,l.ay+(l.by-l.ay)*k])}
  const out=[];for(let cx=0;cx<b.cols;cx++)for(let cy=0;cy<b.rows;cy++){if(S.canPlace(g,cx,cy))continue;const x=(cx+.5)*b.tile,y=(cy+.5)*b.tile;let n=0;for(const [px,py] of pts)if((px-x)**2+(py-y)**2<560*560)n++;out.push([n,cx,cy])}
  out.sort((a,b)=>b[0]-a[0]||a[1]-b[1]||a[2]-b[2]);return out.map(o=>[o[1],o[2]])}"""
STATE="()=>{const g=__ogtd.g;return {t:Math.round(g.t),wave:g.wave,phase:g.phase,gold:g.gold,towers:g.towers.length,creeps:g.creeps.filter(c=>c.kind!=='guardian').length,lives:g.lives}}"
with coop(1280,720) as pg:
    pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(1000)
    pg.click('text=Play solo');pg.wait_for_timeout(900)
    tiles=pg.evaluate(TILES);built=0;nxt=8;rows=[]
    snaps=[5,25,50,80,110,135,160,178];shots=[]
    if mode=='cute':
        pg.evaluate("__ogtd.cmd({c:'build',type:'ARCHER',cx:%d,cy:%d})"%tuple(tiles[0]));pg.evaluate("__ogtd.advance(0.9)");pg.wait_for_timeout(120)
        pg.evaluate("__ogtd.advance(0.25)");pg.wait_for_timeout(120);pg.screenshot(path=f'{SHOTS}/ogtd_{tag}_cute_build.png')
        pg.evaluate("__ogtd.cmd({c:'call'})");pg.evaluate("__ogtd.advance(14)");pg.wait_for_timeout(200);pg.screenshot(path=f'{SHOTS}/ogtd_{tag}_cute_wave.png')
        sys.exit(0)
    for sec in range(1,181):
        if sec>=nxt and built<30:
            typ='CANNON' if built%2 else 'ARCHER';cx,cy=tiles[built%len(tiles)]
            if pg.evaluate("__ogtd.cmd({c:'build',type:'%s',cx:%d,cy:%d}).ok"%(typ,cx,cy)): built+=1;nxt=sec+25
        pg.evaluate("__ogtd.advance(1)");pg.wait_for_timeout(90)
        if sec%15==0: rows.append(pg.evaluate(STATE))
        if sec in snaps: shots.append((sec,pg.evaluate(STATE)));pg.screenshot(path=f'{SHOTS}/_f3_{sec}.png')
    print('t(s) wave phase gold towers creeps lives')
    for r in rows: print(f"{r['t']:>4} {r['wave']:>4} {r['phase']:<6} {r['gold']:>5} {r['towers']:>6} {r['creeps']:>6} {r['lives']:>5}")
    from PIL import Image,ImageDraw
    W,H=640,360;sheet=Image.new('RGB',(W*4,H*2),(20,14,6));d=ImageDraw.Draw(sheet)
    for i,(sec,st) in enumerate(shots):
        im=Image.open(f'{SHOTS}/_f3_{sec}.png').convert('RGB').resize((W,H));x,y=(i%4)*W,(i//4)*H;sheet.paste(im,(x,y))
        d.rectangle([x,y,x+W,y+24],fill=(20,14,6));d.text((x+6,y+5),f"{st['t']//60}:{st['t']%60:02d}  wave {st['wave']}  gold {st['gold']}  towers {st['towers']}  creeps {st['creeps']}  lives {st['lives']}",fill=(255,233,168))
        os.remove(f'{SHOTS}/_f3_{sec}.png')
    sheet.save(f'{SHOTS}/ogtd_first3min_strip.png');print('strip saved',pg.errs)
