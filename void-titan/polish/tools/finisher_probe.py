"""rj-chain-5: land each hero's plain finisher in the real game and keep four consecutive frames of it, one strip per hero.

    py void-titan/polish/tools/finisher_probe.py --shots DIR [--heroes Storm,Blade,Frost,Ember] [--keys FFF]

Takes the player's own path into a solo fight, holds the boss still, gives the hero the asked roster slot, presses the string and
saves a 4-frame strip cropped to the hero's side. Fails if a string does not count or the page throws.
"""
import sys, io, threading, http.server, socketserver, functools
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import menu_flow
from PIL import Image

arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
KEYS = arg('--keys', 'FFF'); HEROES = arg('--heroes', 'Storm,Blade,Frost,Ember').split(',')
ROOT = HERE.parents[2]; SHOTS = Path(arg('--shots', str(HERE.parent / 'out' / 'finisher')))


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    from playwright.sync_api import sync_playwright
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []; bad = []
    SHOTS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        ctx = br.new_context(viewport={"width": 1280, "height": 640})
        ctx.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('brp-learn','{\"tut\":1}')")
        ctx.add_init_script("(()=>{const rp=performance.now.bind(performance),raf=requestAnimationFrame.bind(window);let k=1,base=0,off=0;performance.now=()=>off+(rp()-base)*k;window.__slow=f=>{off=performance.now();base=rp();k=f};window.requestAnimationFrame=cb=>raf(()=>cb(performance.now()))})()")
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
        walk = menu_flow.Walker(pg, "chain", errors)
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(800)
        walk.start_solo_fight()
        pg.wait_for_function("__sbf.app.S.phase==='play'&&__sbf.app.S.boss.state!=='intro'", timeout=25000)
        pg.evaluate("""async()=>{const m=await import('./sim.js');window.__R=m.ROSTER;
          const a=__sbf.app,S=a.S,h=S.heroes.find(h=>!h.cpu);window.__h=h;S.heroes=[h];
          window.__N=new Set(Object.values(m.STRINGS).flatMap(s=>[s.n,s.up,s.mid,s.end]));const P=S.fx.push;S.fx.push=function(e){if(e&&e[0]==='tx'&&__N.has(e[1]))window.__landed=1;return P.call(this,e)};
          window.__keep=setInterval(()=>{Object.assign(S.boss,{state:'idle',st:0,next:999,supT:999,hp:S.boss.max});S.mobs=[];h.inv=999;h.hp=h.maxHp},16)}""")
        for name in HEROES:
            pg.evaluate("n=>{const i=__R.findIndex(r=>r.n===n);if(i<0)throw new Error('no hero '+n);__h.ch=i;__h.str=null;__h.act=null;__h.x=-1.6;__h.face=1}", name)
            pg.wait_for_timeout(4200)
            ok = True
            for i in range(3):
                pg.evaluate("__h.x=-1.6;__h.face=1")
                # armed before the press: a melee finisher can land within the press itself
                if i == 2: pg.evaluate('window.__landed=0;__slow(.1)')
                k = 'Key' + KEYS[i]; pg.keyboard.down(k); pg.wait_for_timeout(50); pg.keyboard.up(k)
                if i < 2:
                    try: pg.wait_for_function(f"__h.str&&__h.str.s.length>={i+1}&&!__h.act", polling=15, timeout=4000)
                    except Exception:
                        bad.append(f'{name}: press {i+1} of {KEYS} did not count: ' + str(pg.evaluate("({s:__h.str,a:__h.act,x:__h.x})"))); ok = False; break
            if not ok: continue
            frames = []
            try: pg.wait_for_function('window.__landed', polling=15, timeout=40000)
            except Exception:
                bad.append(f'{name}: the finisher of {KEYS} never landed: ' + str(pg.evaluate("({s:__h.str,a:__h.act,x:__h.x,y:__h.y,boss:__sbf.app.S.boss.x,state:__sbf.app.S.boss.state,phase:__sbf.app.S.phase})")))
                pg.evaluate('__slow(1)'); pg.wait_for_timeout(1500); continue
            for _ in range(4):
                im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB').crop((200, 150, 760, 630)); frames.append(im.resize((280, 240)))
                pg.wait_for_timeout(750)
            strip = Image.new('RGB', (280 * 4 + 12, 240), (255, 255, 255))
            for j, f in enumerate(frames): strip.paste(f, (j * 284, 0))
            strip.save(SHOTS / f'{name}_{KEYS}.png'); print('shot', name)
            pg.evaluate('__slow(1)'); pg.wait_for_timeout(1500)
        br.close()
    srv.shutdown()
    bad += errors
    for b in bad: print('FAIL', b)
    print('PASS finisher_probe' if not bad else f'{len(bad)} findings')
    sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
