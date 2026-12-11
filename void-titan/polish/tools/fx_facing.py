"""Effects must follow the attacker's facing (RJ 12-10: "some weapon effects are not facing the way as the character").

    py void-titan/polish/tools/fx_facing.py [--hero Name ...] [--moves a,m,hv,s0,s1,s2,i:tele,...] [--cases to,away,turn,turnaway | all] [--quiet] [--json FILE]

CASES (UC-FACING, RJ 12-11 "I think I saw the effects on the wrong side of the character once? Check."; void-titan/polish/UC_FACING.md):
  to        the original test below: the hero faces the boss.
  away      the hero faces AWAY from the boss (x=+6 facing +1, x=-6 facing -1). An effect aimed at the boss could hide in "to"; here it shows.
  turn      as "to", and from tick 2 the other direction is held (the sim turns the hero the moment the move lets it).
  turnaway  as "away", with the same turn-around.
  foefront / foebehind  (team versus, --cases all) no boss; one foe 6 ahead or 6 behind the hero at x=0.
"In front" is always read against the facing the SIM uses at that tick (a shot turns a hero that faced away round to the boss; a turn input changes it),
and a muzzle against the facing it was fired with. Absolute rules on every case: muzzle spray, front-motion (fan/sweep, matched to its anchor by its radius),
the projectile streak, a shot that spawns on one side of the hero and flies out the other (uturn), the projectile spawn side. away/turn/turnaway are also
held to the plain case that ends facing the same way (trail). Versus: with the foe behind, an effect the recipe aimed at the boss must land where the move
does (on that foe if it hits it, not on it if the move only hits ahead).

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
MOVES = ["a", "m", "hv", "s0", "s1", "s2", "i:tele", "i:panic", "i:chair", "i:burp"]
SPAWN_MIN = 0.0
# cases: name -> (what, side the hero stands on, press the other direction mid-move). "to" is the original test: the hero faces the boss.
CASES = {"foefront": ("versus, the foe in front", "foefront", False), "foebehind": ("versus, the foe behind the hero", "foebehind", False),
         "to": ("facing the boss", "to", False), "away": ("facing away from the boss", "away", False),
         "turn": ("turns round mid-move, facing the boss", "to", True), "turnaway": ("turns round mid-move, facing away", "away", True)}
# an effect measured in the hero's frame must read the same wherever the boss is and whether or not the hero turned (the dump of a --same run gives the noise floor)
XTOL = {"trail": 1.8}

# S.noCrit (UC-SBF28): a crit in one of the two mirrored runs and not the other (the roll stream moves on) is 1.75x the hit and a
# camera beat, so the two runs stop mirroring (Star hv spray 0.77, measured). This gate measures facing, so crits are off here.
SETUP_JS = r"""async([hero,vsMode])=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);if(ch<0)return 'no hero '+hero;
 const A=__sbf.app,F=__sbfFx,V=__sbf.view,raf=()=>new Promise(r=>requestAnimationFrame(()=>r()));
 A.role='local';A.mode='solo';__sbf.startLocal([ch],0);await new Promise(r=>setTimeout(r,300));await V.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';A.S.noCrit=1;A.S.noCrit=1;
 const t0=performance.now();while(A.S.boss.state==='intro'&&performance.now()-t0<20000)await new Promise(r=>setTimeout(r,50));
 A.S.boss.next=99;await new Promise(r=>setTimeout(r,1800));
 if(vsMode){   // team versus: no boss; a foe stands on the other team (versus.js startVersus, the same call main.js startVsLocal makes)
   const vs=await import('./versus.js'),S2=m.newState(),foeCh=(ch+1)%m.ROSTER.length;
   const hs=vs.startVersus(S2,{players:[{ch,team:0,cpu:false,owner:'local0',name:'me'},{ch:foeCh,team:1,cpu:true,owner:'cpu',name:'foe'}],stocks:3,ff:false,timeLimit:0,stage:'champion'});
   hs[1].cpu=false;   /* the foe stands still on its mark (a CPU foe fights back and moves) */
   A.S=S2;A.local=[{slot:0,heroId:hs[0].id,ch}];A.myIds=[hs[0].id];A.mode='versus';await new Promise(r=>setTimeout(r,1500))}
 const S=A.S,h=S.heroes[0],scene=V.showcase.scene;A.paused=true;F.timeScale=0;
 let fake=5e6;performance.now=()=>fake;   // the view throttles bursts by wall-clock time: a frozen scene needs a frozen clock, stepped by hand
 const oraf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>oraf(()=>cb(fake));   // main.js frame(now) takes its dt from the rAF time: on the frozen clock too, or the models animate by however long the machine took (the trail read 0.6 to 1.85 apart between identical runs)
 let seed=1;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const ff=window.__ff={};let cur=null;const Rec=[],orec=F.recipe;
 // the recipe steps that go "to the front" (fan, sweep) with the attacker as their anchor: remember each one's anchor at the cast, so what they spawn is measured against THEIR anchor
 F.recipe=function(steps,A,face){const used={},A2=(at,k)=>{const P=A(at,k);used[at]=P[0];if(cur&&foe&&String(at).startsWith('boss'))cur.bossAt.push(+(P[0].x-foe.x).toFixed(2));return P};   /* versus: where the recipe's own boss anchors really resolve, when its steps start */
 const r=orec.call(this,steps,A2,face);for(const s of steps)if((s.m==='fan'||s.m==='sweep')&&!String(s.at).startsWith('boss')){const P=A(s.at,s.k)[0];Rec.push({s,x:P.x,y:P.y,t:cur?cur.t:0,used})}return r};const snapH=structuredClone(h),snapB=structuredClone(S.boss),foe=vsMode?S.heroes[1]:null,snapF=foe?structuredClone(foe):null,back=(o,sn)=>{for(const k of Object.keys(o))delete o[k];Object.assign(o,structuredClone(sn))};
 // one case: a move fired facing f; runs to tick stopT and returns (so the page can be shot), rest() runs the remaining ticks and returns the measurements
 ff.start=async(mv,f,side,turn)=>{
   back(h,snapH);back(S.boss,snapB);for(const k of ['projs','zones','sums','mobs','timers'])if(Array.isArray(S[k]))S[k].length=0;   // every case starts from the same hero and boss
   if(foe){back(foe,snapF);foe.cpu=false;foe.x=(side==='foebehind'?-6:6)*f;foe.y=0;foe.vx=0;foe.vy=0;foe.sup=null;foe.buf=null;foe.fling=0;foe.bf={};foe.gone=false;foe.out=false;foe.hp=foe.maxHp=9999;foe.inv=0;foe.down=false;foe.act=null;foe.face=-f;foe.pct=0}
   h.x=foe?0:(side==='away'?6:-6)*f;h.face=f;h.y=0;h.vx=0;h.vy=0;h.hp=h.maxHp=9999;h.inv=99;h.mana=1e4;h.down=false;h.cd=[0,0,0];h.act=null;h.sup=null;h.buf=null;h.fling=0;h.items=[];h.icd=[0,0,0,0];S.boss.next=99;S.projs.length=0;S.fx.length=0;A.fxLocal.length=0;
   for(let i=0;i<14;i++)await raf();   // the hero turns and the view's own state (zones, summons) catches up with the cleared sim FIRST,
   S.fx.length=0;A.fxLocal.length=0;fake+=60000;for(let i=0;i<1200;i++)F.step(1/60);   // then every old effect is flushed (ground decals live 5 s+)
   seed=777;const pc={...h.pc};let key=mv;if(mv.startsWith('i:')){h.items=[mv.slice(2)];key='i0'}pc[key]=(pc[key]||0)+1;
   Rec.length=0;cur={mv,f,pc,turn:!!turn,bossAt:[],flips:0,hf:null,t:0,T:mv[0]==='s'?80:36,seen:new WeakSet(),f0:new WeakMap(),pseen:new WeakSet(),fan:new WeakSet(),acts:{},ext:{omax:-1e9,omin:1e9},acc:{uturn:[0,0],far:[0,0],stray:[0,0],pspawn:[0,0],aim:[0,0],fdir:[0,0],bfar:[0,0],cspray:[0,0],pos:[0,0],spray:[0,0],trail:[0,0],proj:[0,0],evt:[0,0],orig:[0,0]}}};
 ff.run=async(upTo)=>{const c=cur,add=(k,v)=>{c.acc[k][0]+=v;c.acc[k][1]++};
   let f=c.f;   // f: the facing the SIM uses at this tick (a shot turns the hero toward the boss; a turn-around input changes it): "in front" is measured against it
   while(c.t<Math.min(upTo,c.T)){c.t++;fake+=100/3;seed=777+c.t*131;
    for(let q=0;q<2;q++){m.step(S,1/60,{[h.id]:{pc:{...c.pc},...(c.turn&&c.t>=2?(c.f>0?{l:1}:{r:1}):{})}});if(c.hf!=null&&h.face!==c.hf)c.flips++;c.hf=h.face;f=h.face||1;
     // a shot, seen the sim step it was fired: where it left (pspawn) and whether it flies out through the hero (uturn). A summon's shot (Rivet's turret) leaves the summon's muzzle, not the hero's
     for(const p of S.projs)if(p.team==='hero'&&!c.pseen.has(p)){c.pseen.add(p);if((S.sums||[]).some(q=>Math.abs(p.x-q.x)<1.2))continue;add('pspawn',(p.x-h.x)*f);if(Math.abs(p.x-h.x)<1.2)add('uturn',(p.x-h.x)*p.vx<0?1:0)}
     for(const e of S.fx){const k=e[0];const ev=x=>{if(Math.abs(x-h.x)<4)add('evt',(x-h.x)*f)};if(k==='b'||k==='r')ev(e[1]);else if(k==='z'||k==='bm'){ev(e[1]);ev(e[4])}}
     A.fxLocal.push(...S.fx);S.fx.length=0}
    f=h.face||1;
    if(h.act)c.acts[h.act.k]=1;
    for(const R of Rec)if(R.s.m==='fan'){const Q=R.used[R.s.at]||R;   /* the anchor the fan really used when its step started (a hand moves between the cast and that frame) */
     for(const p of F.parts){const I=p.I;if(I.id===R.s.fx&&!c.fan.has(I)&&c.t-R.t<=3&&Math.abs(Math.hypot(I.x-Q.x,I.y-Q.y)-R.s.r)<.3){c.fan.add(I);add('fdir',(I.x-Q.x)*f)}}}
    await raf();seed=991+c.t*17;F.step(2/60);
    for(const p of F.parts){if(p.I.z<=-1||p.I.y>=6)continue;add('pos',(p.x-h.x)*f);add('spray',(p.x-p.I.x)*f);if(!c.seen.has(p.I)){c.seen.add(p.I);c.f0.set(p.I,f);const o=(p.I.x-h.x)*f;if(Math.abs(o)<3.5){add('orig',o);c.ext.omax=Math.max(c.ext.omax,o);c.ext.omin=Math.min(c.ext.omin,o)}else if(foe){add('far',1);if(o<0&&Math.abs(p.I.x-foe.x)>3.5)add('stray',1)}}if(/\.cast$/.test(p.I.id)&&Math.abs(p.I.x-h.x)<2.5&&c.t<12&&p.I.e.layers.some(L=>L.shape&&[2,4,8].includes(L.shape.type)))add('cspray',(p.x-p.I.x)*c.f0.get(p.I))}   /* a muzzle sprays the way the hero faced when it fired (a later turn-around must not flip it) */
    for(const p of S.projs)if(p.team==='hero')add('proj',(p.x-h.x)*f);   // uturn: the shot leaves one side of the hero and flies out the other (through the body)
    // the streak body of a projectile (Stretch mode, start speed ~0) is drawn ALONG its velocity: that velocity must point where the projectile flies
    for(const p of F.parts){if(p.L.mode!=='Stretch'||!/\.proj$/.test(p.I.id)||Math.hypot(p.vx,p.vy)>.01*p.I.s)continue;let best=null,bd=9;for(const q of S.projs){if(q.team!=='hero')continue;const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<bd){bd=d;best=q}}
     if(best&&bd<1.5){const a=Math.hypot(p.vx,p.vy),b=Math.hypot(best.vx,best.vy);if(a>0&&b>0)add('aim',(p.vx*best.vx+p.vy*best.vy)/(a*b))}}
    scene.traverse(o=>{if(!o.isMesh||!o.visible||!o.material||!o.geometry||!o.geometry.attributes.position)return;const mt=o.material,P=o.geometry.attributes.position;
     const beam=mt.uniforms&&mt.uniforms.spd,trail=mt.vertexColors&&mt.blending===2&&P.count===28&&(()=>{const C=o.geometry.attributes.color;if(!C)return false;const k=new mt.color.constructor(m.ROSTER[h.ch].col).multiplyScalar(.9);return Math.abs(C.getX(1)-k.r)+Math.abs(C.getY(1)-k.g)+Math.abs(C.getZ(1)-k.b)<.03})();   /* this hero's own ribbon, by its colour (view.js makeTrail): in versus the foe has one too */if(!beam&&!trail)return;let sx=0,far=0;for(let i=0;i<P.count;i++){sx+=P.getX(i)}if(beam){const ax=(P.getX(0)+P.getX(1))/2,bx=(P.getX(2)+P.getX(3))/2,ea=(ax-h.x)*f,eb=(bx-h.x)*f;far=Math.abs(eb)>Math.abs(ea)?eb:ea;for(const R of Rec)if(R.s.m==='sweep'&&Math.abs(ax-R.x)<1.5)add('fdir',(bx-ax)*f)}if(trail)add('trail',(sx/P.count-h.x)*f);else add('bfar',far)})}
   if(c.t>=c.T)S.projs.length=0;const acc=c.acc;   /* only when the case is over: a --shots pause returns mid-case, and its shots are still flying */
   const o=Object.fromEntries(Object.entries(acc).map(([k,v])=>[k,v[1]?+(v[0]/v[1]).toFixed(2):null]));o.far=acc.far[1];o.stray=acc.stray[1];if(foe){o.onFoe=c.bossAt.some(d=>Math.abs(d)<1.5)?1:0;o.foeHit=foe.pct>0?1:0}for(const k in c.ext)o[k]=Math.abs(c.ext[k])>1e8?null:+c.ext[k].toFixed(2);o.n=acc.pos[1]+acc.trail[1]+acc.proj[1]+acc.evt[1];o.acts=Object.keys(c.acts).join('+');o.hf=c.hf;o.flips=c.flips;return o};
 ff.at=()=>{const c=V.showcase.camera,v=new c.position.constructor(h.x,h.y+1.4,0).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]};
 return 'ok'}"""


def main():
    a = sys.argv[1:]
    jpath = None; full = False
    heroes, moves, quiet, shots, dump, same, tick, cases = [], MOVES, False, None, False, False, None, [c for c in CASES if not CASES[c][1].startswith('foe')]
    while a:
        x = a.pop(0)
        if x == "--hero": heroes.append(a.pop(0))
        elif x == "--moves": moves = a.pop(0).split(",")
        elif x == "--cases": cases = a.pop(0).split(",")   # to, away, turn, turnaway (boss fight); foefront, foebehind (team versus); "--cases all" = every one
        elif x == "--json": jpath = Path(a.pop(0))   # write every measurement (hero, move, case, R, L) here, for thresholds and reports
        elif x == "--full": full = True   # with --shots: the whole 1280x640 frame instead of the crop
        elif x == "--quiet": quiet = True
        elif x == "--dump": dump = True
        elif x == "--tick": tick = int(a.pop(0))   # with --shots: the tick to shoot at (default 8, specials 3)
        elif x == "--same": same = True   # self-test: fire facing RIGHT twice, the difference is the measurement noise floor
        elif x == "--shots": shots = Path(a.pop(0)); shots.mkdir(parents=True, exist_ok=True)   # a crop around the hero mid-move, per facing

    if cases == ["all"]: cases = list(CASES)
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, fails, rows, allrows, visonly = [], [], [], [], []
    names = heroes or json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        "import('file:///" + str(ROOT / 'void-titan/sim.js').replace('\\', '/') + "').then(m=>console.log(JSON.stringify(m.ROSTER.map(r=>r.n))))"]))
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for hero in names:
              for vsMode in (False, True):
                hc = [c for c in cases if CASES[c][1].startswith("foe") == vsMode]
                if not hc: continue
                pg = br.new_page(viewport={"width": 1280, "height": 640})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                ok = pg.evaluate(SETUP_JS, [hero, vsMode])
                if ok != "ok":
                    print("FAILED:", hero, ok); sys.exit(2)
                pg.evaluate("async()=>{await __ff.start('a',1,'to',false);await __ff.run(1e9)}")   # a warm-up case: the first one lands the hero (dust) and caches models
                res = {}
                for mv in moves:
                    res[mv] = {}
                    for cname in hc:
                        _, side, turn = CASES[cname]
                        res[mv][cname] = {}
                        for idx, f in enumerate((1, 1) if same else (1, -1)):
                            pg.evaluate("([mv,f,side,turn])=>__ff.start(mv,f,side,turn)", [mv, f, side, turn])
                            if shots:
                                pg.evaluate("(n)=>__ff.run(n)", tick or (8 if mv[0] != "s" else 3))
                                sx, sy = pg.evaluate("()=>__ff.at()")
                                from PIL import Image
                                import io
                                if full: pg.screenshot(path=str(shots / f"{hero}_{mv.replace(':', '-')}_{cname}_{'R' if f > 0 else 'L'}_full.png"))
                                im = Image.open(io.BytesIO(pg.screenshot())); x0 = int(max(0, min(im.width - 420, sx - 210))); y0 = int(max(0, min(im.height - 320, sy - 200)))
                                im.crop((x0, y0, x0 + 420, y0 + 320)).resize((840, 640)).save(shots / f"{hero}_{mv.replace(':', '-')}_{cname}_{'R' if f > 0 else 'L'}.png")
                            res[mv][cname]["1" if idx == 0 else "-1"] = pg.evaluate("()=>__ff.run(1e9)")
                pg.close()
                for mv in moves:
                    for cname in hc:
                        R, L = res[mv][cname]["1"], res[mv][cname]["-1"]
                        bad = []
                        # a move that turns its hero over and over by design (Blade's Thousand Cuts faces a random way on every cut, sim.js updSuper 'cuts') has no
                        # mirror image and no "plain case that ends facing the same way": its ribbon is not compared (its other rules still hold)
                        spin = max(R["flips"], L["flips"]) > 2
                        for k, tol in TOL.items():
                            if spin and k == "trail": continue
                            if R[k] is None and L[k] is None: continue
                            if R[k] is None or L[k] is None: bad.append(f"{k}: only one side spawned ({R[k]} vs {L[k]})"); continue
                            if abs(R[k] - L[k]) > tol: bad.append(f"{k}: R {R[k]:+.2f} L {L[k]:+.2f} (diff {abs(R[k]-L[k]):.2f} > {tol})")
                        if dump: print('  ', cname, 'R', R); print('  ', cname, 'L', L)
                        # a ranged basic (shoot / cast / wave) starts with a muzzle: its spray must go the way the hero faces, both ways. A mirror test cannot see
                        # a cone aimed at the camera (it is the same on both sides), so this one is absolute. Basics only: a special's own recipe may burst a cast around the hero.
                        # the magnitudes MUZZLE_MIN / AIM_MIN were calibrated on the boss stage (Star's muzzle reads 0.80 there); in versus a shot leans toward the
                        # foe it flies at (vsShoot, up to 0.35 of its speed) and Star's spray reads 0.78, so versus holds only the SIGN: forward, the way the hero faces
                        mz, am = (0.0, 0.0) if vsMode else (MUZZLE_MIN, AIM_MIN)
                        for nm, V in (("R", R), ("L", L)):
                            if mv in ("a", "m", "hv") and V["cspray"] is not None and V["cspray"] < mz: bad.append(f"muzzle {nm}: cast spray {V['cspray']} < +{mz} (the cast does not spray the way the hero faces)")
                            if V["aim"] is not None and V["aim"] < am: bad.append(f"projectile {nm}: its streak lies {V['aim']:+.2f} along the flight (cos), < {am} (it points anywhere but where it flies)")
                            if V["fdir"] is not None and V["fdir"] < FRONT_MIN: bad.append(f"front-motion {nm}: fan/sweep goes {V['fdir']} from its anchor, < +{FRONT_MIN} (it goes behind the hero)")
                            # a shot leaves the hero's front: its spawn point is on the facing side, whichever side the boss is on (the flight then homes on the boss, by design)
                            if vsMode and V["proj"] is not None and V["proj"] < 0: bad.append(f"versus {nm}: the shot flies behind the hero ({V['proj']:+.2f})")
                            if V["uturn"]: bad.append(f"projectile {nm}: {V['uturn']*100:.0f} % of the shots spawn on one side of the hero and fly out through the other (the muzzle is not on the side the shot goes)")
                            if V["pspawn"] is not None and V["pspawn"] < SPAWN_MIN: bad.append(f"muzzle {nm}: projectile spawns {V['pspawn']:+.2f} from the hero, < +{SPAWN_MIN} (behind the hero)")
                        # the same move fired from the other side of the boss, or after a turn, must put its effects where the plain case puts them (hero frame)
                        if cname in ("away", "turn", "turnaway") and "to" in res[mv]:
                            B = res[mv]["to"]
                            # against the plain case that ENDS facing the same way (a shot turns a hero that faced away round to the boss: away R then reads as plain L)
                            for nm, V in (("R", R), ("L", L)):
                                W = next((x for x in (B["1"], B["-1"]) if x["hf"] == V["hf"]), None)
                                if W is None: continue
                                for k, tol in XTOL.items():
                                    if V[k] is None or W[k] is None or (spin and k == "trail"): continue
                                    if abs(V[k] - W[k]) > tol: bad.append(f"{cname} {nm} vs plain: {k} {V[k]:+.2f} vs {W[k]:+.2f} (diff {abs(V[k]-W[k]):.2f} > {tol})")
                        # team versus re-aims what a recipe aimed at the boss onto a foe (view.js special). Facing rule: with the foe BEHIND the hero, the effect goes
                        # where the move really lands - on that foe when the move hits it there, not on it when the move only hits ahead (measured by the same move with the foe in front)
                        if cname == "foebehind" and "foefront" in res[mv]:
                            for nm in ("R", "L"):
                                Bk, Fr = res[mv]["foebehind"]["1" if nm == "R" else "-1"], res[mv]["foefront"]["1" if nm == "R" else "-1"]
                                if Bk["onFoe"] and not Bk["foeHit"] and Fr["foeHit"]: bad.append(f"versus {nm}: the effect is drawn on the foe BEHIND the hero, but the move only hits ahead (it hit the foe in front)")
                                if Bk["foeHit"] and not Bk["onFoe"] and Fr["onFoe"]: bad.append(f"versus {nm}: the move hits the foe behind the hero, but its effect is drawn somewhere else")
                            if all(res[mv][c][k]["onFoe"] and not res[mv][c][k]["foeHit"] for c in ("foefront", "foebehind") for k in ("1", "-1")): visonly.append(f"{hero} {mv}")
                        rows.append((hero, f"{mv}/{cname}", R, L, bad))
                        if jpath: allrows.append({"hero": hero, "mv": mv, "case": cname, "R": R, "L": L, "bad": bad})
                        if bad: fails.append((hero, f"{mv}/{cname}", bad))
                        if not quiet or bad:
                            print(f"{'FAIL' if bad else 'ok  '} {hero:7} {mv:9} {cname:9} n={R['n']:>5}/{L['n']:<5} " + ("; ".join(bad) if bad else ""))
                            sys.stdout.flush()
        finally:
            br.close(); srv.shutdown()
    if jpath: jpath.write_text(json.dumps(allrows), encoding='utf-8')
    # not a facing fault, reported for the designer: in versus these moves draw on a foe (the recipe aimed at the boss) but do nothing to it on either side
    # (statuses on the absent boss, a hit out of reach, or a hit later than the measured window)
    if visonly: print("VERSUS, drawn on a foe it does not hit on either side (not facing; designer):", ", ".join(visonly))
    silent = [f"{h} {mv}" for h, mv, R, L, b in rows if R["n"] == 0 and L["n"] == 0]
    if silent: print("SPAWNED NOTHING (measure blind):", ", ".join(silent))
    print(f"{len(rows)} hero-moves checked, {len(fails)} FAIL")
    if errors: print("PAGE ERRORS:", errors[:5]); sys.exit(1)
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
