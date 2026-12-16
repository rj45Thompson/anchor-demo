"""rj-chain-1: three pressed lights in the real game; the third must be the hero's finisher.

    py void-titan/polish/tools/chain_probe.py [--root DIR] [--shots DIR] [--before]

Takes the player's own path into a solo fight, holds the boss still beside the hero and presses F three times, each once the last
has connected and ended. Saves a frame just after the third lands. --before: an older build, nothing is asserted, the frame only.
"""
import sys, threading, http.server, socketserver, functools
from pathlib import Path
HERE = Path(r'D:\code\anchor-demo-polish\void-titan\polish\tools') if 'scratchpad' in str(Path(__file__)) else Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import menu_flow

arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
KEYS = arg('--keys', 'FFF')   # rj-chain-2: F light, E heavy, e.g. FFE the launcher, FEF the middle-heavy, EEE the ender
ROOT = Path(arg('--root', str(HERE.parents[2]))); SHOTS = arg('--shots', None); BEFORE = '--before' in sys.argv


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    from playwright.sync_api import sync_playwright
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []; bad = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        ctx = br.new_context(viewport={"width": 1280, "height": 640})
        ctx.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('brp-learn','{\"tut\":1}')")
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
        walk = menu_flow.Walker(pg, "chain", errors)
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(800)
        walk.start_solo_fight()
        pg.wait_for_function("__sbf.app.S.phase==='play'&&__sbf.app.S.boss.state!=='intro'", timeout=25000)
        pg.evaluate("""()=>{const a=__sbf.app,S=a.S,h=S.heroes.find(h=>!h.cpu);window.__h=h;S.heroes=[h];
          window.__keep=setInterval(()=>{Object.assign(S.boss,{state:'idle',st:0,next:999,supT:999,hp:S.boss.max});S.mobs=[];h.inv=999;h.hp=h.maxHp},16);
          h.x=-1.6;h.face=1;window.__max=0;window.__fin=0;
          const t=()=>{if(h.str)window.__max=Math.max(window.__max,h.str.s.length);if(h.act&&h.act.fin)window.__fin=h.act.fin;requestAnimationFrame(t)};t()}""")
        pg.wait_for_timeout(2500)
        for i in range(3):
            pg.evaluate("__h.x=-1.6;__h.face=1")
            k = 'Key' + KEYS[i]; pg.keyboard.down(k); pg.wait_for_timeout(50); pg.keyboard.up(k)
            if i < 2:
                if BEFORE: pg.wait_for_timeout(330)
                else:
                    try: pg.wait_for_function(f"__h.str&&__h.str.s.length>={i+1}&&!__h.act", polling=15, timeout=3000)
                    except Exception:
                        bad.append(f'press {i+1} of {KEYS} did not count: ' + str(pg.evaluate("({s:__h.str,a:__h.act,x:__h.x,m:__max})"))); break
        pg.wait_for_timeout(420)
        if SHOTS:
            Path(SHOTS).mkdir(parents=True, exist_ok=True)
            pg.screenshot(path=str(Path(SHOTS) / (f'chain_{KEYS}_' + ('before.png' if BEFORE else 'after.png'))))
        pg.wait_for_timeout(600)
        want = {'FFF': 'n', 'FFE': 'up', 'FEF': 'mid', 'EEE': 'end'}[KEYS]; got = pg.evaluate("__fin")
        if not BEFORE and got != want: bad.append(f'{KEYS} gave {got!r}, not {want!r}')
        br.close()
    srv.shutdown()
    bad += errors
    for b in bad: print('FAIL', b)
    print(f'PASS chain_probe {KEYS}' if not bad else f'{len(bad)} findings')
    sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
