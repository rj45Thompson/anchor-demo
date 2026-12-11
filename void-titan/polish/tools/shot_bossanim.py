"""Evidence for UC-SBF29 (the boss reads as alive and dangerous): a strip of 8 frames per boss and a motion number.

    py void-titan/polish/tools/shot_bossanim.py <label> [boss ...]      -> polish/out/bossanim/<label>/<boss>_strip.png + motion.json

For every boss (default: all six) one local fight with one hero and no CPU heroes:
  idle      3 s with the boss held in idle (b.next pinned), frames 0-1
  attack    one attack forced (champion Mace Slam, seraph Judgement Feathers, the rest Shock): frames at 45 % and 90 % of the
            sim's telegraph (wind-up), 90 ms after b.fired (strike) and 0.45 sim-s later (recovery), frames 2-5
  hit       a heavy hit on the boss (4 % of its health off and the sim's own ['k',0,0,2] event), frames at +0.06 s and +0.3 s, frames 6-7
Segments: 'idle' = the 3 s hold, 'attack' = from the forced attack until 1 s after it ends, 'hit' = from the hit to the end.
The motion number is the mean screen-space movement of the boss's bounding box per second: every animation frame, every bone of
the boss model is projected through a FIXED reference camera (the game's CAM rest pose, 1280 x 640), so camera shake and the
team-follow camera do not count; movement = the mean of the four box edges' change, summed and divided by the elapsed time.
Reported for the idle part, the attack part and the whole run. Also the ANCHOR DRIFT (world units, mean and max): the distance between
the drawn head (view.js headW) and the sim's head(S), where sim-side effects (Rally stars, statuses, super finishers) are spawned; and fx_err_max: the same after view.js moves a sim
effect spawned in the boss's space (z < -6) by the layer's head shift (what a burst or drain at the boss is actually off by). The hero is kept at full health so the run is the same every time.
Exits 2 if a fight or an attack cannot be started, 1 on any page error. One headless browser, closed at the end.
"""
import sys, json, time, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'void-titan' / 'polish' / 'out' / 'bossanim'
BOSSES = ['champion', 'knight', 'seraph', 'sovereign', 'vharaxis', 'colossus']
# the attack each strip shows, and its telegraph in sim seconds at spd 1 (sim.js: maceslam tele 1.4/b.spd, feathers 1.5/b.spd, shock .9/b.spd)
ATK = {'champion': ('maceslam', 1.4), 'seraph': ('feathers', 1.5)}
DEFAULT_ATK = ('shock', .9)
LABELS = ['idle', 'idle +1.4 s', 'wind-up 45 %', 'wind-up 90 %', 'strike', 'recovery', 'hit +0.06 s', 'hit +0.3 s']

START = """async([id])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
 await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(id==='colossus')A.S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);
 if(!m.pickBoss(A.S,id))return 'pick failed';window.__m=m;
 // keep the run repeatable: the hero stands at x 4 at full health; the boss stays idle unless this tool starts an attack
 window.__hold=true;clearInterval(window.__hi);window.__hi=setInterval(()=>{const S=__sbf.app.S;if(!S)return;const h=S.heroes[0];if(h){h.hp=h.maxHp;h.down=false}
  if(__hold&&S.boss.state==='idle'){S.boss.next=9;S.boss.supT=99}},16);return 'ok'}"""
SAMPLE = """()=>{const V=__sbf.view,T=V.showcase.THREE,C=V.showcase.CAM,cam=new T.PerspectiveCamera(V.showcase.camera.fov,2,.1,500);
 cam.position.set(0,C.y,C.z);cam.lookAt(0,C.ly,C.lz);cam.updateMatrixWorld(true);const p=new T.Vector3();window.__mm=[];window.__mmOn=true;
 const f=()=>{if(!__mmOn)return;requestAnimationFrame(f);const m=V.showcase.boss.pivot;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,n=0;
  m.traverse(o=>{if(!o.isBone)return;o.getWorldPosition(p).project(cam);const x=(p.x+1)*640,y=(1-p.y)*320;n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y});
  const B=V.showcase.boss,hw=B.pivot.localToWorld(B.headLocal.clone()),hs=__m.head(__sbf.app.S);   // anchor drift: the drawn head vs the sim's head(S), where sim effects spawn
  const sh=globalThis.__sbfBossAnim&&globalThis.__sbfBossAnim.shift||{x:0,y:0,z:0};   // what view.js adds to a sim effect spawned in the boss's space
  if(n)__mm.push([performance.now()/1000,window.__seg||'idle',x0,y0,x1,y1,Math.hypot(hw.x-hs.x,hw.y-hs.y,hw.z-hs.z),Math.hypot(hw.x-hs.x-sh.x,hw.y-hs.y-sh.y,hw.z-hs.z-sh.z)])};requestAnimationFrame(f)}"""


def motion(samples):
    def rate(pred):
        d = t = 0.0
        for a, b in zip(samples, samples[1:]):
            if not (pred(a[1]) and pred(b[1])): continue
            dt = b[0] - a[0]
            if dt <= 0 or dt > .25: continue
            d += sum(abs(b[i] - a[i]) for i in range(2, 6)) / 4; t += dt
        return round(d / t, 1) if t else None
    return {'idle': rate(lambda s: s == 'idle'), 'attack': rate(lambda s: s == 'attack'), 'hit': rate(lambda s: s == 'hit'),
            'all': rate(lambda s: True), 'samples': len(samples),
            'drift_mean': round(sum(s[6] for s in samples) / max(1, len(samples)), 2), 'drift_max': round(max((s[6] for s in samples), default=0), 2),
            'fx_err_max': round(max((s[7] for s in samples), default=0), 2)}


def strip(paths, out, title):
    from PIL import Image, ImageDraw
    W, H = 480, 240
    im = Image.new('RGB', (W * 4, H * 2 + 24), (10, 10, 14)); d = ImageDraw.Draw(im)
    d.text((6, 4), title, fill=(255, 255, 255))
    for i, p in enumerate(paths):
        fr = Image.open(p).convert('RGB').resize((W, H)); x, y = (i % 4) * W, 24 + (i // 4) * H
        im.paste(fr, (x, y)); d.rectangle([x, y, x + 150, y + 16], fill=(0, 0, 0)); d.text((x + 4, y + 2), f'{i} {LABELS[i]}', fill=(255, 230, 80))
    im.save(out)


def main():
    label = sys.argv[1]; bosses = sys.argv[2:] or BOSSES
    out = OUT / label; out.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors, result = [], {}
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for boss in bosses:
                pg = br.new_page(viewport={"width": 1280, "height": 640})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                if pg.evaluate(START, [boss]) != 'ok':
                    print('FAILED: fight', boss); sys.exit(2)
                pg.wait_for_function("__sbf.app.S.boss.state==='idle'", timeout=20000)
                pg.wait_for_timeout(400)
                pg.evaluate("()=>{window.__seg='idle'}"); pg.evaluate(SAMPLE)
                shots = []
                def shot(i):
                    f = out / f'{boss}_{i}.png'; pg.screenshot(path=str(f)); shots.append(f)
                pg.wait_for_timeout(600); shot(0); pg.wait_for_timeout(1400); shot(1)
                atk, tell0 = ATK.get(boss, DEFAULT_ATK)
                ok = pg.evaluate("k=>{__hold=false;window.__seg='attack';return __m.forceAttack(__sbf.app.S,k)}", atk)
                if not ok:
                    print('FAILED: attack', boss, atk); sys.exit(2)
                spd = pg.evaluate("()=>__sbf.app.S.boss.spd||1"); tell = tell0 / spd
                pg.wait_for_function(f"__sbf.app.S.boss.st>={tell * .45}", timeout=10000); shot(2)
                pg.wait_for_function(f"__sbf.app.S.boss.st>={tell * .9}", timeout=10000); shot(3)
                pg.wait_for_function("__sbf.app.S.boss.fired", timeout=10000); pg.wait_for_timeout(90); shot(4)
                pg.wait_for_function(f"__sbf.app.S.boss.st>={tell + .45}||__sbf.app.S.boss.state==='idle'", timeout=10000); shot(5)
                pg.evaluate("()=>{__hold=true}")
                pg.wait_for_function("__sbf.app.S.boss.state==='idle'", timeout=10000); pg.wait_for_timeout(1000)
                pg.evaluate("()=>{window.__seg='hit'}")
                pg.evaluate("()=>{const S=__sbf.app.S,b=S.boss;b.hp=Math.max(1,b.hp-Math.round(b.max*.04));b.flash=.16;S.fx.push(['k',0,0,2])}")
                pg.wait_for_timeout(60); shot(6); pg.wait_for_timeout(240); shot(7); pg.wait_for_timeout(1000)
                sm = pg.evaluate("()=>{__mmOn=false;return __mm}")
                result[boss] = {'atk': atk, **motion(sm)}
                strip(shots, out / f'{boss}_strip.png', f'{boss} - {atk} - {label}')
                for f in shots: f.unlink()
                print(boss, json.dumps(result[boss]), out / f'{boss}_strip.png', flush=True)
                pg.close()
        finally:
            br.close(); srv.shutdown()
    (out / 'motion.json').write_text(json.dumps(result, indent=1))
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
