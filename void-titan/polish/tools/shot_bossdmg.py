"""Evidence for UC-SBF30 (the boss's damage levels and storm-light blood): per boss a strip of its damage states, and close-ups.

    py void-titan/polish/tools/shot_bossdmg.py <label> [boss ...]     -> polish/out/bossdmg/<label>/<boss>_levels.png, <boss>_shimmer.png

For every boss (default: all six) one local fight, one hero, no CPU heroes, the boss held idle, the gore level at the game's default
(gorelevel.js DEFAULT_GORE, what a new player sees). Its health is stepped down through 100 / 75 / 55 / 35 / 15 / 6 % (damage level
0..5: bossblood.js LEVELS 80/60/40/20/10), with gore.js's own hitBoss() landing hits on the body on the way (that is what lays the wound
decals the leaks come from); each state gets 2.5 s to leak, then a frame. Then the same boss at level 5 with the gore level at 0 (the
cracks and chips must still show, no blood), and two 1:1 close-ups at level 5 (the boss's chest, the deck under it) for the shimmer.
The page's boss blood counts (drops, pools), whether the lens has blood on it, the damage level the view shows and the median / p90
frame time over 90 frames are printed for every state.
Exits 2 if a fight cannot be started, 1 on any page error. One headless browser, closed at the end.
"""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'void-titan' / 'polish' / 'out' / 'bossdmg'
BOSSES = ['champion', 'knight', 'seraph', 'sovereign', 'vharaxis', 'colossus']
STEPS = [1.0, .75, .55, .35, .15, .06]
W, H = 1600, 800

START = """async([id])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
 await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(id==='colossus')A.S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);
 if(!m.pickBoss(A.S,id))return 'pick failed';window.__gm=await import('./goremeter.js');window.__gl=await import('./gorelevel.js');__gm.setGore(__gl.DEFAULT_GORE);
 clearInterval(window.__hi);window.__hi=setInterval(()=>{const S=__sbf.app.S;if(!S)return;const h=S.heroes[0];if(h){h.hp=h.maxHp;h.down=false;h.x=7}
  if(S.boss.state==='idle'){S.boss.next=9;S.boss.supT=99}},16);return 'ok'}"""
# step the health down to f, landing gore.js hits on the body on the way (one hit per 4 % lost) so wound decals form where blood can leak from
STEP = """async(f)=>{const S=__sbf.app.S,b=S.boss,to=Math.max(1,Math.round(b.max*f));
 while(b.hp>to){b.hp=Math.max(to,b.hp-Math.round(b.max*.04));const x=(Math.random()*2-1)*3,y=6+Math.random()*6;__sbfGore.debug.hitBoss(x,y,90,true);
  await new Promise(r=>setTimeout(r,120))}return b.hp/b.max}"""
STATS = """async()=>{const t=[];let p=performance.now();await new Promise(r=>{let n=0;const f=now=>{t.push(now-p);p=now;if(++n<90)requestAnimationFrame(f);else r()};requestAnimationFrame(f)});
 t.sort((a,b)=>a-b);return {gore:__gm.getGore(),blood:__sbfGore.debug.stats.bossBlood,wounds:__sbfGore.debug.stats.wounds,lens:__sbfLens&&__sbfLens.on,
 level:__sbfBossDmg.level,frameMs:+t[t.length>>1].toFixed(1),p90Ms:+t[Math.floor(t.length*.9)].toFixed(1)}}"""


def grid(paths, labels, out, cols, title, tile=(560, 280)):
    from PIL import Image, ImageDraw
    rows = (len(paths) + cols - 1) // cols
    im = Image.new('RGB', (tile[0] * cols, tile[1] * rows + 24), (10, 10, 14)); d = ImageDraw.Draw(im); d.text((6, 4), title, fill=(255, 255, 255))
    for i, (p, l) in enumerate(zip(paths, labels)):
        fr = Image.open(p).convert('RGB').resize(tile); x, y = (i % cols) * tile[0], 24 + (i // cols) * tile[1]
        im.paste(fr, (x, y)); d.rectangle([x, y, x + 230, y + 16], fill=(0, 0, 0)); d.text((x + 4, y + 2), l, fill=(255, 230, 80))
    im.save(out)


def main():
    label = sys.argv[1]; bosses = sys.argv[2:] or BOSSES
    out = OUT / label; out.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for boss in bosses:
                pg = br.new_page(viewport={"width": W, "height": H})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.on("console", lambda m: errors.append("console.error: " + m.text) if m.type == "error" else None)
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfGore", timeout=30000)
                if pg.evaluate(START, [boss]) != 'ok':
                    print('FAILED: fight', boss); sys.exit(2)
                pg.wait_for_function("__sbf.app.S.boss.state==='idle'", timeout=20000); pg.wait_for_timeout(800)
                shots, labels = [], []
                for lv, f in enumerate(STEPS):
                    got = pg.evaluate(STEP, f); pg.wait_for_timeout(2500)
                    fp = out / f'{boss}_lv{lv}.png'; pg.screenshot(path=str(fp)); shots.append(fp); labels.append(f'level {lv} ({got * 100:.0f} % hp)')
                    print(boss, 'level', lv, json.dumps(pg.evaluate(STATS)), flush=True)
                # the shimmer, 1:1: the boss's chest and the deck below it
                from PIL import Image
                full = Image.open(shots[-1]); full.crop((W // 2 - 300, 120, W // 2 + 300, 420)).save(out / f'{boss}_shimmer_body.png')
                full.crop((W // 2 - 400, H - 330, W // 2 + 400, H - 80)).save(out / f'{boss}_shimmer_deck.png')
                # gore 0: the cracks and chips stay, the blood goes
                pg.evaluate("()=>__gm.setGore(0)"); pg.wait_for_timeout(1200)
                fp = out / f'{boss}_lv5_gore0.png'; pg.screenshot(path=str(fp)); shots.append(fp); labels.append('level 5, gore 0')
                Image.open(fp).crop((W // 2 - 300, 120, W // 2 + 300, 420)).save(out / f'{boss}_gore0_body.png')
                print(boss, 'gore0', json.dumps(pg.evaluate(STATS)), flush=True)
                grid(shots, labels, out / f'{boss}_levels.png', 4, f'{boss} - damage levels - {label}')
                for s in shots: s.unlink()
                print(out / f'{boss}_levels.png', out / f'{boss}_shimmer_body.png', out / f'{boss}_shimmer_deck.png', flush=True)
                pg.close()
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
