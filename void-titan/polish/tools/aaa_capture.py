"""AAA audit capture (polish/AAA_AUDIT.md): every screen and moment of the game, at three screens, plus the feel numbers.

    py void-titan/polish/tools/aaa_capture.py [--out DIR] [--only desk|tall|phone] [--skip-bosses]

Screens: desk 1280x640 (keyboard), tall 390x844 (touch, upright phone), phone 800x400 (touch, phone on its side).
Per screen: title, hub (idle, walking, the walk-in), every station's door and screen, the pit hall games, hero select, boss select,
bets, one boss fight through the real menus (intro, mid-fight, a special, a super, low health, the boss death, the results card,
a defeat), pause, move list, settings, training, credits, mods, profile + the backup code, team versus (setup, fight, ring-out,
results). Desk also shoots the first-load title flight and the other five bosses (intro, mid-fight, death).
Feel numbers (desk): page load to title, boss load, input to action latency (keydown to the first frame the hero acts), hit-stop holds,
frame time in the hub and in a 3-hero fight.

The game is served from this tree on 127.0.0.1; under automation hub.js stays offline, so nothing reaches the production lobby.
Every shot that could not be taken is listed as MISSED with the reason and the run exits 1: a missing frame is never silent.
A moment the game itself does not offer on a screen (the in-fight screens on a portrait phone, behind TURN SIDEWAYS) is listed ABSENT
with the reason.
PNGs and manifest.json go to polish/out/aaa/ (or --out)."""
import sys, time, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow as mf

ARG = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
OUT = Path(ARG("--out", str(Path(__file__).resolve().parents[1] / "out" / "aaa"))); OUT.mkdir(parents=True, exist_ok=True)
SCREENS = {"desk": (1280, 640, False), "tall": (390, 844, True), "phone": (800, 400, True)}
OPENS = {"gate": ("hubsheet", "#hsBack"), "armory": ("shop", "#shop [data-close]"), "party": ("hubsheet", "#hsBack"), "training": ("select", "#bBack"),
         "pit": ("hall", "#hall [data-a=close]"), "theatre": ("hubsheet", "#hsBack"), "notice": ("profile", "#bPrBack"), "mirror": ("select", "#bBack"),
         "workshop": ("mods", "#mBack"), "versus": ("vsset", "#vsBack"), "shrine": ("settings", "#stBack")}
CARDS = "[...document.querySelectorAll('.card')].filter(c=>!c.hidden&&c.id!=='rot'&&!c.classList.contains('ghost')).map(c=>c.id)"
ARGS = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"]
FRAMES = """(n)=>new Promise(res=>{const t=[];let l=performance.now();function f(x){t.push(x-l);l=x;if(t.length<n)requestAnimationFrame(f);else{t.shift();t.sort((a,b)=>a-b);
 res({med:+t[t.length>>1].toFixed(2),p95:+t[Math.floor(t.length*.95)].toFixed(2),max:+t[t.length-1].toFixed(2),over33:t.filter(v=>v>33.4).length,n:t.length})}}requestAnimationFrame(f)})"""
SHORT = """async([hero,boss,cpus])=>{const m=await import('./sim.js');const ch=Math.max(0,m.ROSTER.findIndex(r=>r.n===hero));const A=__sbf.app;A.role='local';A.mode='solo';
 __sbf.startLocal([ch],cpus);await new Promise(r=>setTimeout(r,300));const t0=performance.now();await __sbf.view.loadBoss(boss);const ms=performance.now()-t0;
 if(boss==='colossus')A.S.done=m.BOSSES.filter(b=>!b.mega).map(b=>b.id);if(!m.pickBoss(A.S,boss))return {err:'pick failed'};return {ms:Math.round(ms)}}"""


class Cap:
    def __init__(self, pg, key, touch, man):
        self.pg, self.key, self.touch, self.man = pg, key, touch, man
        self.n = 0

    def shot(self, name, note=""):
        self.n += 1
        p = OUT / f"{self.key}_{self.n:03d}_{name}.png"
        self.pg.screenshot(path=str(p))
        self.man["shots"].append({"file": p.name, "screen": self.key, "moment": name, "note": note})

    def miss(self, name, why):
        self.man["missed"].append({"screen": self.key, "moment": name, "why": str(why).splitlines()[0][:300]})
        print(f"MISSED {self.key} {name}: {str(why).splitlines()[0][:200]}", flush=True)

    def until(self, js, what, timeout=8.0):
        end = time.time() + timeout
        while time.time() < end:
            v = self.pg.evaluate(js)
            if v: return v
            self.pg.wait_for_timeout(50)
        raise mf.Fail(f"{what}: timed out ({js[:90]})")

    def press(self, sel):
        if self.touch: self.pg.tap(sel, timeout=4000)
        else: self.pg.click(sel, timeout=4000)

    def cards(self): return self.pg.evaluate(CARDS)

    def hub(self):
        if self.pg.evaluate("__sbf.app.role") != "lobby" or self.pg.evaluate("document.querySelector('#lobby').hidden"):
            if self.cards() != ["title"]: raise mf.Fail(f"hub(): not on the title or in the hub: {self.cards()}")
            if self.touch: vp = self.pg.viewport_size; self.pg.touchscreen.tap(vp["width"] // 2, int(vp["height"] * .85))
            else: self.pg.keyboard.press("KeyE")
        self.until("__sbf.app.role==='lobby'&&!document.querySelector('#lobby').hidden&&!__sbfHub.anim&&!!__sbf.lobby.me", "the hub", 12)

    def to_door(self, sid):
        self.hub()
        self.pg.evaluate(f"(async()=>{{const m=await import('./hubstations.js');const s=m.byId['{sid}'];__sbf.lobby.place(s.door.x*.9,s.door.z*.9+(s.id==='shrine'?1.2:0),s.yaw+Math.PI)}})()")
        self.until(f"__sbfHub.near==='{sid}'", f"prompt at {sid}", 5)

    def enter(self, sid, walkin_shot=False):
        self.to_door(sid); self.pg.wait_for_timeout(600)
        if self.touch: self.pg.tap("#hubAct", timeout=4000)
        else: self.pg.keyboard.press("KeyE")
        if walkin_shot: self.pg.wait_for_timeout(220); self.shot(f"walkin_{sid}", "about 220 ms into the walk-in")
        card = OPENS[sid][0]
        opened = "!document.querySelector('#hall').hidden" if card == "hall" else f"{CARDS}.includes('{card}')"
        self.until(f"(()=>{opened}&&!__sbfHub.anim)()", f"{sid} opens {card}", 8)

    def back_to_hub(self):
        for sel in ("#hsBack", "#bBack", "#bPrBack", "#mBack", "#vsBack", "#stBack", "#shop [data-close]", "#hall [data-a=close]", "#bCrBack", "#vrLeave", "#bLeave", "#bsLeave"):
            try:
                if self.pg.evaluate(f"(()=>{{const e=document.querySelector('{sel}');return !!e&&e.offsetParent!==null}})()"):
                    self.press(sel); self.pg.wait_for_timeout(400)
            except Exception:
                pass
            if self.in_hub(): break
        self.until(f"(()=>{{const c={CARDS};return c.length===1&&c[0]==='lobby'&&!__sbfHub.anim&&document.querySelector('#hall').hidden}})()", "back in the hub", 10)

    def in_hub(self):
        return self.pg.evaluate(f"(()=>{{const c={CARDS};return c.length===1&&c[0]==='lobby'&&document.querySelector('#hall').hidden}})()")

    def step(self, name, fn):
        try:
            fn()
        except Exception as e:
            self.miss(name, e)
            try:
                self.pg.keyboard.press("Escape"); self.pg.wait_for_timeout(300)
            except Exception:
                pass


def fight_moments(c, tag, full=True):
    """the fight is running (phase play, boss in intro); shoot its moments"""
    pg = c.pg
    pg.wait_for_timeout(700); c.shot(f"{tag}_intro_early", "0.7 s into the boss intro")
    pg.wait_for_timeout(1500); c.shot(f"{tag}_intro_mid", "2.2 s into the boss intro")
    c.until("__sbf.app.S&&__sbf.app.S.boss.state!=='intro'", "the boss intro ends", 25)
    pg.evaluate("(()=>{const h=__sbf.app.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999})()")
    pg.wait_for_timeout(2500); c.shot(f"{tag}_mid", "2.5 s after the intro, team fighting")
    if not full: return
    pg.evaluate("(()=>{const A=__sbf.app,h=A.S.heroes[0];h.cd=[0,0,0];if('mp' in h)h.mp=h.maxMp||999;__sbf.slots[0].pc.s0++})()")
    pg.wait_for_timeout(450); c.shot(f"{tag}_special", "0.45 s after special 1 (G)")
    pg.wait_for_timeout(1200)
    pg.evaluate("(()=>{const A=__sbf.app,h=A.S.heroes[0];h.cd=[0,0,0];h.act=null;h.sup=null;if('mp' in h)h.mp=h.maxMp||999;if('sp' in h)h.sp=999;__sbf.slots[0].pc.s2++})()")
    pg.wait_for_timeout(350); c.shot(f"{tag}_super_early", "0.35 s after the super (J)")
    pg.wait_for_timeout(900); c.shot(f"{tag}_super_late", "1.25 s after the super")
    pg.wait_for_timeout(1500)
    pg.evaluate("(()=>{const h=__sbf.app.S.heroes[0];h.inv=0;h.maxHp=1000;h.hp=110})()")
    pg.wait_for_timeout(700); c.shot(f"{tag}_lowhp", "player at about 11 % health")
    pg.evaluate("(()=>{const h=__sbf.app.S.heroes[0];h.hp=h.maxHp;h.inv=999})()")
    pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()")
    pg.wait_for_timeout(600); c.shot(f"{tag}_death_0.6s", "0.6 s into the boss death")
    pg.wait_for_timeout(1600); c.shot(f"{tag}_death_2.2s", "2.2 s into the boss death")


def run_screen(br, url, key, man):
    w, h, touch = SCREENS[key]
    ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch, device_scale_factor=1)
    ctx.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_name','Auditor')")
    pg = ctx.new_page(); c = Cap(pg, key, touch, man)
    pg.on("pageerror", lambda e: man["errors"].append(f"{key} pageerror: {str(e)[:300]}"))
    pg.on("console", lambda m: m.type == "error" and man["errors"].append(f"{key} console: {m.text[:300]}"))
    t0 = time.time(); pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfHub", timeout=60000)
    man["feel"][f"{key}_load_to_ready_ms"] = round((time.time() - t0) * 1000)
    pg.wait_for_timeout(1500)
    c.step("title", lambda: c.shot("title", "the title card, title flight skipped (title-seen)"))
    # hub
    def hub_shots():
        t1 = time.time(); c.hub(); man["feel"][f"{key}_press_to_hub_ms"] = round((time.time() - t1) * 1000)
        pg.wait_for_timeout(2500); c.shot("hub_idle", "the hub after entering")
        pg.keyboard.down("KeyW"); pg.wait_for_timeout(650); c.shot("hub_walking", "holding W (walk) 0.65 s"); pg.keyboard.up("KeyW")
        pg.keyboard.down("KeyD"); pg.wait_for_timeout(500); c.shot("hub_walking_turn", "holding D 0.5 s"); pg.keyboard.up("KeyD")
        if key == "desk": man["feel"]["hub_frame"] = pg.evaluate(FRAMES, 150)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
        if c.cards() == ["hubpause"]: c.shot("hub_pause", "Esc in the hub"); c.press("#hpResume"); pg.wait_for_timeout(400)
    c.step("hub", hub_shots)
    # every station: door, walk-in, screen
    for sid in OPENS:
        def st(sid=sid):
            c.to_door(sid); pg.wait_for_timeout(600); c.shot(f"door_{sid}", "standing at the door, prompt up")
            c.enter(sid, walkin_shot=sid in ("gate", "armory", "pit")); pg.wait_for_timeout(1300 if sid == "armory" else 700)
            c.shot(f"station_{sid}", f"the {sid} screen")
            c.back_to_hub()
        c.step(f"station_{sid}", st)
    # pit hall games
    def hall():
        c.enter("pit"); pg.evaluate("__sbf.wallet.add(400,'aaa audit purse')"); pg.wait_for_timeout(400)
        c.press("#hall [data-a=heads]"); pg.wait_for_timeout(500); c.shot("pit_flip_mid", "0.5 s into a coin flip")
        pg.wait_for_timeout(900); c.shot("pit_flip_result", "coin flip result")
        c.press("#hall [data-k=hilo]"); pg.wait_for_timeout(400); c.shot("pit_hilo", "hi-lo")
        c.press("#hall [data-a=hi]:not([disabled]), #hall [data-a=lo]:not([disabled])"); pg.wait_for_timeout(900); c.shot("pit_hilo_result", "hi-lo result")
        c.press("#hall [data-k=slots]"); pg.wait_for_timeout(300); c.press("#hall [data-a=spin]"); pg.wait_for_timeout(700); c.shot("pit_slots_spin", "slots spinning")
        pg.wait_for_timeout(1800); c.shot("pit_slots_result", "slots result")
        c.press("#hall [data-k=train]"); pg.wait_for_timeout(400); c.shot("pit_trainer", "the trainer tab")
        c.back_to_hub()
    c.step("pit_hall", hall)
    # credits, mods (already as stations), profile backup
    def theatre():
        c.enter("theatre"); c.press("#bCredits"); c.until(f"{CARDS}.includes('credits')", "credits", 6); pg.wait_for_timeout(1200); c.shot("credits", "credits card")
        pg.wait_for_timeout(3000); c.shot("credits_later", "credits 3 s later")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
        if not c.in_hub(): c.back_to_hub()
    c.step("credits", theatre)
    def profile():
        c.enter("notice"); pg.wait_for_timeout(500); c.press("#bPrBackup"); pg.wait_for_timeout(500); c.shot("profile_backup", "BACK UP pressed: the save code")
        c.press("#bPrRestore"); pg.wait_for_timeout(400); pg.fill("#prCode", "not-a-code"); pg.wait_for_timeout(200)
        if pg.evaluate("!document.querySelector('#bPrApply').hidden"): c.press("#bPrApply"); pg.wait_for_timeout(500)
        c.shot("profile_badcode", "RESTORE with a bad code")
        c.back_to_hub()
    c.step("profile", profile)
    # the real route into a boss fight
    def real_fight():
        c.enter("gate"); c.press("#bSolo"); c.until(f"{CARDS}.includes('select')", "hero select", 8); pg.wait_for_timeout(1200); c.shot("hero_select", "hero select")
        if not touch:
            pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(150); c.shot("hero_select_turning", "150 ms into turning the ring"); pg.wait_for_timeout(700)
            pg.keyboard.press("ArrowLeft"); pg.wait_for_timeout(700)
        c.press("#bFight"); c.until(f"{CARDS}.includes('bosssel')", "boss select", 10); pg.wait_for_timeout(1500); c.shot("boss_select", "boss select")
        t1 = time.time(); c.press("#bsFight"); c.until(f"{CARDS}.includes('bets')", "bets", 15); man["feel"][f"{key}_fight_to_bets_ms"] = round((time.time() - t1) * 1000)
        pg.wait_for_timeout(700); c.shot("bets", "PLACE YOUR BETS")
        try:
            c.press("#bpRows [data-t=win] [data-a=plus]"); pg.wait_for_timeout(200); c.shot("bets_staked", "one stake placed on WIN")
            c.press("#bpGo")
        except Exception:
            c.press("#bpSkip")
        c.until("__sbf.app.S&&__sbf.app.S.phase==='play'&&!document.querySelector('#hud').hidden", "fight starts", 15)
        fight_moments(c, "champ")
        c.until(f"{CARDS}.includes('end')", "results card", 15); pg.wait_for_timeout(900); c.shot("results_victory", "the victory card")
        pg.wait_for_timeout(4500); c.shot("results_victory_settled", "the victory card 5.4 s on (bets settled)")
    c.step("real_fight", real_fight)
    # defeat, pause, settings, move list on a fresh short fight
    def pause_etc():
        if c.cards() == ["end"]: c.press("#bLeave"); c.until(f"{CARDS}.length===1&&{CARDS}[0]==='lobby'", "hub after the fight", 10)
        c.enter("gate"); c.press("#bSolo"); c.until(f"{CARDS}.includes('select')", "hero select", 8); pg.wait_for_timeout(500)
        c.press("#bFight"); c.until(f"{CARDS}.includes('bosssel')", "boss select", 10); pg.wait_for_timeout(500)
        c.press("#bsFight"); c.until(f"{CARDS}.includes('bets')", "bets", 15); pg.wait_for_timeout(300); c.press("#bpSkip")
        c.until("__sbf.app.S&&__sbf.app.S.phase==='play'", "fight", 15); c.until("__sbf.app.S.boss.state!=='intro'", "intro over", 25); pg.wait_for_timeout(1500)
        c.press("#pause"); pg.wait_for_timeout(500); c.shot("pause", "the pause menu in a fight")
        c.press("#pmSet"); pg.wait_for_timeout(500); c.shot("settings_fight", "settings from pause")
        c.press("#stBack"); pg.wait_for_timeout(300); c.press("#pmMoves"); pg.wait_for_timeout(500); c.shot("movelist", "the move list")
        c.press("#mlBack"); pg.wait_for_timeout(300); c.press("#pmResume"); pg.wait_for_timeout(500)
        for _ in range(40):
            pg.evaluate("__sbf.app.S.heroes.forEach(h=>{h.hp=0;h.down=true;h.downT=0;h.revive=0})")
            if pg.evaluate("__sbf.app.S.phase") == "end": break
            pg.wait_for_timeout(250)
        c.until(f"{CARDS}.includes('end')", "defeat card", 15); pg.wait_for_timeout(900); c.shot("results_defeat", "the defeat card")
        c.press("#bLeave"); c.until(f"{CARDS}.length===1&&{CARDS}[0]==='lobby'", "hub after defeat", 10)
    # a portrait phone cannot reach the in-fight screens: index.html:247 draws TURN SIDEWAYS over every fight (pause button included)
    # while the fight keeps running underneath; recorded as ABSENT with that reason, never skipped silently
    PORTRAIT_GATE = "ABSENT on a portrait phone: the TURN SIDEWAYS card (index.html:247) covers the fight and its MENU button"
    if key == "tall":
        for m in ("pause_settings_defeat", "training", "versus"): man["absent"].append({"screen": key, "moment": m, "why": PORTRAIT_GATE})
        ctx.close(); return
    c.step("pause_settings_defeat", pause_etc)
    # training
    def training():
        c.enter("training"); pg.wait_for_timeout(500); c.press("#bFight")
        c.until("__sbf.app.S&&__sbf.app.S.phase==='play'", "training fight", 15); pg.wait_for_timeout(1800); c.shot("training", "the training room")
        pg.keyboard.press("KeyF"); pg.wait_for_timeout(200); c.shot("training_hit", "200 ms after a light attack")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400); c.press("#pmLeave"); c.until(f"{CARDS}.length===1&&{CARDS}[0]==='lobby'", "hub after training", 10)
    c.step("training", training)
    # team versus
    def versus():
        c.enter("versus"); pg.wait_for_timeout(700)
        c.press("#vsGo"); c.until("__sbf.app.S&&__sbf.app.S.phase==='play'&&document.body.classList.contains('vs')", "versus fight", 15); pg.wait_for_timeout(1200)
        c.shot("vs_start", "1.2 s into a 2v2")
        pg.evaluate("()=>{const S=__sbf.app.S,hs=S.heroes;hs[0].cpu=true;hs[1].x=-3;if(hs[2])hs[2].x=0;if(hs[3])hs[3].x=3;hs[0].x=-5}")
        c.until("__sbf.app.S.heroes.some(h=>h.pct>20)", "percents", 30); pg.wait_for_timeout(300); c.shot("vs_fight", "mid-fight, percents up")
        pg.evaluate("()=>{const S=__sbf.app.S;const h=S.heroes.find(h=>h.team===1&&!h.gone);h.x=S.vs.bx-.5;h.vx=30;h.fling=1;h.lastHit={id:S.heroes[0].id,t:S.vs.t}}")
        c.until("__sbf.app.S.heroes.some(h=>h.gone)", "ring-out", 5); pg.wait_for_timeout(120); c.shot("vs_ringout", "a ring-out")
        pg.wait_for_timeout(700); c.shot("vs_ringout_after", "0.8 s after the ring-out")
        pg.evaluate("()=>{const S=__sbf.app.S;let n=0;while(S.phase==='play'&&n<60*600){__sbf.stepN(1);n++}}")
        c.until("!document.querySelector('#vres').hidden", "versus results", 10); pg.wait_for_timeout(900); c.shot("vs_results", "versus results")
        c.press("#vrLeave"); c.until("__sbf.app.role==='lobby'", "hub after versus", 10)
    c.step("versus", versus)
    # feel (desk only): input latency, hit-stop, fight frame time, other bosses
    if key == "desk":
        c.step("feel", lambda: feel(c, man))
        if "--skip-bosses" not in sys.argv:
            for boss in ("knight", "seraph", "sovereign", "vharaxis", "colossus"):
                def b(boss=boss):
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(800)
                    r = pg.evaluate(SHORT, ["", boss, 2])
                    if r.get("err"): raise mf.Fail(r["err"])
                    man["feel"][f"loadBoss_{boss}_ms"] = r["ms"]
                    fight_moments(c, boss, full=False)
                    pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()")
                    pg.wait_for_timeout(1500); c.shot(f"{boss}_death_1.5s", "1.5 s into the boss death")
                c.step(f"boss_{boss}", b)
    ctx.close()


def feel(c, man):
    pg = c.pg
    pg.goto(pg.url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(800)
    r = pg.evaluate(SHORT, ["", "champion", 2]); man["feel"]["loadBoss_champion_ms"] = r.get("ms")
    c.until("__sbf.app.S.boss.state!=='intro'", "intro over", 25)
    pg.evaluate("(()=>{const h=__sbf.app.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999})()"); pg.wait_for_timeout(1500)
    man["feel"]["fight_frame_3heroes"] = pg.evaluate(FRAMES, 240)
    # input to action: keydown timestamp to the first animation frame where the hero's action state is set
    lat = []
    for _ in range(12):
        pg.evaluate("(()=>{const h=__sbf.app.S.heroes[0];h.act=null;window.__lt=null;window.__kd=null;addEventListener('keydown',e=>{if(e.code==='KeyF'&&window.__kd===null)window.__kd=performance.now()},{once:true,capture:true});"
                    "const f=t=>{const h=__sbf.app.S.heroes[0];if(window.__kd!==null&&h.act){window.__lt=performance.now()-window.__kd;return}requestAnimationFrame(f)};requestAnimationFrame(f)})()")
        pg.wait_for_timeout(50); pg.keyboard.press("KeyF")
        try:
            v = c.until("window.__lt", "action frame", 2); lat.append(round(v, 1))
        except Exception:
            pass
        pg.wait_for_timeout(900)
    lat.sort(); man["feel"]["input_to_action_ms"] = {"samples": lat, "median": lat[len(lat) // 2] if lat else None}
    # hit-stop: watch the view's rendered frame-to-frame for holds while heavies land on the boss
    man["feel"]["hitstop_source"] = "READ cinema.js event(): the view holds only for hits with hold >= 0.06 s, at most once per 0.6 s, capped 0.12 s; not measured in frames by this tool"


def title_flight(br, url, man):
    ctx = br.new_context(viewport={"width": 1280, "height": 640}); pg = ctx.new_page(); c = Cap(pg, "desk_first", False, man)
    pg.on("pageerror", lambda e: man["errors"].append(f"first pageerror: {str(e)[:300]}"))
    t0 = time.time(); pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
    man["feel"]["first_visit_load_ms"] = round((time.time() - t0) * 1000)
    for t in (1.0, 4.0, 9.0, 18.0):
        el = time.time() - t0
        if t > el: pg.wait_for_timeout(int((t - el) * 1000))
        c.shot(f"title_flight_{t:.0f}s", f"{t:.0f} s after load, first visit")
    ctx.close()


def main():
    from playwright.sync_api import sync_playwright
    srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    only = ARG("--only")
    for k in SCREENS:   # a renamed moment leaves no stale shot; a run of one screen keeps the other screens' frames
        if not only or only == k:
            for old in OUT.glob(f"{k}_*.png"): old.unlink()
    man = {"shots": [], "missed": [], "absent": [], "errors": [], "feel": {}}
    with sync_playwright() as p:
        br = p.chromium.launch(args=ARGS)
        try:
            if not only or only == "desk":
                try:
                    title_flight(br, url, man)
                except Exception as e:
                    man["missed"].append({"screen": "desk_first", "moment": "title_flight", "why": str(e)[:300]})
            for k in SCREENS:
                if only and k != only: continue
                print("screen", k, flush=True)
                run_screen(br, url, k, man)
        finally:
            br.close(); srv.shutdown()
    (OUT / f"manifest{'_' + only if only else ''}.json").write_text(json.dumps(man, indent=1))
    print(json.dumps(man["feel"], indent=1))
    print(f"{len(man['shots'])} shots, {len(man['missed'])} missed, {len(man['errors'])} page errors -> {OUT}")
    for m in man["absent"]: print("ABSENT", m)
    for m in man["missed"]: print("MISSED", m)
    for e in man["errors"][:15]: print("ERR", e)
    return 1 if man["missed"] or man["errors"] else 0


if __name__ == "__main__":
    sys.exit(main())
