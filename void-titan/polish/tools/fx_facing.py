"""Effects must follow the attacker's facing (RJ 12-10: "some weapon effects are not facing the way as the character").

    py void-titan/polish/tools/fx_facing.py [--hero Name ...] [--moves a,m,hv,s0,s1,s2] [--quiet]

For every hero and every move (light a, medium m, heavy hv, specials s0 s1 s2) the REAL sim fires the move twice in a frozen scene:
  RIGHT: the hero stands at x=-6 facing +1 (toward the boss), LEFT: at x=+6 facing -1. The scene is mirror-symmetric (boss at x=0).
Everything the move spawns is measured against the hero, signed by facing, so "in front" is positive for both:
  (only effects on the hero's plane count: boss hits land at random spots and are the same either way)
  pos    pack particles                     mean (x - hero.x) * face
  spray  particles away from their emitter  mean (x - emitter.x) * face     (a cone spraying the way the hero faces / not)
  orig   each effect's emitter at spawn     mean / farthest forward (omax) / farthest back (omin) of (x - hero.x) * face
  bfar   recipe + boss beams                the vertex of each visible beam quad farthest from the hero, signed by facing
  trail  weapon swing ribbon                centroid of the visible ribbon
  proj   the sim's hero projectiles         mean (x - hero.x) * face
  evt    the sim's fx events (b, z, bm, r)  mean (x - hero.x) * face
A mirrored scene must read the same: |RIGHT - LEFT| over the tolerance is a FAIL (the effect ignored the hero's facing).
One headless browser page per hero, closed at the end; exits 1 on any FAIL or page error, 2 when a fight cannot start.
"""
import sys, json, subprocess, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
# GATED: the sim's own hero projectiles must mirror ("proj"), the weapon ribbon must mirror ("trail", loose: the model is right-handed, so a hand-held
# tip sits up to ~1.7 off in a mirror), plus three absolute rules below (muzzle, front-motion, projectile streak). Everything else is REPORTED by --dump but not
# gated: positions of random-angle rings, jitter columns and drifting particles differ between two runs facing the same way by more than any real fault would
# (measured with --same), so a mirror gate on them only measures noise.
TOL = {"proj": 0.8, "trail": 1.8}
MUZZLE_MIN = 0.8
FRONT_MIN = 0.5
AIM_MIN = 0.8
MOVES = ["a", "m", "hv", "s0", "s1", "s2"]

# S.noCrit (UC-SBF28): a crit in one of the two mirrored runs and not the other (the roll stream moves on) is 1.75x the hit and a
# camera beat, so the two runs stop mirroring (Star hv spray 0.77, measured). This gate measures facing, so crits are off here.
SETUP_JS = r"""async(hero)=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);if(ch<0)return 'no hero '+hero;
 const A=__sbf.app,F=__sbfFx,V=__sbf.view,raf=()=>new Promise(r=>requestAnimationFrame(()=>r()));
 A.role='local';A.mode='solo';__sbf.startLocal([ch],0);await new Promise(r=>setTimeout(r,300));await V.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';A.S.noCrit=1;
 const t0=performance.now();while(A.S.boss.state==='intro'&&performance.now()-t0<20000)await new Promise(r=>setTimeout(r,50));
 A.S.boss.next=99;await new Promise(r=>setTimeout(r,1800));
 const S=A.S,h=S.heroes[0],scene=V.showcase.scene;A.paused=true;F.timeScale=0;
 let fake=5e6;performance.now=()=>fake;   // the view throttles bursts by wall-clock time: a frozen scene needs a frozen clock, stepped by hand
 let seed=1;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const ff=window.__ff={};let cur=null;const Rec=[],orec=F.recipe;
 // the recipe steps that go "to the front" (fan, sweep) with the attacker as their anchor: remember each one's anchor at the cast, so what they spawn is measured against THEIR anchor
 F.recipe=function(steps,A,face){const r=orec.call(this,steps,A,face);for(const s of steps)if((s.m==='fan'||s.m==='sweep')&&!String(s.at).startsWith('boss')){const P=A(s.at,s.k)[0];Rec.push({s,x:P.x})}return r};const snapH=structuredClone(h),snapB=structuredClone(S.boss),back=(o,sn)=>{for(const k of Object.keys(o))delete o[k];Object.assign(o,structuredClone(sn))};
 // one case: a move fired facing f; runs to tick stopT and returns (so the page can be shot), rest() runs the remaining ticks and returns the measurements
 ff.start=async(mv,f)=>{
   back(h,snapH);back(S.boss,snapB);for(const k of ['projs','zones','sums','mobs','timers'])if(Array.isArray(S[k]))S[k].length=0;   // every case starts from the same hero and boss
   h.x=-6*f;h.face=f;h.y=0;h.vx=0;h.vy=0;h.hp=h.maxHp=9999;h.inv=99;h.mana=1e4;h.down=false;h.cd=[0,0,0];h.act=null;h.sup=null;S.boss.next=99;S.projs.length=0;S.fx.length=0;A.fxLocal.length=0;
   for(let i=0;i<14;i++)await raf();   // the hero turns and the view's own state (zones, summons) catches up with the cleared sim FIRST,
   S.fx.length=0;A.fxLocal.length=0;fake+=60000;for(let i=0;i<1200;i++)F.step(1/60);   // then every old effect is flushed (ground decals live 5 s+)
   seed=777;const pc={...h.pc};pc[mv]=(pc[mv]||0)+1;
   Rec.length=0;cur={mv,f,pc,t:0,T:mv[0]==='s'?80:36,seen:new WeakSet(),fan:new WeakSet(),acts:{},ext:{omax:-1e9,omin:1e9},acc:{aim:[0,0],fdir:[0,0],bfar:[0,0],cspray:[0,0],pos:[0,0],spray:[0,0],trail:[0,0],proj:[0,0],evt:[0,0],orig:[0,0]}}};
 ff.run=async(upTo)=>{const c=cur,f=c.f,add=(k,v)=>{c.acc[k][0]+=v;c.acc[k][1]++};
   while(c.t<Math.min(upTo,c.T)){c.t++;fake+=100/3;seed=777+c.t*131;
    for(let q=0;q<2;q++){m.step(S,1/60,{[h.id]:{pc:{...c.pc}}});
     for(const e of S.fx){const k=e[0];const ev=x=>{if(Math.abs(x-h.x)<4)add('evt',(x-h.x)*f)};if(k==='b'||k==='r')ev(e[1]);else if(k==='z'||k==='bm'){ev(e[1]);ev(e[4])}}
     A.fxLocal.push(...S.fx);S.fx.length=0}
    if(h.act)c.acts[h.act.k]=1;
    for(const R of Rec)if(R.s.m==='fan')for(const p of F.parts){const I=p.I;if(I.id===R.s.fx&&!c.fan.has(I)&&Math.abs(I.x-R.x)<R.s.r*1.5+1){c.fan.add(I);add('fdir',(I.x-R.x)*f)}}
    await raf();seed=991+c.t*17;F.step(2/60);
    for(const p of F.parts){if(p.I.z<=-1||p.I.y>=6)continue;add('pos',(p.x-h.x)*f);add('spray',(p.x-p.I.x)*f);if(!c.seen.has(p.I)){c.seen.add(p.I);const o=(p.I.x-h.x)*f;if(Math.abs(o)<3.5){add('orig',o);c.ext.omax=Math.max(c.ext.omax,o);c.ext.omin=Math.min(c.ext.omin,o)}}if(/\.cast$/.test(p.I.id)&&Math.abs(p.I.x-h.x)<2.5&&c.t<12&&p.I.e.layers.some(L=>L.shape&&[2,4,8].includes(L.shape.type)))add('cspray',(p.x-p.I.x)*f)}
    for(const p of S.projs)if(p.team==='hero')add('proj',(p.x-h.x)*f);
    // the streak body of a projectile (Stretch mode, start speed ~0) is drawn ALONG its velocity: that velocity must point where the projectile flies
    for(const p of F.parts){if(p.L.mode!=='Stretch'||!/\.proj$/.test(p.I.id)||Math.hypot(p.vx,p.vy)>.01*p.I.s)continue;let best=null,bd=9;for(const q of S.projs){if(q.team!=='hero')continue;const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<bd){bd=d;best=q}}
     if(best&&bd<1.5){const a=Math.hypot(p.vx,p.vy),b=Math.hypot(best.vx,best.vy);if(a>0&&b>0)add('aim',(p.vx*best.vx+p.vy*best.vy)/(a*b))}}
    scene.traverse(o=>{if(!o.isMesh||!o.visible||!o.material||!o.geometry||!o.geometry.attributes.position)return;const mt=o.material,P=o.geometry.attributes.position;
     const beam=mt.uniforms&&mt.uniforms.spd,trail=mt.vertexColors&&mt.blending===2&&P.count===28;if(!beam&&!trail)return;let sx=0,far=0;for(let i=0;i<P.count;i++){sx+=P.getX(i)}if(beam){const ax=(P.getX(0)+P.getX(1))/2,bx=(P.getX(2)+P.getX(3))/2,ea=(ax-h.x)*f,eb=(bx-h.x)*f;far=Math.abs(eb)>Math.abs(ea)?eb:ea;for(const R of Rec)if(R.s.m==='sweep'&&Math.abs(ax-R.x)<1.5)add('fdir',(bx-ax)*f)}if(trail)add('trail',(sx/P.count-h.x)*f);else add('bfar',far)})}
   S.projs.length=0;const acc=c.acc;
   const o=Object.fromEntries(Object.entries(acc).map(([k,v])=>[k,v[1]?+(v[0]/v[1]).toFixed(2):null]));for(const k in c.ext)o[k]=Math.abs(c.ext[k])>1e8?null:+c.ext[k].toFixed(2);o.n=acc.pos[1]+acc.trail[1]+acc.proj[1]+acc.evt[1];o.acts=Object.keys(c.acts).join('+');return o};
 ff.at=()=>{const c=V.showcase.camera,v=new c.position.constructor(h.x,h.y+1.4,0).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]};
 return 'ok'}"""


def main():
    a = sys.argv[1:]
    heroes, moves, quiet, shots, dump, same, tick = [], MOVES, False, None, False, False, None
    while a:
        x = a.pop(0)
        if x == "--hero": heroes.append(a.pop(0))
        elif x == "--moves": moves = a.pop(0).split(",")
        elif x == "--quiet": quiet = True
        elif x == "--dump": dump = True
        elif x == "--tick": tick = int(a.pop(0))   # with --shots: the tick to shoot at (default 8, specials 3)
        elif x == "--same": same = True   # self-test: fire facing RIGHT twice, the difference is the measurement noise floor
        elif x == "--shots": shots = Path(a.pop(0)); shots.mkdir(parents=True, exist_ok=True)   # a crop around the hero mid-move, per facing

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, fails, rows = [], [], []
    names = heroes or json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        "import('file:///" + str(ROOT / 'void-titan/sim.js').replace('\\', '/') + "').then(m=>console.log(JSON.stringify(m.ROSTER.map(r=>r.n))))"]))
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for hero in names:
                pg = br.new_page(viewport={"width": 1280, "height": 640})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                ok = pg.evaluate(SETUP_JS, hero)
                if ok != "ok":
                    print("FAILED:", hero, ok); sys.exit(2)
                pg.evaluate("async()=>{await __ff.start('a',1);await __ff.run(1e9)}")   # a warm-up case: the first one lands the hero (dust) and caches models
                res = {}
                for mv in moves:
                    res[mv] = {}
                    for idx, f in enumerate((1, 1) if same else (1, -1)):
                        pg.evaluate("([mv,f])=>__ff.start(mv,f)", [mv, f])
                        if shots:
                            pg.evaluate("(n)=>__ff.run(n)", tick or (8 if mv[0] != "s" else 3))
                            sx, sy = pg.evaluate("()=>__ff.at()")
                            from PIL import Image
                            import io
                            im = Image.open(io.BytesIO(pg.screenshot())); x0 = int(max(0, min(im.width - 420, sx - 210))); y0 = int(max(0, min(im.height - 320, sy - 200)))
                            im.crop((x0, y0, x0 + 420, y0 + 320)).resize((840, 640)).save(shots / f"{hero}_{mv}_{'R' if f > 0 else 'L'}.png")
                        res[mv]["1" if idx == 0 else "-1"] = pg.evaluate("()=>__ff.run(1e9)")
                pg.close()
                for mv in moves:
                    R, L = res[mv]["1"], res[mv]["-1"]
                    bad = []
                    for k, tol in TOL.items():
                        if R[k] is None and L[k] is None: continue
                        if R[k] is None or L[k] is None: bad.append(f"{k}: only one side spawned ({R[k]} vs {L[k]})"); continue
                        if abs(R[k] - L[k]) > tol: bad.append(f"{k}: R {R[k]:+.2f} L {L[k]:+.2f} (diff {abs(R[k]-L[k]):.2f} > {tol})")
                    if dump: print('   R', R); print('   L', L)
                    # a ranged basic (shoot / cast / wave) starts with a muzzle: its spray must go the way the hero faces, both ways. A mirror test cannot see
                    # a cone aimed at the camera (it is the same on both sides), so this one is absolute. Basics only: a special's own recipe may burst a cast around the hero.
                    for nm, V in (("R", R), ("L", L)):
                        if mv in ("a", "m", "hv") and V["cspray"] is not None and V["cspray"] < MUZZLE_MIN: bad.append(f"muzzle {nm}: cast spray {V['cspray']} < +{MUZZLE_MIN} (the cast does not spray the way the hero faces)")
                        if V["aim"] is not None and V["aim"] < AIM_MIN: bad.append(f"projectile {nm}: its streak lies {V['aim']:+.2f} along the flight (cos), < {AIM_MIN} (it points anywhere but where it flies)")
                        if V["fdir"] is not None and V["fdir"] < FRONT_MIN: bad.append(f"front-motion {nm}: fan/sweep goes {V['fdir']} from its anchor, < +{FRONT_MIN} (it goes behind the hero)")
                    rows.append((hero, mv, R, L, bad))
                    if bad: fails.append((hero, mv, bad))
                    if not quiet or bad:
                        print(f"{'FAIL' if bad else 'ok  '} {hero:7} {mv:3} n={R['n']:>5}/{L['n']:<5} " + ("; ".join(bad) if bad else ""))
                        sys.stdout.flush()
        finally:
            br.close(); srv.shutdown()
    silent = [f"{h} {mv}" for h, mv, R, L, b in rows if R["n"] == 0 and L["n"] == 0]
    if silent: print("SPAWNED NOTHING (measure blind):", ", ".join(silent))
    print(f"{len(rows)} hero-moves checked, {len(fails)} FAIL")
    if errors: print("PAGE ERRORS:", errors[:5]); sys.exit(1)
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
