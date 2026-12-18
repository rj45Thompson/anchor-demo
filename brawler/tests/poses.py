# Frame capture of Suds in the close-up camera (idle, walk, punch, block, jump, kick) for eyeballing arm clipping: TAG=before|after py -3 poses.py (writes into the scratchpad path below; edit SP)
import sys; sys.argv=['x','x']
src=open('D:/code/anchor-demo-suds/brawler/tests/pickfighter.py').read().split("SHAPES =")[0]
__file__='D:/code/anchor-demo-suds/brawler/tests/x.py'; exec(src)
SP='C:/Users/r_jay/AppData/Local/Temp/claude/s/241931610401/scratchpad'
from PIL import Image
tag=sys.argv[1] if len(sys.argv)>1 else 'before'
import os; tag=os.environ.get('TAG','before')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome'); pg=b.new_page(viewport={'width':1280,'height':720})
    pg.goto(URL); pg.wait_for_selector('#start'); pg.click('#start'); pg.click('#mstory'); pg.click('#p1'); pg.click('[data-pick="mags"]')
    for _ in range(4):
        try: pg.click('text=SKIP', timeout=700)
        except Exception: pass
    pg.wait_for_function("() => __suds.mode === 'play'"); pg.wait_for_timeout(800)
    pg.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.t = 9; }); g.spawnT = 1e9; g.players[0].x = 12; }")
    pg.keyboard.press('KeyC'); pg.wait_for_timeout(1500)
    shots=[]
    def snap(n):
        p=f'{SP}/pose-{tag}-{n}.png'; pg.screenshot(path=p, clip={'x':480,'y':40,'width':800,'height':640}); shots.append(p)
    snap('idle')
    pg.keyboard.down('KeyD'); pg.wait_for_timeout(450); snap('walk'); pg.keyboard.up('KeyD'); pg.wait_for_timeout(400)
    pg.keyboard.down('KeyJ'); pg.wait_for_timeout(110); snap('punch'); pg.keyboard.up('KeyJ'); pg.wait_for_timeout(500)
    pg.keyboard.down('KeyL'); pg.wait_for_timeout(450); snap('block'); pg.keyboard.up('KeyL'); pg.wait_for_timeout(400)
    pg.keyboard.down('Space'); pg.wait_for_timeout(250); snap('jump'); pg.keyboard.up('Space'); pg.wait_for_timeout(900)
    pg.keyboard.down('KeyK'); pg.wait_for_timeout(200); snap('kick'); pg.keyboard.up('KeyK')
    ims=[Image.open(p).resize((400,320)) for p in shots]; c=Image.new('RGB',(1200,640))
    for i,im in enumerate(ims): c.paste(im,((i%3)*400,(i//3)*320))
    c.save(f'{SP}/poses-{tag}.png')
