"""UC-SBF31 strips and frame times: the minions you beat up, and their ragdolls.

    py void-titan/polish/tools/shot_ragdoll.py strips <out_dir>      # a grunt and a shield-bearer: rest, light, heavy (launch), air hit, death, at rest
    py void-titan/polish/tools/shot_ragdoll.py perf                  # frame times: a Brood wave up on every boss; 6 ragdolls live (desktop + phone)

Strips: one PNG per kind per viewport (1280x640 desktop, 390x844 touch), each frame a crop round the minion. The hits are REAL: the
hero's own light and heavy swings (the sim decides them and emits 'mh'); the kill is a light on a minion left at 1 hp. Every 'mh'
the view receives is printed, so a strip says what the sim reported. One headless browser per viewport; a local server only (never
the production lobby).
"""
import sys, json, threading, functools, http.server, socketserver, statistics
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
BOSSES = ["champion", "knight", "seraph", "sovereign", "vharaxis", "colossus"]
VIEWS = {"desktop": dict(viewport={"width": 1280, "height": 640}), "phone": dict(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=2)}

START = """async(boss)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
 await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);if(boss==='colossus')A.S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);if(!m.pickBoss(A.S,boss))return 'pick failed';
 await new Promise(r=>setTimeout(r,4000));Object.assign(A.S.boss,{state:'idle',st:0,next:999,supT:999});
 window.__mh=[];const V=__sbf.view,play=V.play;V.play=ev=>{if(ev[0]==='mh')__mh.push([performance.now(),...ev]);return play(ev)};return 'ok'}"""
# a quiet hero at x 0 facing +x, one minion of kind k at 1.1, nothing else on the walkway
PLANT = """k=>{const S=__sbf.app.S,h=S.heroes[0];Object.assign(S.boss,{state:'idle',st:0,next:999,supT:999});h.inv=999;h.hp=h.maxHp=99999;h.x=0;h.y=0;h.vx=0;h.face=1;
 S.mobs.length=0;const id=(S.mobN=(S.mobN||0)+1);S.mobs.push({id,k,x:1.1,y:0,vy:0,vx:0,face:-1,hp:k==='grunt'?60:110,max:k==='grunt'?60:110,cd:99,wind:0,hurt:0,stun:0,guard:0});__mh.length=0;return id}"""
HOLD = "()=>{const S=__sbf.app.S,h=S.heroes[0];for(const m of S.mobs){m.cd=99;m.x=Math.max(m.x,h.x+.6)}}"


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def open_page(p, view, url, errors):
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
    ctx = br.new_context(**VIEWS[view])
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
    pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
    return br, pg


def tap(pg, key):
    # the hero faces the minion first (its swing hits what is in front)
    pg.evaluate("k=>{const S=__sbf.app.S,h=S.heroes[0],m=S.mobs[0];if(m)h.face=Math.sign(m.x-h.x)||1;__sbf.press(0,k,true);setTimeout(()=>__sbf.press(0,k,false),60)}", key)


def wait_mh(pg, n, what=None, timeout=2500):
    """wait until the view has received n 'mh' events (optionally the n-th of a given kind); returns them"""
    try:
        pg.wait_for_function("([n,w])=>__mh.length>=n&&(w==null||__mh.some(e=>e[5]===w))", arg=[n, what], timeout=timeout)
    except Exception:
        st = pg.evaluate("()=>({mh:__mh.map(e=>e.slice(1)),mobs:__sbf.app.S.mobs.map(m=>[m.id,+m.x.toFixed(2),+m.y.toFixed(2),m.hp]),hero:[+__sbf.app.S.heroes[0].x.toFixed(2),__sbf.app.S.heroes[0].face]})")
        raise RuntimeError(f"no mh #{n} (what {what}) within {timeout} ms: {st}")
    return pg.evaluate("()=>__mh.map(e=>e.slice(1))")


def crop(pg, path, view, x, y=1.2):
    from PIL import Image
    # the strip is about the minion: the hero who hits it (it stands in front of it in a side view) is hidden for the picture
    pg.evaluate("()=>{for(const o of __sbfHeroes.values()){o.g.visible=false;o.shadow.visible=false;o.trail.m.visible=false;o.tag.style.display='none'}}")
    pg.wait_for_timeout(40)
    sx, sy = pg.evaluate("([x,y])=>__sbf.view.mobScreen(x,y)", [x, y])
    pg.screenshot(path=str(path))
    im = Image.open(path)
    k = im.width / pg.viewport_size["width"]
    half = int((115 if view == "desktop" else 75) * k)
    cx, cy = int(sx * k), int(sy * k)
    box = (max(0, cx - half), max(0, cy - half), min(im.width, cx + half), min(im.height, cy + half))
    return im.crop(box).resize((4 * half, 4 * half)) if box[2] - box[0] > 10 else im


def mob_x(pg):
    return pg.evaluate("()=>{const M=__sbfMinions.debug;const o=[...M.objs.values()][0];return o?o.x:(__sbf.app.S.heroes[0].x+1.5)}")


def strips(outdir):
    from PIL import Image, ImageDraw
    outdir = Path(outdir); outdir.mkdir(parents=True, exist_ok=True)
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors, made, log = [], [], {}
    with sync_playwright() as p:
        for view in VIEWS:
            br, pg = open_page(p, view, url, errors)
            try:
                r = pg.evaluate(START, "champion")
                if r != "ok": print("FAILED:", r); sys.exit(2)
                for kind in ("grunt", "shield"):
                    frames = []
                    def snap(label, x=None):
                        x = mob_x(pg) if x is None else x
                        im = crop(pg, outdir / f"_{view}_{kind}.png", view, x)
                        frames.append((label, im))
                    pg.evaluate(PLANT, kind); pg.wait_for_timeout(900); snap("rest")
                    # light: the hero's light swing; caught 0.1 s after the sim reports it
                    tap(pg, "a"); wait_mh(pg, 1); pg.wait_for_timeout(90); snap("light hit"); pg.wait_for_timeout(700); pg.evaluate(HOLD)
                    # heavy: the sim launches it (what 1) and the view ragdolls it
                    n = len(pg.evaluate("()=>__mh")); tap(pg, "hv"); ev = wait_mh(pg, n + 1, 1, 3000); pg.wait_for_timeout(260); snap("heavy: launched")
                    # the air hit (UC-SBF31 4): a light while it is still up (its hp topped up first, so this strip shows the juggle and not a kill)
                    pg.evaluate("()=>{const m=__sbf.app.S.mobs[0];if(m)m.hp=m.max}")
                    n = len(ev); tap(pg, "a")
                    try:
                        wait_mh(pg, n + 1, None, 1500); pg.wait_for_timeout(120); snap("air hit (juggle)")
                    except Exception:
                        snap("air hit MISSED (no mh)")
                    pg.wait_for_timeout(1800); pg.evaluate(HOLD); snap("got up")
                    # the kill: a light on a minion left at 1 hp; then the body at rest
                    pg.evaluate("()=>{const m=__sbf.app.S.mobs[0];if(m){m.hp=1;m.guard=0;m.stun=0}}")
                    x0 = mob_x(pg); n = len(pg.evaluate("()=>__mh")); tap(pg, "a"); ev = wait_mh(pg, n + 1, 2, 3000)
                    # the dead body is framed where it really is (and its shield, for a shield-bearer)
                    where = lambda: pg.evaluate("()=>__sbfMinions.debug.last()")
                    pg.wait_for_timeout(250); L = where(); snap("killed", L["pel"][0] if L else x0)
                    pg.wait_for_timeout(2200); L = where()
                    cx = (L["pel"][0] + L["shield"][0]) / 2 if L and L["shield"] else (L["pel"][0] if L else x0)
                    tag = "(asleep)" if L and L["asleep"] else "(moving)"
                    if L and L["shield"]: tag += f" shield face-up {abs(L['shield'][2]):.2f}"
                    snap(f"at rest {tag}", cx); log[f"{view}/{kind}/rest"] = L
                    log[f"{view}/{kind}"] = pg.evaluate("()=>__mh.map(e=>e.slice(1))")
                    W = sum(im.width for _, im in frames); H = max(im.height for _, im in frames) + 28
                    strip = Image.new("RGB", (W, H), (12, 12, 16)); d = ImageDraw.Draw(strip); x = 0
                    for label, im in frames:
                        strip.paste(im, (x, 28)); d.text((x + 8, 8), label, fill=(240, 240, 240)); x += im.width
                    out = outdir / f"ragdoll_{kind}_{view}.png"; strip.save(out); made.append(out); print(out)
                    (outdir / f"_{view}_{kind}.png").unlink(missing_ok=True)
            finally:
                br.close()
    srv.shutdown()
    print("mh events the view received:", json.dumps(log))
    if errors:
        print("PAGE ERRORS:", errors[:6]); sys.exit(1)


FRAMES = """n=>new Promise(res=>{const t=[];let last=performance.now();function f(now){t.push(now-last);last=now;if(t.length<n)requestAnimationFrame(f);else{t.sort((a,b)=>a-b);res([t[t.length>>1],t[Math.floor(t.length*.95)]])}}requestAnimationFrame(f)})"""
SIX = """()=>{const S=__sbf.app.S,h=S.heroes[0];S.mobs.length=0;const ids=[];for(let i=0;i<6;i++){const id=(S.mobN=(S.mobN||0)+1);ids.push(id);
 S.mobs.push({id,k:i%2?'shield':'grunt',x:-5+i*2,y:0,vy:0,vx:0,face:-1,hp:50,max:60,cd:99,wind:0,hurt:0,stun:0,guard:0})}return ids}"""
KILL = """ids=>{const S=__sbf.app.S;S.mobs=S.mobs.filter(m=>!ids.includes(m.id));for(const id of ids)__sbf.app.fxLocal.push(['mh',id,id%2?1:-1,2,2])}"""


def perf():
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors, rows = [], []
    with sync_playwright() as p:
        for view in VIEWS:
            for boss in BOSSES:
                br, pg = open_page(p, view, url + "&b=" + boss, errors)
                try:
                    r = pg.evaluate(START, boss)
                    if r != "ok": print("FAILED", boss, r); continue
                    # a Brood wave up: the boss's own attack, with the guard heroes' fight paused
                    pg.evaluate("async()=>{const m=await import('./sim.js');m.forceAttack(__sbf.app.S,'brood')}"); pg.wait_for_timeout(2500)
                    nm = pg.evaluate("()=>__sbf.app.S.mobs.length")
                    wave = pg.evaluate(FRAMES, 150)
                    ids = pg.evaluate(SIX); pg.wait_for_timeout(700); pg.evaluate(KILL, ids); pg.wait_for_timeout(100)
                    live = pg.evaluate("()=>__sbfMinions.debug.live")
                    rag = pg.evaluate(FRAMES, 90)
                    row = {"view": view, "boss": boss, "wave_minions": nm, "wave_ms": [round(x, 2) for x in wave], "ragdolls_live": live, "ragdoll_ms": [round(x, 2) for x in rag]}
                    rows.append(row); print(json.dumps(row))
                finally:
                    br.close()
    srv.shutdown()
    for view in VIEWS:
        w = [r["wave_ms"][0] for r in rows if r["view"] == view]; g = [r["ragdoll_ms"][0] for r in rows if r["view"] == view]
        if w: print(f"{view}: median frame with a wave up {statistics.median(w):.2f} ms (worst boss {max(w):.2f}); with ragdolls live {statistics.median(g):.2f} ms (worst {max(g):.2f})")
    if errors:
        print("PAGE ERRORS:", errors[:6]); sys.exit(1)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "strips": strips(sys.argv[2] if len(sys.argv) > 2 else ROOT / "void-titan/polish/shots/ragdoll")
    elif cmd == "perf": perf()
    else: print(__doc__); sys.exit(2)
