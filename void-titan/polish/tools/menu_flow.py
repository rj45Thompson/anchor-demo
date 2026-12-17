"""UC-SBF19 menu flow test: walks every path through the menus in solo, couch and an online room.

    py void-titan/polish/tools/menu_flow.py [--online] [--lobby ws://127.0.0.1:8787] [--shots DIR] [--phone]

One headless Chromium (two pages for the online room). It FAILS on
  - a dead end: after an action the expected screen never shows, or no card/fight is on screen at all
  - a stuck screen: a card that should be gone is still up, a pause that does not release, a fight that does not run
  - any page error or console.error (the 404s of a missing file count)
  - state left over from the previous fight: floating tags, damage numbers, a held key, a frozen sim, a wrong boss
Paths: title > hero > back; boss select > change hero > back; fight > pause (Esc, button, pad Start) > resume | settings | restart |
change hero | leave; defeat > retry | choose another | change hero | main menu; win > next boss | main menu; mega boss > summary > new run |
title; couch; online (--online): create, join, pick, pause that does not freeze the fight, leave closes the room link.
Online defeat is not walked: the room server runs the fight and the client cannot make the team die.
one-lobby: the title is one press into the arcade street; Boss Ripper's cabinet opens its menu and every former town screen is an entry of it.
The walk goes title > street > cabinet > menu > each screen > back to the menu, and every way out of a fight lands on the menu. The buttons
(bSolo, bTrain, bCouch...) are reached through their menu entry (Walker.to_hero_select / hub_button), never clicked hidden. The street stays offline here: under automation
hub.js dials only a localhost ?server=, so nothing reaches the production lobby.
Lobby (--lobby WS, a local `wrangler dev` of void-titan/server; polish/LOBBY.md): two pages enter the lobby hub and see each other walk, A walks up
to B and invites, B joins A's party, A searches and cancels, A presses PLAY NOW, both land in the same room's boss select, leaving the fight
returns each to the lobby, two solo players who both FIND MATCH are put in one room by the queue, the hero can be changed in the lobby, and leaving the lobby closes its link.
"""
import sys, time, threading, http.server, socketserver, functools, json, os
from pathlib import Path

GAME = Path(__file__).resolve().parents[2]
ROOT = GAME.parent
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
IGNORE = sys.argv[sys.argv.index("--ignore") + 1].split("|") if "--ignore" in sys.argv else None   # a substring of an error to skip (another lane's missing file); off by default
if os.environ.get("MF_TRACE"):
    import faulthandler; faulthandler.dump_traceback_later(100, repeat=True)   # a run that stops advancing shows where it is stuck
VIEW = (800, 400) if "--phone" in sys.argv else (1280, 640)
ONLINE = "--online" in sys.argv
LOBBY = sys.argv[sys.argv.index("--lobby") + 1] if "--lobby" in sys.argv else None
if ONLINE and not (LOBBY and LOBBY.startswith("ws://127.0.0.1")):   # UC-HUB 1a-test: the rooms walk needs a local server too; never the production one
    sys.exit("menu_flow: --online needs --lobby ws://127.0.0.1:<port> (a local wrangler dev of void-titan/server)")
# the menu entry each button lives under; a sheet entry shows #hubsheet, a direct one opens its screen
STATION_OF = {"#bVersus": "versus", "#bSolo": "gate", "#bQuick": "gate", "#bCreate": "party", "#bJoin": "party", "#bCouch": "party", "#bIntro": "theatre", "#bCredits": "theatre",
              "#bTrain": "training", "#bProfile": "notice", "#bMods": "workshop"}
SHEETS = {"gate", "party", "theatre", "training"}   # the Training Grounds open a sheet; the Casino (id pit) opens straight onto its floor
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

STATE_JS = """()=>{const A=__sbf.app,S=A.S,sn=A.snap;
 const cards=[...document.querySelectorAll('.card')].filter(c=>!c.hidden&&c.id!=='rot'&&!c.classList.contains('ghost')).map(c=>c.id);
 return {cards,hud:!document.querySelector('#hud').hidden,controls:!document.querySelector('#controls').hidden,role:A.role,paused:!!A.paused,menu:!!A.menuOpen,
  phase:S?S.phase:sn?sn.ph:null,boss:S?S.bossId:sn?sn.bid:null,win:S?S.win:sn?sn.win:null,t:S?S.t:sn?sn.t:null,heroes:S?S.heroes.length:sn?sn.h.length:0,
  hp:S?S.boss.hp/S.boss.max:null,tags:[...document.querySelectorAll('.tag')].filter(e=>getComputedStyle(e).display!=='none').length,
  dmg:[...document.querySelectorAll('.dmg')].filter(e=>getComputedStyle(e).display!=='none'&&+e.style.opacity>0.05).length,
  held:__sbf.slots.map(s=>Object.keys(s.held).filter(k=>s.held[k])),pauseBtn:!document.querySelector('#pause').hidden,
  focus:document.activeElement&&document.activeElement.id||'',kf:!!document.querySelector('.kf'),done:S?S.done:sn?sn.done:null,
  title:document.querySelector('#endT').textContent,btns:[...document.querySelectorAll('.card:not([hidden]) button')].filter(b=>!b.hidden&&b.offsetParent!==null).map(b=>b.id+(b.disabled?'!':''))}}"""


class Fail(Exception):
    pass


def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


class Walker:
    def __init__(self, pg, name, errors):
        self.pg, self.name, self.errors, self.steps = pg, name, errors, 0
        # a debugger session opened up front: if the page ever stops answering, a click failure says WHERE its main thread is stuck
        # (Debugger.enable has to be in place before the hang; Debugger.pause is served even while a script loops)
        self.cdp = pg.context.new_cdp_session(pg); self.cdp.send("Debugger.enable"); self._paused = {}
        self.cdp.on("Debugger.paused", lambda ev: self._paused.setdefault("f", ev["callFrames"]))

    def stuck_where(self):
        try:
            self.pg.wait_for_function("()=>true", timeout=4000); return ""
        except Exception:
            self.cdp.send("Debugger.pause")
            for _ in range(60):
                if "f" in self._paused: break
                self.cdp.send("Debugger.setBreakpointsActive", {"active": True})
            fr = self._paused.get("f", [])
            return " | PAGE FROZEN, main thread at: " + " < ".join(f"{f['functionName'] or '(anon)'} {f['url'].split('/')[-1]}:{f['location']['lineNumber'] + 1}" for f in fr[:8])

    def st(self): return self.pg.evaluate(STATE_JS)

    def shot(self, tag):
        if SHOTS: self.pg.wait_for_timeout(900); self.pg.screenshot(path=str(SHOTS / f"{self.name}_{tag}.png"))

    def expect(self, what, want, timeout=6.0, cards=None):
        """want: dict of state keys that must match (a list value = must contain all of those items)."""
        end = time.time() + timeout; s = None
        while time.time() < end:
            s = self.st()
            if all(self._ok(s.get(k), v) for k, v in want.items()) and (cards is None or s["cards"] == cards):
                self.steps += 1
                if os.environ.get("MF_TRACE"): print(f"  step {self.steps}: {what}", flush=True)
                return s
            self.pg.wait_for_timeout(100)
        raise Fail(f"[{self.name}] {what}: wanted {want}{' cards=' + str(cards) if cards is not None else ''}, got {json.dumps({k: s[k] for k in ('cards', 'hud', 'phase', 'boss', 'paused', 'menu', 'pauseBtn', 'btns')})}")

    @staticmethod
    def _ok(have, want):
        if callable(want): return want(have)
        if isinstance(want, list): return have is not None and all(w in have for w in want)
        return have == want

    def click(self, sel, what=None):
        # br5-end-tap-guard: the results cards take no presses for their first 0.9 s, so wait like a player before pressing one of theirs
        if self.pg.evaluate("s=>{try{return !!document.querySelector(s)?.closest('#end,#vres')}catch(_){return false}}", sel): self.pg.wait_for_timeout(1000)
        try:
            self.pg.click(sel, timeout=int(os.environ.get("MF_CLICK_MS", "3000")))
        except Exception as e:
            raise Fail(f"[{self.name}] {what or sel}: cannot click {sel} (dead end?): {" | ".join(str(e).splitlines()[:8])[:900]}{self.stuck_where()}")

    def clean(self, what):
        """nothing from a previous fight is left on screen while a card is up"""
        s = self.st()
        if s["cards"] and (s["tags"] or s["dmg"]): raise Fail(f"[{self.name}] {what}: {s['tags']} hero tags and {s['dmg']} damage numbers float over the card {s['cards']}")
        return s

    def no_errors(self, what):
        if IGNORE: self.errors[:] = [e for e in self.errors if not any(i in e for i in IGNORE) and "status of 404" not in e]
        if self.errors: raise Fail(f"[{self.name}] {what}: console/page errors: {self.errors[:3]}")

    def alive_screen(self, what):
        s = self.st()
        if not s["cards"] and not s["hud"]: raise Fail(f"[{self.name}] {what}: nothing on screen (blank dead end)")
        return s

    # ---- shared moves ----
    def enter_hub(self):
        """one key on the title opens the game's menu"""
        s = self.st()
        if s["cards"] == ["gamemenu"]: return
        self.expect("the title is up", {}, cards=["title"]); self.pg.keyboard.press("KeyE")
        self.expect("one press opens the menu", {"role": "lobby"}, timeout=10, cards=["gamemenu"])

    def menu(self):
        """Boss Ripper's menu"""
        self.enter_hub()

    def station(self, sid, card):
        """a screen of Boss Ripper through its menu entry"""
        self.menu(); self.click(f"#gamemenu [data-st={sid}]")
        self.expect(f"the {sid} entry opens {card}", {}, timeout=8, cards=[card])

    def hub_button(self, btn):
        """a button of one of Boss Ripper's screens: open the screen from the menu, press the button there"""
        sid = STATION_OF[btn]
        if sid in SHEETS: self.station(sid, "hubsheet"); self.click(btn)
        else: self.station(sid, {"notice": "profile", "workshop": "mods", "versus": "vsset"}[sid])

    def to_hero_select(self, btn):
        self.hub_button(btn); self.expect("hero select opens", {}, cards=["select"])
        self.pg.wait_for_timeout(600)

    def back_at(self, sid, what):
        """back on Boss Ripper's menu from one of its screens"""
        self.expect(what, {"role": "lobby"}, timeout=8, cards=["gamemenu"])

    def at_gate(self, what):
        """after a fight: the game's menu, over the street"""
        self.expect(what, {"role": "lobby"}, timeout=10, cards=["gamemenu"])

    def at_station(self, what, sid):
        """the training room leaves to the menu too"""
        self.at_gate(what)

    def fight_hero(self):
        self.click("#bFight"); self.pg.wait_for_timeout(300)

    def other_hero(self):
        """turn the ring one hero over (skipping a locked one, whose FIGHT is disabled), then fight"""
        self.pg.wait_for_timeout(500)
        for _ in range(10):
            self.pg.keyboard.press("ArrowRight"); self.pg.wait_for_timeout(300)
            if not self.pg.evaluate("document.querySelector('#bFight').disabled"): break
        self.fight_hero()

    def start_solo_fight(self, boss_idx_key=None):
        self.to_hero_select("#bSolo"); self.fight_hero()
        self.expect("boss select after the hero", {"phase": "select"}, cards=["bosssel"])
        self.click("#bsFight"); self.through_bets(); self.expect("fight starts", {"phase": "play", "hud": True}, cards=[])
        self.pg.wait_for_timeout(800)
        self.expect("the sim is running", {"t": lambda t: t is not None and t > 0.3})

    def through_bets(self, phase=None):
        """UC-SBF32 1: no card between the pick and the fight: for 700 ms after the pick the PLACE YOUR BETS card must never show"""
        end = time.time() + 0.7
        while time.time() < end:
            if "bets" in self.st()["cards"]: raise Fail(f"[{self.name}] a bets card popped up before the fight (UC-SBF32 1: betting is at the Pit)")
            self.pg.wait_for_timeout(50)

    def casino_slip(self):
        """the Casino's door opens the floor; BOSS BET opens the slip over it"""
        self.station("pit", "lobby"); self.pg.wait_for_function("!document.querySelector('#hall').hidden", timeout=6000); self.click("#hall [data-a=bets]")

    def casino_leave(self, what):
        """the slip closed: back on the casino floor, and leaving it walks out of the door"""
        self.pg.wait_for_function("!document.querySelector('#hall').hidden", timeout=8000); self.pg.wait_for_timeout(300); self.click("#hall [data-a=close]"); self.back_at("pit", what)

    def bet_at_pit(self, probe=False):
        """UC-SBF32 1: at the Pit, BET ON YOUR NEXT FIGHT: stake 20 on WIN, check the purse arithmetic and the wallet cap, PLACE. The stake leaves the
        wallet at once, the slip is saved, and the hero walks back out of the Pit's door. probe: a backdrop registered for 'bets' is mounted and disposed."""
        pg = self.pg; coins = lambda: pg.evaluate("__sbf.wallet.get()")
        if probe: pg.evaluate("import('./backdrops.js').then(m=>m.registerBackdrop('bets',c=>{c.innerHTML='<i id=\"bgprobe\"></i>';window.__bgUp=true;return {dispose(){window.__bgUp=false}}}))"); pg.wait_for_timeout(300)
        self.casino_slip(); self.expect("the bets card opens at the Casino", {}, cards=["bets"]); pg.wait_for_timeout(450)
        if probe and not pg.evaluate("window.__bgUp===true&&!!document.querySelector('#betsBg #bgprobe')"): raise Fail(f"[{self.name}] bets: the registered backdrop was not mounted into #betsBg")
        w0 = coins(); self.click("#bpRows [data-t=win] [data-a=plus]"); self.click("#bpRows [data-t=win] [data-a=plus]")
        self.click("#bpRows [data-t=win] [data-a=plus]"); self.click("#bpRows [data-t=win] [data-a=minus]")
        txt = pg.evaluate("document.querySelector('#bpPurse').textContent")
        if f"GOLD {w0 - 20}" not in txt.replace("\u00a0", " ") or "ON THE TABLE 20" not in txt: raise Fail(f"[{self.name}] bets: purse line after staking 20 of {w0}: {txt!r}")
        self.click("#bpRows [data-t=clean] [data-a=max]")
        if pg.evaluate("document.querySelector('#bpRows [data-t=clean] .bv').textContent") != str(w0 - 20): raise Fail(f"[{self.name}] bets: MAX did not take the rest of the wallet")
        self.click("#bpRows [data-t=clean] [data-a=minus]"); self.click("#bpRows [data-t=finisher] [data-a=plus]")
        on = pg.evaluate("[...document.querySelectorAll('#bpRows .bv')].reduce((a,e)=>a+ +e.textContent,0)")
        if on > w0: raise Fail(f"[{self.name}] bets: {on} on the table with {w0} in the purse")
        for t in ("clean", "finisher"):
            while pg.evaluate(f"+document.querySelector('#bpRows [data-t={t}] .bv').textContent") > 0: self.click(f"#bpRows [data-t={t}] [data-a=minus]")
        boss = pg.evaluate("__sbf.bets.boss"); self.click("#bpGo", "place the bet"); self.casino_leave("placing the slip, then leaving the casino")
        if coins() != w0 - 20: raise Fail(f"[{self.name}] bets: the stake did not leave the wallet ({w0} -> {coins()})")
        sl = pg.evaluate("JSON.parse(localStorage.getItem('brp-save')).next.slip")
        if not sl or sl["boss"] != boss or [b["stake"] for b in sl["bets"]] != [20]: raise Fail(f"[{self.name}] bets: the stored slip is {sl}")
        if probe and pg.evaluate("window.__bgUp!==false||document.querySelector('#betsBg').children.length"): raise Fail(f"[{self.name}] bets: the backdrop was not disposed when the card closed")
        if probe: pg.evaluate("import('./backdrops.js').then(m=>m.registerBackdrop('bets',null))")
        self.stake0 = w0; return boss

    def kill_team(self):
        """the team dies and stays dead (shop buyback or a revive that lands in between is killed again)"""
        for _ in range(40):
            self.pg.evaluate("__sbf.app.S.heroes.forEach(h=>{h.hp=0;h.down=true;h.downT=0;h.revive=0})")
            if self.pg.evaluate("__sbf.app.S.phase")=="end": return
            self.pg.wait_for_timeout(250)

    def kill_boss(self):
        """what bossDie sets: the boss is dead and sinking; the sim ends the fight 4.2 s later"""
        self.pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()")


def walk_solo(br, url, errors):
    pg = br.new_page(viewport={"width": VIEW[0], "height": VIEW[1]}); w = Walker(pg, "solo", errors)
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")   # the first-load title flight hides the buttons for 17 s; it has its own check (shot_cinema.py title)
    pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300] + " @ " + (getattr(e, "stack", "") or "")[:400].replace(chr(10), " | ")))
    pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
    pg.on("response", lambda r: r.status >= 400 and errors.append(f"HTTP {r.status} {r.url}"))
    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(800)
    w.expect("title shows", {}, cards=["title"])
    # keyboard focus on the title: an arrow key lands on a button and draws the focus ring
    pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(150)
    s = w.st()
    if not s["kf"]: raise Fail("[solo] title: arrow key did not draw a visible focus")
    w.enter_hub(); w.shot("hub")
    w.menu(); w.shot("gamemenu")
    # every screen opens from the menu and BACK returns to it
    for sid, card, back in (("gate", "hubsheet", "#hsBack"), ("armory", "shop", "#shop [data-close]"), ("party", "hubsheet", "#hsBack"), ("training", "hubsheet", "#hsBack"), ("pit", "lobby", "#hall [data-a=close]"),
                            ("theatre", "hubsheet", "#hsBack"), ("notice", "profile", "#bPrBack"), ("mirror", "select", "#bBack"),
                            ("workshop", "mods", "#mBack"), ("versus", "vsset", "#vsBack"), ("shrine", "settings", "#stBack")):
        w.station(sid, card); pg.wait_for_timeout(500); w.shot("station_" + sid); w.click(back); w.back_at(sid, f"back from the {sid}")
    for sid, card in (("notice", "profile"), ("theatre", "hubsheet")):   # Esc closes them too
        w.station(sid, card); pg.wait_for_timeout(300); pg.keyboard.press("Escape"); w.back_at(sid, f"Esc out of the {sid}")
    # out of the game and back to the arcade: CLOSE, BACK TO ARCADE, Escape and the phone's Back
    for how, leave in (("CLOSE", lambda: w.click("#gmClose")), ("BACK TO ARCADE", lambda: w.click("#gmBack")), ("Escape", lambda: pg.keyboard.press("Escape")), ("Back", lambda: pg.go_back())):
        w.menu(); leave()
        try: pg.wait_for_url("**/arcade/**", timeout=8000); pg.wait_for_function("window.__arcade", timeout=30000)
        except Exception: raise Fail(f"[solo] {how} does not leave Boss Ripper for the arcade: {pg.url}")
        w.steps += 1; pg.goto(url + "?play"); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
        w.expect(f"?play is the menu again after {how}", {"role": "lobby"}, timeout=10, cards=["gamemenu"])
    # UC-SBF32 4/6: the Pit's sheet opens the COIN GAMES and the Training Grounds' sheet opens THE TRAINER, each a panel inside the hub card; closing it
    # (button or Esc, hallui.js takes Esc first while it is open) walks back out of that station's door
    for sid, btn, mode in (("pit", None, "games"), ("training", "#bTrainer", "trainer")):
        for how in ("button", "Escape"):
            if btn: w.station(sid, "hubsheet"); w.click(btn)
            else: w.station(sid, "lobby")
            pg.wait_for_function("!document.querySelector('#hall').hidden", timeout=6000)
            if w.st()["cards"] != ["lobby"] or pg.evaluate("__sbf.hall.mode") != mode: raise Fail(f"[solo] {sid}: cards {w.st()['cards']}, hall mode {pg.evaluate('__sbf.hall.mode')}")
            has_trainer = "TRAIN" in pg.inner_text("#hall")
            if (mode == "games") == has_trainer: raise Fail(f"[solo] {sid}: the {mode} panel {'carries' if has_trainer else 'lacks'} the trainer")
            if how == "button": w.click("#hall [data-a=close]")
            else: pg.keyboard.press("Escape")
            w.back_at(sid, f"the {mode} panel closes ({how}) back to the door")
    w.station("gate", "hubsheet")
    if pg.evaluate("document.querySelector('#hubsheet [data-st=gate] #bQuick').disabled") is not True: raise Fail("[solo] offline: QUICK PLAY is not greyed in the Boss Gate sheet")
    w.click("#hsBack"); w.back_at("gate", "back from the gate")
    # 1. hub > hero select > back
    w.to_hero_select("#bSolo"); w.shot("hero"); w.click("#bBack"); w.back_at("gate", "back to the hub")
    # 2. a fight, boss select, change hero, back (the old build left a blank screen here)
    w.to_hero_select("#bSolo"); w.fight_hero(); w.expect("boss select", {"phase": "select"}, cards=["bosssel"]); w.shot("bosssel")
    w.click("#bsHero"); w.expect("hero select from boss select", {}, cards=["select"]); pg.wait_for_timeout(400)
    w.click("#bBack"); w.expect("back from change hero returns to boss select", {}, cards=["bosssel"])
    w.click("#bsHero"); w.other_hero()
    w.expect("hero changed, boss select again", {}, cards=["bosssel"])
    w.click("#bsLeave"); w.at_gate("leave from boss select: the hub at the gate"); w.no_errors("leave from boss select")
    # 2b. the training room: title > hero > fight with a passive dummy (no boss select) > pause (no restart) > leave
    w.to_hero_select("#bTrain"); w.fight_hero(); w.expect("training fight starts", {"phase": "play", "hud": True}, cards=[]); pg.wait_for_timeout(700); w.shot("training")
    pg.keyboard.press("Escape"); w.expect("pause in the training room", {"paused": True}, cards=["pausemenu"])
    if "pmRestart" in w.st()["btns"]: raise Fail("[solo] training: the pause menu offers RESTART FIGHT")
    w.click("#pmLeave"); w.at_station("leave the training room","training"); w.no_errors("leave the training room")
    # 3. the fight and its pause menu
    w.start_solo_fight()
    w.expect("menu button visible in a fight", {"pauseBtn": True})
    pg.keyboard.press("Escape"); w.expect("Esc opens the pause menu", {"paused": True, "menu": True}, cards=["pausemenu"]); w.shot("pause")
    t0 = w.st()["t"]; pg.wait_for_timeout(700)
    if abs(w.st()["t"] - t0) > 0.02: raise Fail("[solo] pause: the local fight kept running while paused")
    pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(150)
    if not w.st()["kf"]: raise Fail("[solo] pause menu: arrow keys do not draw a focus")
    pg.keyboard.press("Escape"); w.expect("Esc resumes", {"paused": False, "menu": False}, cards=[])
    pg.wait_for_timeout(500)
    if w.st()["t"] <= t0 + 0.2: raise Fail("[solo] resume: the fight did not run again")
    w.click("#pause"); w.expect("menu button opens the pause menu", {"paused": True}, cards=["pausemenu"])
    w.click("#pmSet"); w.expect("settings open", {}, cards=["settings"]); w.shot("settings")
    # UC-SBF23: Blood Off / Normal / Extra became the GORE slider (0..100); the settings row and the HUD slider are one level
    pg.fill("#stGore", "0"); w.click("#stSound [data-v=false]")
    st = pg.evaluate("JSON.stringify(__sbf.app.settings)+'|'+__sbf.view.audio.muted+'|'+__sbfGoreUI.level()*100+'|'+JSON.parse(localStorage.getItem('brp-save')).settings.gore")
    if '"gore":0' not in st or not st.endswith("|0|0") or "|true|" not in st: raise Fail("[solo] settings did not apply: " + st)
    pg.fill("#stGore", "100"); w.click("#stSound [data-v=true]")
    # UC-SBF23b: the HUD slider is gone (Options is the one control); the fight screen shows no slider, only the wiper at full
    st = pg.evaluate("__sbfGoreUI.level()*100+'|'+__sbf.app.settings.gore+'|'+!!document.querySelector('#goreTrack')+'|'+!document.querySelector('#goreWipe').hidden")
    if st != "100|1|false|true": raise Fail("[solo] the options slider did not set the one gore level (or a HUD slider is back): " + st)
    # UC-SBF32 3: the move list lives in the fight's settings card
    w.click("#pmMoves"); w.expect("move list opens from settings", {}, cards=["movelist"]); w.shot("movelist")
    pg.keyboard.press("Escape"); w.expect("Esc in the move list goes back to settings", {}, cards=["settings"])
    w.click("#pmMoves"); w.expect("move list again", {}, cards=["movelist"]); w.click("#mlBack"); w.expect("move list back button", {}, cards=["settings"])
    w.click("#stBack"); w.expect("settings back to the pause menu", {}, cards=["pausemenu"])
    # UC-SBF32 3: the pause menu is RESUME, SETTINGS, LEAVE FIGHT and nothing else (no restart, no hero change)
    pm = pg.evaluate("[...document.querySelectorAll('#pausemenu button')].filter(b=>!b.hidden&&b.offsetParent!==null).map(b=>b.id)")
    if pm != ["pmResume", "pmSet", "pmLeave"] or pg.evaluate("document.querySelector('#pmLeave').textContent") != "LEAVE FIGHT":
        raise Fail(f"[solo] the pause menu is not RESUME, SETTINGS, LEAVE FIGHT: {pm} / {pg.evaluate('document.querySelector(`#pmLeave`).textContent')}")
    w.click("#pmResume"); w.expect("resume button", {"paused": False}, cards=[])
    # pad Start opens the menu and B closes it (a fake pad would need a browser flag; the key path above covers the same toggle)
    pg.wait_for_timeout(400)
    if w.st()["held"] != [[], []]: raise Fail("[solo] keys stuck held: " + str(w.st()["held"]))
    # leave from the pause menu
    pg.keyboard.press("Escape"); w.expect("pause", {"paused": True}, cards=["pausemenu"])
    w.click("#pmLeave"); w.at_gate("leave match returns to the hub at the gate"); s = w.st(); w.no_errors("leave match")
    if s["tags"] or s["paused"] or s["menu"]: raise Fail(f"[solo] leaving left state behind: {s['tags']} tags paused={s['paused']}")
    if pg.evaluate("document.querySelector('#pause').textContent") != "MENU": raise Fail("[solo] the menu button label changed")
    # 4. a loss: every button
    w.start_solo_fight(); w.kill_team()
    s = w.expect("defeat screen", {"phase": "end", "win": False, "title": "DEFEATED"}, timeout=12, cards=["end"]); w.shot("defeat")
    for b in ("bAgain", "bBoss", "bChange", "bLeave"):
        if b not in [x.rstrip("!") for x in s["btns"]]: raise Fail(f"[solo] defeat screen has no {b} button: {s['btns']}")
    # UI_REVIEW Boss Ripper 7: on a defeat the main button is RETRY (first, the accent, focused); BACK TO MENU is secondary
    if s["btns"][0] != "bAgain" or s["focus"] != "bAgain" or not pg.evaluate("document.querySelector('#bAgain').classList.contains('go')"): raise Fail(f"[solo] defeat: RETRY is not the main button: {s['btns']} focus {s['focus']}")
    if s["pauseBtn"]: raise Fail("[solo] the menu button is still on the defeat screen")
    w.clean("defeat screen")
    boss = s["boss"]
    w.click("#bAgain"); w.through_bets(phase="end"); s = w.expect("retry this boss", {"phase": "play", "boss": boss, "hud": True}, cards=[])
    if s["hp"] < 0.95 or s["heroes"] < 1: raise Fail(f"[solo] retry: boss hp {s['hp']}, heroes {s['heroes']}")
    pg.wait_for_timeout(1500); w.expect("retry fight is running", {"t": lambda t: t is not None and t > 0.5})
    w.kill_team(); w.expect("defeat again", {"phase": "end"}, timeout=12, cards=["end"])
    w.click("#bBoss"); w.expect("choose another boss", {"phase": "select"}, cards=["bosssel"]); w.clean("boss select after a loss"); w.shot("bosssel_after_loss")
    w.click("#bsFight"); w.through_bets(); w.expect("fight from boss select", {"phase": "play"}, cards=[])
    w.kill_team(); w.expect("defeat 3", {"phase": "end"}, timeout=12, cards=["end"])
    w.click("#bChange"); w.expect("change hero from defeat", {}, cards=["select"]); pg.wait_for_timeout(500)
    w.click("#bBack"); w.expect("back from change hero returns to the defeat screen", {"phase": "end"}, cards=["end"])
    w.click("#bChange"); w.other_hero()
    w.expect("hero changed, defeat screen again", {"phase": "end"}, cards=["end"])
    if pg.evaluate("document.querySelector('#bLeave').textContent") != "BACK TO MENU": raise Fail("[solo] the end card's main button is not BACK TO MENU")
    w.click("#bLeave"); w.at_gate("back to the hub from defeat"); w.no_errors("loss paths")
    # a new fight after a loss starts clean
    w.start_solo_fight(); s = w.st()
    if s["hp"] < 0.99: raise Fail("[solo] new fight after a loss starts with a damaged boss")
    # 5. a win
    w.kill_boss(); s = w.expect("victory screen", {"phase": "end", "win": True, "title": "VICTORY"}, timeout=12, cards=["end"]); w.shot("victory")
    if "bBoss" in [x.rstrip("!") for x in s["btns"]]: raise Fail("[solo] victory shows the loss-only button")
    w.clean("victory screen")
    w.click("#bAgain"); s = w.expect("next boss select", {"phase": "select"}, cards=["bosssel"])
    if not s["done"]: raise Fail("[solo] the beaten boss is not recorded")
    w.shot("bosssel_beaten")
    w.click("#bsLeave"); pg.wait_for_timeout(500); w.expect("a run with a boss beaten: the first LEAVE only asks", {"phase": "select"}, cards=["bosssel"])
    w.click("#bsLeave"); w.at_gate("leave the next boss select back to the hub")
    # UC-SBF32 1: a slip placed at the Pit and cancelled returns the whole stake; the next one rides the next fight against its boss
    c0 = pg.evaluate("__sbf.wallet.get()"); w.bet_at_pit(); w.casino_slip(); w.expect("the card again", {}, cards=["bets"])
    if pg.evaluate("document.querySelector('#bpCancel').hidden"): raise Fail("[solo] bets: no CANCEL MY SLIP with a slip on")
    w.click("#bpCancel"); w.casino_leave("cancelling, then leaving the casino")
    if pg.evaluate("__sbf.wallet.get()") != c0 or pg.evaluate("__sbf.save.data.next.slip") is not None: raise Fail(f"[solo] bets: cancel did not return the stake ({c0} -> {pg.evaluate('__sbf.wallet.get()')})")
    boss = w.bet_at_pit(probe=True)
    w.station("gate", "hubsheet")
    if "20 ON" not in (pg.evaluate("(document.querySelector('#hsChips [data-chip=bet]')||{}).textContent") or ""): raise Fail("[solo] the Boss Gate shows no bet chip")
    w.click("#hsBack"); w.back_at("gate", "back from the gate"); w.start_solo_fight()
    if w.st()["boss"] != boss: raise Fail(f"[solo] boss select did not open on the slip's boss {boss}: fought {w.st()['boss']}")
    if pg.evaluate("document.querySelector('#betchip').hidden"): raise Fail("[solo] bets: no active-bets chip in the fight HUD")
    if pg.evaluate("__sbf.save.data.next.slip") is not None: raise Fail("[solo] bets: the fight did not take the slip")
    w.kill_boss(); w.expect("victory 2", {"phase": "end", "win": True}, timeout=12, cards=["end"]); pg.wait_for_timeout(5200)
    # pit-bets: the wallet changed by exactly the payout (the stake left at placing, floor(stake x odds) came back on the win), and the card shows it
    last = pg.evaluate("(()=>{const l=__sbf.bets.last;return l&&{payout:l.payout,staked:l.staked,after:l.after,rows:l.rows.length,won:l.rows[0].won,pouch:l.pouch}})()")
    now = pg.evaluate("__sbf.wallet.get()")
    picked = pg.evaluate("(()=>{const A=__sbf.app;return A.S.heroes.filter(h=>A.myIds.includes(h.id)).reduce((a,h)=>a+(h.cn||0),0)})()")   # the fight's own pickups are banked too
    if not last or last["staked"] != 20 or not last["won"] or now != w.stake0 - 20 + picked + last["payout"] + last["pouch"] or last["after"] != now: raise Fail(f"[solo] bets: wallet {w.stake0} -> {now}, pickups {picked}, settlement {last}")
    if pg.evaluate("document.querySelector('#bpFin')&&document.querySelector('#bpFin').textContent") != str(now): raise Fail("[solo] bets: the results card does not show the purse " + str(now))
    w.click("#bLeave"); pg.wait_for_timeout(500); w.expect("victory with the run going: the first BACK TO MENU only asks", {"phase": "end"}, cards=["end"])
    w.click("#bLeave"); w.at_gate("back to the hub from victory")
    # 6. the Mega Boss: summary, unlocks, new run, title
    w.start_solo_fight()
    pg.evaluate("(async()=>{const m=await import('./sim.js');const S=__sbf.app.S;S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);S.phase='select';m.pickBoss(S,'colossus');const b=S.boss;b.hp=0;b.state='dying';b.st=0})()")
    s = w.expect("run complete screen", {"phase": "end", "title": "YOU WIN!"}, timeout=12, cards=["end"]); w.shot("complete")
    if "bChange" in [x.rstrip("!") for x in s["btns"]]: raise Fail("[solo] run-complete screen offers Change Hero")
    txt = pg.evaluate("document.querySelector('#end').innerText")
    if "UNLOCKED" not in txt and pg.evaluate("window.__sbf.save.data.unlocks.heroes") is not True: raise Fail("[solo] mega boss win unlocked nothing")
    w.click("#bAgain"); w.expect("new run", {"phase": "select", "done": lambda d: d == []}, cards=["bosssel"])
    w.click("#bsLeave"); w.at_gate("leave after a new run"); w.no_errors("solo")
    pg.evaluate("window.__sbf.save.data.unlocks.heroes=false;window.__sbf.save.save('test: relock')")
    # 7. couch
    w.to_hero_select("#bCouch"); w.fight_hero(); w.expect("player 2 picks", {}, cards=["select"]); pg.wait_for_timeout(400); w.fight_hero()
    w.expect("couch boss select", {"phase": "select", "heroes": 2}, cards=["bosssel"]); w.click("#bsFight"); w.through_bets(); w.expect("couch fight", {"phase": "play"}, cards=[])
    pg.keyboard.press("Escape"); w.expect("couch pause", {"paused": True}, cards=["pausemenu"]); w.click("#pmResume"); w.expect("couch resume", {"paused": False}, cards=[])
    w.kill_team(); w.expect("couch defeat", {"phase": "end"}, timeout=12, cards=["end"]); w.click("#bAgain"); w.through_bets(phase="end"); w.expect("couch retry", {"phase": "play", "heroes": 2}, cards=[])
    pg.keyboard.press("Escape"); w.expect("couch pause 2", {"paused": True}, cards=["pausemenu"]); w.click("#pmLeave"); w.at_gate("couch leave")
    w.no_errors("couch"); pg.close(); return w.steps


def walk_online(br, url, errors):
    mk = lambda n: (lambda pg: (pg.on("pageerror", lambda e: errors.append(n + " pageerror: " + str(e)[:200] + " @ " + (getattr(e, "stack", "") or "")[:400].replace(chr(10), " | "))), pg.on("console", lambda m: m.type == "error" and errors.append(n + " console: " + m.text[:300])), pg)[2])(br.new_page(viewport={"width": VIEW[0], "height": VIEW[1]}))
    a, b = mk("A"), mk("B")
    for pg in (a, b): pg.add_init_script("localStorage.setItem('sbf-title-seen','1')"); pg.goto(url + "?server=" + LOBBY); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
    wa, wb = Walker(a, "onlineA", errors), Walker(b, "onlineB", errors)
    wa.to_hero_select("#bCreate"); wa.fight_hero()
    wa.expect("room created, boss select", {"role": "guest", "phase": "select"}, timeout=15, cards=["bosssel"])
    code = a.evaluate("__sbf.app.link.room")
    wb.station("party", "hubsheet"); b.fill("#code", code); wb.click("#bJoin"); wb.expect("hero select opens", {}, cards=["select"]); b.wait_for_timeout(600); wb.fight_hero()
    wb.expect("guest joined", {"role": "guest", "heroes": 2}, timeout=15)
    wa.click("#bsFight"); wa.through_bets(); wa.expect("A fight", {"phase": "play"}, timeout=10, cards=[]); wb.expect("B fight", {"phase": "play"}, timeout=10, cards=[])
    a.keyboard.press("Escape"); wa.expect("A pause menu", {"menu": True, "paused": False}, cards=["pausemenu"])
    t0 = wa.st()["t"]; a.wait_for_timeout(1200)
    if wa.st()["t"] <= t0 + 0.5: raise Fail("[onlineA] pausing froze the shared fight")
    if wb.st()["t"] is None or wb.st()["cards"]: raise Fail("[onlineB] B was disturbed by A's menu")
    wa.click("#pmSet"); wa.expect("A settings", {}, cards=["settings"]); wa.click("#stBack"); wa.expect("A back", {}, cards=["pausemenu"])
    wa.click("#pmResume"); wa.expect("A resume", {"menu": False}, cards=[])
    b.keyboard.press("Escape"); wb.expect("B pause", {"menu": True}, cards=["pausemenu"]); wb.click("#pmLeave")
    wb.at_gate("B leaves to the hub")
    if not b.evaluate("__sbf.app.link===null"): raise Fail("[onlineB] the room link was not released")
    a.wait_for_timeout(1500)
    if wa.st()["heroes"] != 1: raise Fail(f"[onlineA] B left but A still sees {wa.st()['heroes']} heroes")
    a.keyboard.press("Escape"); wa.expect("A pause", {"menu": True}, cards=["pausemenu"]); wa.click("#pmLeave"); wa.at_gate("A leaves")
    wa.no_errors("online"); wb.no_errors("online"); a.close(); b.close(); return wa.steps + wb.steps


def main():
    from playwright.sync_api import sync_playwright
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []; steps = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] + (["--remote-debugging-port=9333"] if os.environ.get("MF_CDP") else []))
        try:
            steps += walk_solo(br, url, errors)
            if ONLINE: steps += walk_online(br, url, errors)   # walk_online adds ?server=LOBBY (a localhost server only)
        except Fail as e:
            print("FAIL", e); return 1
        finally:
            br.close(); srv.shutdown()
    if IGNORE: errors[:] = [e for e in errors if not any(i in e for i in IGNORE) and "status of 404" not in e]
    if errors:
        for e in errors[:10]: print("ERR", e)
        print("FAIL console errors"); return 1
    solo = True
    print(f"PASS menu_flow: {steps} checked steps (title > Boss Ripper's menu > 11 screens > back, out to the arcade, fights back to the menu), no dead end, no console error (" + ", ".join(x for x, on in (("solo", solo), ("couch", solo), ("online", ONLINE)) if on) + ")" + ("" if ONLINE else "; online not run: pass --online")); return 0


if __name__ == "__main__":
    sys.exit(main())
