"""rj-chain-3: forward, back and up on the ender's press, in the real game, on keys, a gamepad and the touch stick.

    py void-titan/polish/tools/chain_dir_probe.py [--shots DIR]

Takes the player's own path into a solo fight, holds the boss still, lands two lights and presses the third with a direction held.
All nine must come out as that variant (RUSH, FADE, RISER). The gamepad is a stub behind navigator.getGamepads, the touch stick is
driven with pointer events on the real controls at 800x400.
"""
import sys, threading, http.server, socketserver, functools
from pathlib import Path
HERE = Path(r'D:\code\anchor-demo-polish\void-titan\polish\tools') if 'scratchpad' in str(Path(__file__)) else Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import menu_flow

SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


KEYS = {'f': 'KeyD', 'b': 'KeyA', 'u': 'KeyW'}
PAD = {'f': "__pad.axes[0]=1", 'b': "__pad.axes[0]=-1", 'u': "__pad.buttons[0].pressed=true"}
STICK = {'f': (.8, 0), 'b': (-.8, 0), 'u': (0, -.8)}
TOUCH = """([sel,type,dx,dy,id])=>{const e=document.querySelector(sel);if(!e)throw new Error('no '+sel);const r=e.getBoundingClientRect();
  if(!r.width)throw new Error(sel+' is not laid out');
  e.dispatchEvent(new PointerEvent(type,{pointerId:id,bubbles:true,cancelable:true,clientX:r.left+r.width*(.5+dx/2),clientY:r.top+r.height*(.5+dy/2)}))}"""


def light(pg, how):
    if how == 'keys':
        pg.keyboard.down('KeyF'); pg.wait_for_timeout(70); pg.keyboard.up('KeyF')
    elif how == 'pad':
        pg.evaluate("__pad.buttons[2].pressed=true"); pg.wait_for_timeout(90); pg.evaluate("__pad.buttons[2].pressed=false")
    else:
        s = '#controls .btn.atk[data-k=a]'
        pg.evaluate(TOUCH, [s, 'pointerdown', 0, 0, 12]); pg.wait_for_timeout(70); pg.evaluate(TOUCH, [s, 'pointerup', 0, 0, 12])


def hold(pg, how, d, on):
    if how == 'keys':
        (pg.keyboard.down if on else pg.keyboard.up)(KEYS[d])
    elif how == 'pad':
        pg.evaluate(PAD[d] if on else "__pad.axes[0]=0;__pad.buttons[0].pressed=false")
    else:
        dx, dy = STICK[d]
        pg.evaluate(TOUCH, ['#controls .stick', 'pointerdown' if on else 'pointerup', dx, dy, 11])


def main():
    from playwright.sync_api import sync_playwright
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(HERE.parents[2])))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []; bad = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        for how in ('keys', 'pad', 'touch'):
            opt = {"viewport": {"width": 800, "height": 400}, "has_touch": True, "is_mobile": True} if how == 'touch' else {"viewport": {"width": 1280, "height": 640}}
            ctx = br.new_context(**opt)
            ctx.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('brp-learn','{\"tut\":1}')")
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
            walk = menu_flow.Walker(pg, "chaindir", errors)
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(800)
            walk.start_solo_fight()
            pg.wait_for_function("__sbf.app.S.phase==='play'&&__sbf.app.S.boss.state!=='intro'", timeout=25000)
            if how == 'pad':
                pg.evaluate("""()=>{window.__pad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
                  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[__pad,null]})}""")
            pg.evaluate("""()=>{const a=__sbf.app,S=a.S,h=S.heroes.find(h=>!h.cpu);window.__h=h;S.heroes=[h];
              window.__keep=setInterval(()=>{Object.assign(S.boss,{state:'idle',st:0,next:999,supT:999,hp:S.boss.max});S.mobs=[];h.inv=999;h.hp=h.maxHp},16);
              window.__dv=null;const t=()=>{if(h.act&&h.act.fin&&!window.__dv)window.__dv=h.act.dv||'none';requestAnimationFrame(t)};t()}""")
            pg.wait_for_timeout(2500)
            for d in ('f', 'b', 'u'):
                pg.wait_for_timeout(1400)
                pg.evaluate("__h.str=null;__h.act=null;__h.buf=null")
                ok = True
                for i in range(2):
                    pg.evaluate("__h.x=-3.2;__h.face=1")
                    light(pg, how)
                    try: pg.wait_for_function(f"__h.str&&__h.str.s.length>={i+1}&&!__h.act", polling=15, timeout=3000)
                    except Exception:
                        bad.append(f'{how} {d}: light {i+1} did not count: ' + str(pg.evaluate("({s:__h.str,a:__h.act,x:__h.x})"))); ok = False; break
                if not ok: continue
                pg.evaluate("__h.x=-4.5;__h.face=1;window.__dv=null")
                hold(pg, how, d, True); pg.wait_for_timeout(70 if how != 'pad' else 90)
                light(pg, how); pg.wait_for_timeout(120)
                hold(pg, how, d, False); pg.wait_for_timeout(230)
                if SHOTS and how != 'pad':
                    Path(SHOTS).mkdir(parents=True, exist_ok=True)
                    pg.screenshot(path=str(Path(SHOTS) / f'dir_{how}_{d}.png'))
                pg.wait_for_timeout(300)
                got = pg.evaluate("__dv")
                if got != d: bad.append(f'{how}: {d} gave {got!r}')
                else: print(f'ok {how} {d}')
            ctx.close()
        br.close()
    srv.shutdown()
    bad += errors
    for b in bad: print('FAIL', b)
    print('PASS chain_dir_probe' if not bad else f'{len(bad)} findings')
    sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
