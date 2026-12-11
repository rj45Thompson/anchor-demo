"""Evidence for UC-SBF27 (polish/UC_CAMERA.md): the dynamic fight camera frames every fighter, smoothly.

    py void-titan/polish/tools/shot_camera.py [out_dir] [--sizes 1280x640,390x844t,800x400t]   (default polish/out/camera)

Per size (a trailing t = a touch phone context), the sim is paused and the heroes are moved by script on every animation frame
(so the motion is the same on every run), and the camera is recorded every frame:
  boss_solo      one hero walks the walkway (UC-SBF27 1a)
  boss_four      four heroes far apart, closing in, spreading again (step 1)
  high_jump      four heroes, one jumps a tall 1.6x arc to y 11 (step 2)
  knocked_far    a hero is launched to the edge and up, then falls back (step 2)
  telegraph      one hero far left while the boss telegraphs at the far right, then a nova on the right (step 1: telegraphs on screen)
  versus_ringout a 2v2 team versus; one fighter is launched through the side blast zone and leaves the frame (step 3)
Per scenario: the worst screen position of any framed hero (|ndc| <= 1 is on screen; the margin aims at .76), the telegraph's
screen position, the jitter (see jitter(): the jolt, the largest frame-to-frame second difference, and the reversals per second, for the
rig's pose and for the final camera, which also carries the handheld drift and the hit shake), and a strip
of 5 frames. Then the frame time and the director's own cost with Camera: Dynamic against Camera: Fixed.
Exit 1 on a page error, a framed hero off screen, an off-screen telegraph, or a rig that jitters.
Local server only: it never touches the production lobby.
"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
args = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith("--") and sys.argv[i - 1] != "--sizes"]
OUT = Path(args[0]) if args else ROOT / "void-titan/polish/out/camera"
SZ = "1280x640,390x844t,800x400t"
for i, a in enumerate(sys.argv):
    if a == "--sizes": SZ = sys.argv[i + 1]
SIZES = [(int(s.rstrip("t").split("x")[0]), int(s.rstrip("t").split("x")[1]), s.endswith("t")) for s in SZ.split(",")]

# the page-side recorder: drives the heroes with fn(t) each animation frame and records the camera, the rig, and where the framed points land
# Frames within .25 s after a stall (a screenshot holds the page while the scripted heroes keep their clock) are left out of the
# worst-position check: the camera's catch-up from a stall is not something a player sees.
# A fighter on a respawn pad is left out of the worst-position check for the first .35 s: he appears at once and the camera glides to him.
REC = """async([name,secs,shots])=>{const A=__sbf.app,S=A.S,cam=__sbf.view.showcase.camera,THREE=__sbf.view.showcase.THREE,cin=__sbfCinema,v=new THREE.Vector3();
 const drive=window.__drive[name];let stallT=-9;const out={cam:[],rig:[],worst:0,worstAt:null,tele:null,teleWorst:0,dts:[],cdt:[]};let t0=null,last=null,k=0;
 return await new Promise(res=>{const f=now=>{if(t0===null){t0=now;last=now}const t=(now-t0)/1000;out.dts.push(now-last);if(now-last>40)stallT=t;last=now;drive(S,t);
  if(t>.35){   // the first frames glide in from where the last scenario left the camera
   out.cam.push([cam.position.x,cam.position.y,cam.position.z]);out.cdt.push(out.dts[out.dts.length-1]/1000);const r=cin.state.cam;out.rig.push(r?[r.cx,r.cy,r.d]:null);
   const V=S.vs,gone=new Set(V?S.heroes.filter(h=>h.gone||h.out).map(h=>h.id):[]);
   if(t-stallT>.25)for(const h of S.heroes){if(V?gone.has(h.id)||Math.abs(h.x)>V.bx-2||h.y>V.bt-2||h.y<V.bb+2||h.spawnT>(window.__padTime||9)-.35:h.down)continue;   /* a fighter at a blast zone is on his way out: the frame is clamped there (UC-SBF27 3) */
   for(const y of [h.y||0,(h.y||0)+1.7]){v.set(h.x,y,0).project(cam);const m=Math.max(Math.abs(v.x),Math.abs(v.y));if(m>out.worst){out.worst=m;out.worstAt=[name,+t.toFixed(2),h.id,+h.x.toFixed(1),+(h.y||0).toFixed(1)]}}}
   const b=S.boss;if(!V&&b.tele!=null){v.set(b.tele,0,0).project(cam);out.tele=[+v.x.toFixed(3),+v.y.toFixed(3)];out.teleWorst=Math.max(out.teleWorst,Math.abs(v.x),Math.abs(v.y))}}
  if(k<shots.length&&t>=shots[k]){k++;window.__shotReq=k}
  if(t<secs)requestAnimationFrame(f);else res(out)};requestAnimationFrame(f)})}"""

DRIVERS = """window.__drive={
 boss_solo(S,t){const h=S.heroes[0];h.x=-8+Math.min(1,t/3.5)*16;h.y=0;h.vx=t<3.5?4.6:0},
 boss_four(S,t){const a=[-10,-4,3,10],b=[-1.5,-.5,.5,1.5],u=t<1.2?0:t<3?(t-1.2)/1.8:t<4.2?1:Math.max(0,1-(t-4.2)/1.4),e=u*u*(3-2*u);S.heroes.forEach((h,i)=>{h.x=a[i]+(b[i]-a[i])*e;h.y=0;h.vx=0})},
 high_jump(S,t){const xs=[-6,-2,2,6];S.heroes.forEach((h,i)=>{h.x=xs[i];h.y=0;h.vx=0});const h=S.heroes[1],u=Math.min(1,Math.max(0,(t-.6)/2.4));h.y=44*u*(1-u);h.x=-2+u*3;h.vx=u>0&&u<1?1.2:0},
 knocked_far(S,t){const xs=[-6,-2,2,6];S.heroes.forEach((h,i)=>{h.x=xs[i];h.y=0;h.vx=0});const h=S.heroes[2],u=Math.max(0,t-.6);if(u<.55){h.x=2+u/.55*8.6;h.y=Math.sin(u/.55*Math.PI/2)*7;h.vx=u?16:0}else{const w=Math.min(1,(u-.55)/1.2);h.x=10.6;h.y=7*(1-w*w);h.vx=0}},
 telegraph(S,t){S.heroes.forEach((h,i)=>{h.x=-9+i*.8;h.y=0;h.vx=0});const b=S.boss;if(t<2.2){b.tele=9.5;b.eye=1;b.nova=0}else{b.tele=null;b.side=1;b.nova=.8}},
 versus_ringout(S,t){}};"""

def strip(paths, dest):
    ims = [Image.open(p) for p in paths]; w = sum(i.width for i in ims) // 2; h = ims[0].height // 2
    s = Image.new("RGB", (w, h))
    x = 0
    for i in ims: s.paste(i.resize((i.width // 2, i.height // 2)), (x, 0)); x += i.width // 2
    s.save(dest); [p.unlink() for p in paths]

def jitter(series, dts):
    """Two numbers per series, per axis (x, y, distance), on frames at a steady rate (frames longer than 40 ms, a screenshot stall,
    are left out and counted):
      jolt   the largest change of velocity between two frames, scaled to a 60 fps frame (the second difference of the position).
             A smooth glide is bounded by camera.js accelCap (700/3600 = .19); a jolt is a sudden start or stop.
      shake  direction reversals per second: the velocity changes sign with more than 1 unit/s (a move a player can see) on both sides. Jitter is this:
             the frame going back and forth. A launch and the settle back is one or two reversals; a camera that hunts is many.
    Returns (jolt, reversals per second, stalls)."""
    s = [(p, d) for p, d in zip(series, dts) if p is not None]
    jolt, rev, stalls, last = 0.0, 0, 0, [0.0, 0.0, 0.0]
    for i in range(2, len(s)):
        d1, d0 = s[i][1], s[i - 1][1]
        if d1 > .04 or d0 > .04 or d1 <= 0 or d0 <= 0: stalls += 1; continue
        for k in range(3):
            v1, v0 = (s[i][0][k] - s[i - 1][0][k]) / d1, (s[i - 1][0][k] - s[i - 2][0][k]) / d0
            jolt = max(jolt, abs(v1 - v0) / 60)
            if abs(v1) > 1.0:
                if last[k] * v1 < 0: rev += 1
                last[k] = v1
    secs = sum(d for _, d in s) or 1
    return jolt, rev / secs, stalls

WORST = """()=>{const cam=__sbf.view.showcase.camera,THREE=__sbf.view.showcase.THREE,v=new THREE.Vector3();let w=0;
  for(const h of __sbf.app.S.heroes){if(h.down)continue;for(const y of [h.y||0,(h.y||0)+1.7]){v.set(h.x,y,0).project(cam);w=Math.max(w,Math.abs(v.x),Math.abs(v.y))}}return +w.toFixed(3)}"""
ARM = """async([crit,mode])=>{const m=await import('./sim.js');const A=__sbf.app,S=A.S;__sbf.save.data.settings.camera=mode;A.paused=false;const b=S.boss;b.next=999;b.supT=999;b.state='idle';b.st=0;
  S.projs=[];S.timers=[];S.zones=[];S.heroes.forEach((h,i)=>{h.cpu=false;h.act=null;h.inv=99;h.hp=h.maxHp;h.x=[-1.5,-6,4,8][i]??0;h.y=0;h.vx=0;h.face=1;h.mana=h.mm;h.cd=[0,0,0]});
  for(let k=1;k<1e5;k++){const T={cs:S.cs,crs:k};if((m.critRoll(T,{id:1},{w:0})>1)===crit){S.crs=k;break}}return 'ok'}"""

def beats(pg, tag, log, bad):
    """UC-SBF28 2 and 3: press a heavy that the seeded stream makes a crit, shoot the beat; press a special, shoot its angle; then the same
    crit with Camera: Fixed must show the number and no cut."""
    # a page-side recorder takes every frame for 1.6 s from the trigger (a screenshot costs ~0.4 s, so the strip alone would miss a 0.25 s slow motion)
    BREC = """([secs])=>{window.__brec=null;const c=__sbfCinema.state,out=[];let t0=null;const W=%s;
      const f=now=>{if(t0===null)t0=now;const b=c.beat,a=c.angle;out.push({t:+((now-t0)/1000).toFixed(3),bt:b?+b.t.toFixed(3):null,beat:b?b.kind:null,angle:a?a.kind:null,slow:+c.slow.toFixed(2),roll:+c.roll.toFixed(3),worst:W(),
        text:!!document.querySelector('.dmg.crit[style*=block]')});if(now-t0<secs*1000)requestAnimationFrame(f);else window.__brec=out};requestAnimationFrame(f)}""" % WORST
    def strip_of(name, cond, n=4):
        pg.wait_for_function(cond, timeout=8000, polling="raf"); pg.evaluate(BREC, [1.6])
        files = []
        pg.wait_for_timeout(330)   # let the recorder see the slow motion unstalled first (a screenshot holds the page ~0.4 s); the cut holds to 0.55 s
        for k in range(n):
            f = OUT / f"_{name}_{tag}_{k}.png"; pg.screenshot(path=str(f)); files.append(f)
        pg.wait_for_function("window.__brec!==null", timeout=10000); rec = pg.evaluate("window.__brec")
        dest = OUT / f"cam_{name}_{tag}.png"; strip(files, dest); print(dest)
        return rec
    pg.evaluate("()=>{__sbf.app.S.heroes.forEach(h=>{h.down=false})}")
    for n in range(3 if not tag.endswith("t") else 1):   # the three cut angles take turns (cinema.js critBeat): all three on the desktop, one per phone size
      if n: pg.wait_for_timeout(3300)   # past the 3 s gap between crit beats
      pg.evaluate(ARM, [True, "dynamic"]); pg.wait_for_timeout(300)
      pg.evaluate("()=>{__sbf.press(0,'hv',true);setTimeout(()=>__sbf.press(0,'hv',false),120)}")
      rec = strip_of(f"crit_beat{n}", "!!__sbfCinema.state.beat")
      slow = [r["bt"] for r in rec if r["slow"] <= .31 and r["bt"] is not None]; kinds = sorted({r["beat"] for r in rec if r["beat"]})
      row = {"kind": kinds, "slow_s": round(max(slow), 3) if slow else 0, "beat_s": round(max([r["t"] for r in rec if r["beat"]] or [0]), 2),
             "number_shown": any(r["text"] for r in rec), "worst_ndc": max(r["worst"] for r in rec), "frames": len(rec)}
      log[f"crit_beat{n}_{tag}"] = row; print(f"  crit_beat {tag} {json.dumps(row)}")
      if not (.15 <= row["slow_s"] <= .35): bad.append(f"crit {tag}: the slow motion lasted {row['slow_s']} s, not about 0.25")
      if not row["number_shown"]: bad.append(f"crit {tag}: no CRITICAL! number")
      if row["worst_ndc"] > 1.0: bad.append(f"crit {tag}: a hero left the screen during the beat ({row['worst_ndc']})")
    pg.wait_for_timeout(2600)   # past the 3 s crit gap and the angle gap
    pg.evaluate(ARM, [False, "dynamic"]); pg.wait_for_timeout(300)
    pg.evaluate("()=>{__sbf.press(0,'s0',true);setTimeout(()=>__sbf.press(0,'s0',false),120)}")
    rec = strip_of("special_angle", "!!__sbfCinema.state.angle")
    kind = next((r["angle"] for r in rec if r["angle"]), None)
    row = {"kind": kind, "max_roll": max(abs(r["roll"]) for r in rec), "angle_s": round(max([r["t"] for r in rec if r["angle"]] or [0]), 2), "worst_ndc": max(r["worst"] for r in rec)}
    log[f"special_angle_{tag}"] = row; print(f"  special_angle {tag} {json.dumps(row)}")
    if row["worst_ndc"] > 1.0: bad.append(f"special angle {tag}: a hero left the screen ({row['worst_ndc']})")
    # the same move again: the same angle (seeded per move)
    pg.wait_for_timeout(2600); pg.evaluate(ARM, [False, "dynamic"]); pg.wait_for_timeout(300)
    pg.evaluate("()=>{__sbf.press(0,'s0',true);setTimeout(()=>__sbf.press(0,'s0',false),120)}")
    k2 = pg.evaluate_handle("()=>new Promise(r=>{const f=()=>{const a=__sbfCinema.state.angle;if(a)r(a.kind);else requestAnimationFrame(f)};f()})").json_value()
    if k2 != kind: bad.append(f"special angle {tag}: the same move got {kind} then {k2}")
    # the super (slot 2): for Storm its seeded angle is the dutch tilt, so the roll shows (cinema.js specialAngle)
    pg.wait_for_timeout(2600); pg.evaluate(ARM, [False, "dynamic"]); pg.wait_for_timeout(300)
    pg.evaluate("()=>{__sbf.press(0,'s2',true);setTimeout(()=>__sbf.press(0,'s2',false),120)}")
    rec = strip_of("super_angle", "!!__sbfCinema.state.angle")
    row = {"kind": next((r["angle"] for r in rec if r["angle"]), None), "max_roll": max(abs(r["roll"]) for r in rec), "worst_ndc": max(r["worst"] for r in rec)}
    log[f"super_angle_{tag}"] = row; print(f"  super_angle {tag} {json.dumps(row)}")
    if row["worst_ndc"] > 1.0: bad.append(f"super angle {tag}: a hero left the screen ({row['worst_ndc']})")
    # Camera: Fixed: the number shows, no cut, no slow motion (UC-SBF28 4)
    pg.wait_for_timeout(3200); pg.evaluate(ARM, [True, "fixed"]); pg.wait_for_timeout(300); n0 = pg.evaluate("()=>__sbfCinema.state.crits")
    pg.evaluate("()=>{__sbf.press(0,'hv',true);setTimeout(()=>__sbf.press(0,'hv',false),120)}")
    pg.wait_for_function(f"__sbfCinema.state.crits>{n0}", timeout=8000); pg.wait_for_timeout(60)
    fx = pg.evaluate("()=>({beat:!!__sbfCinema.state.beat,slow:__sbfCinema.state.slow,text:!!document.querySelector('.dmg.crit[style*=block]')})")
    log[f"crit_fixed_{tag}"] = fx; print(f"  crit_fixed {tag} {json.dumps(fx)}")
    if fx["beat"] or fx["slow"] < .9 or not fx["text"]: bad.append(f"crit fixed {tag}: expected the number only, got {fx}")
    pg.evaluate("()=>{__sbf.save.data.settings.camera='dynamic';__sbf.app.paused=true}")

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, log, bad = [], {}, []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for W, H, touch in SIZES:
                tag = f"{W}x{H}" + ("t" if touch else "")
                ctx = br.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(f"{tag} pageerror {e}"))
                pg.on("console", lambda m: errors.append(f"{tag} console.error: {m.text}") if m.type == "error" else None)
                pg.goto(base); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                pg.evaluate("()=>{localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf-intro-seen','champion');localStorage.setItem('sbf_settings',JSON.stringify({sound:false}))}")
                pg.reload(); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                pg.add_style_tag(content="#rot{display:none!important}")   # a portrait phone is told to turn sideways; hidden here so the frame itself shows
                pg.evaluate(DRIVERS)
                def run(name, secs, shots):
                    pg.evaluate("window.__shotReq=0")
                    pg.evaluate("([n,s,sh])=>{window.__rec=null;(" + REC + ")([n,s,sh]).then(r=>{window.__rec=r})}", [name, secs, shots])
                    files, taken = [], 0
                    while taken < len(shots):
                        k = pg.evaluate("window.__shotReq")
                        if k > taken:
                            f = OUT / f"_{name}_{tag}_{taken}.png"; pg.screenshot(path=str(f)); files.append(f); taken += 1
                        else: pg.wait_for_timeout(15)
                    pg.wait_for_function("window.__rec!==null", timeout=30000); r = pg.evaluate("window.__rec")
                    dest = OUT / f"cam_{name}_{tag}.png"; strip(files, dest); print(dest)
                    (OUT / f"raw_{name}_{tag}.json").write_text(json.dumps({"cam": r["cam"], "rig": r["rig"], "dt": r["cdt"]}))
                    (jc, rc, st), (jr, rr, _) = jitter(r["cam"], r["cdt"]), jitter(r["rig"], r["cdt"])
                    dts = sorted(r["dts"][5:]); med = dts[len(dts) // 2] if dts else 0
                    row = {"worst_ndc": round(r["worst"], 3), "worst_at": r["worstAt"], "tele_ndc_worst": round(r["teleWorst"], 3) if r["tele"] else None,
                           "rig_jolt": round(jr, 3), "rig_reversals_per_s": round(rr, 2), "camera_jolt": round(jc, 3), "camera_reversals_per_s": round(rc, 2), "stalled_frames": st, "frames": len(r["cam"]), "frame_ms_med": round(med, 2)}
                    log[f"{name}_{tag}"] = row; print(f"  {name} {tag} {json.dumps(row)}")
                    if r["worst"] > 1.0: bad.append(f"{name} {tag}: a framed hero left the screen (ndc {r['worst']:.3f} at {r['worstAt']})")
                    if r["tele"] and r["teleWorst"] > 1.0: bad.append(f"{name} {tag}: the telegraph is off screen (ndc {r['teleWorst']:.3f})")
                    if rr > 2: bad.append(f"{name} {tag}: the rig hunts back and forth ({rr:.2f} reversals per second)")
                    if jr > .5: bad.append(f"{name} {tag}: the rig jolts (a velocity change of {jr * 60:.0f} units/s in one frame)")
                # ---- boss fights ----
                for n, cpus, scen in [(1, 0, [("boss_solo", 4.2)]), (1, 3, [("boss_four", 6.0), ("high_jump", 3.8), ("knocked_far", 3.2), ("telegraph", 3.6)])]:
                    r = pg.evaluate("""async([cpus])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';A.paused=false;
                        __sbf.startLocal([0],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';
                        A.S.heroes.forEach(h=>{h.inv=99});return 'ok'}""", [cpus])
                    if r != "ok": print("FAILED:", r); sys.exit(2)
                    pg.wait_for_function("__sbf.app.S.boss.state!=='intro'", timeout=20000); pg.wait_for_timeout(600)   # the boss intro (it raises the boss)
                    pg.evaluate("()=>{const A=__sbf.app,b=A.S.boss;b.state='idle';b.st=0;b.next=999;b.supT=999;b.tele=null;b.beam=null;b.nova=0;A.paused=true}")
                    for name, secs in scen: run(name, secs, [secs * k / 5 + .3 for k in range(5)])
                # ---- UC-SBF28: a crit beat and a special's angle, through the real sim (it runs; the CPUs stand still so the roll is the hero's) ----
                beats(pg, tag, log, bad)
                # ---- the director's cost and the frame time: Dynamic against Fixed, on the four-hero fight ----
                cost = pg.evaluate("""async()=>{const C=__sbfCinema,f0=C.frame,set=__sbf.save.data.settings;const res={};
                    for(const mode of ['fixed','dynamic','fixed','dynamic']){set.camera=mode;let ms=0,n=0;C.frame=function(){const a=performance.now();const r=f0.apply(this,arguments);ms+=performance.now()-a;n++;return r};
                     const dts=[];await new Promise(res=>{let last=performance.now();const f=now=>{dts.push(now-last);last=now;S0(now);if(dts.length<150)requestAnimationFrame(f);else res()};requestAnimationFrame(f)});
                     C.frame=f0;dts.splice(0,10);dts.sort((a,b)=>a-b);const k=mode+(res[mode]?'2':'');res[k]={frame_med:+dts[dts.length>>1].toFixed(2),frame_p95:+dts[Math.floor(dts.length*.95)].toFixed(2),director_ms:+(ms/n).toFixed(4)}}
                    set.camera='dynamic';return res;
                    function S0(now){const t=now/1000;__sbf.app.S.heroes.forEach((h,i)=>{h.x=Math.sin(t+i*1.7)*9;h.y=Math.max(0,Math.sin(t*2+i)*5)})}}""")
                log[f"cost_{tag}"] = cost; print(f"  cost {tag} {json.dumps(cost)}")
                # ---- team versus 2v2 with a ring-out ----
                pg.evaluate("()=>{__sbf.app.paused=false}")
                pg.evaluate("()=>document.querySelector('#pausemenu')&&0")
                pg.goto(base); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000); pg.add_style_tag(content="#rot{display:none!important}"); pg.evaluate(DRIVERS)
                pg.wait_for_timeout(1200)
                pg.evaluate("()=>{const b=document.querySelector('#bVersus');if(b)b.click()}"); pg.wait_for_selector("#vsset:not([hidden])"); pg.wait_for_timeout(600)
                pg.evaluate("()=>document.querySelector('#vsGo').click()")
                pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'&&!!__sbf.app.S.vs", timeout=15000); pg.wait_for_timeout(1500)
                pg.evaluate("async()=>{const m=await import('./versus.js');window.__padTime=m.VS.padTime}")
                teams = pg.evaluate("()=>__sbf.app.S.heroes.map(h=>h.team)"); print("  versus teams", teams)
                pg.evaluate("""()=>{window.__drive.versus_ringout=(S,t)=>{const xs=[-8,-3,3,8];S.heroes.forEach((h,i)=>{if(h.gone||h.out)return;h.inv=99;if(i===3&&t>1.2&&!h._l){h._l=1;h.x=8;h.y=2;h.vx=40;h.fling=1;h.lastHit={id:S.heroes[0].id,t:S.vs.t};return}if(i===3&&h._l)return;h.x=xs[i];h.vx=0})}}""")
                run("versus_ringout", 4.0, [.4, 1.3, 1.6, 2.4, 3.8])
                gone = pg.evaluate("()=>__sbf.app.S.heroes.map(h=>[h.id,!!h.gone,!!h.out,+h.x.toFixed(1)])"); print("  after the ring-out", gone)
                vsb = pg.evaluate("()=>{const V=__sbf.app.S.vs,c=__sbfCinema.state.cam,cam=__sbf.view.showcase.camera,tV=Math.tan(cam.fov*Math.PI/360),tX=tV*cam.aspect;return c?{x0:c.cx-c.d*tX,x1:c.cx+c.d*tX,y0:c.cy-c.d*tV,y1:c.cy+c.d*tV,bx:V.bx,bt:V.bt,bb:V.bb}:null}")
                log[f"versus_bounds_{tag}"] = vsb; print("  versus frame vs blast zones", json.dumps(vsb))
                # a portrait screen (taller than wide) may show sky past the top and bottom zones: there the side zones cap the zoom (camera.js fitFrame)
                if not vsb or vsb["x0"] < -vsb["bx"] - 1e-6 or vsb["x1"] > vsb["bx"] + 1e-6 or (W >= H and (vsb["y0"] < vsb["bb"] - 1e-6 or vsb["y1"] > vsb["bt"] + 1e-6)): bad.append(f"versus {tag}: the frame shows past the blast zones {vsb}")
                ctx.close()
        finally:
            br.close()
    (OUT / "camera.json").write_text(json.dumps(log, indent=1))
    if errors: print("ERRORS:", errors[:6])
    if bad: print("FAIL:", *bad, sep="\n  ")
    if errors or bad: sys.exit(1)
    print("PASS shot_camera")

main()
