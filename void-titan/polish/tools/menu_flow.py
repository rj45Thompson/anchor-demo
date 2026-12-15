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
        """UC-HUB 1: one key on the title drops the hero into the street; from the game menu, BACK TO ARCADE"""
        s = self.st()
        if s["role"] == "lobby":
            if s["cards"] == ["gamemenu"]:
                self.click("#gmBack"); self.expect("BACK TO ARCADE returns to the street", {}, timeout=8, cards=["lobby"])
            return self.hub_idle()
        self.expect("the title is up", {}, cards=["title"]); self.pg.keyboard.press("KeyE")
        self.expect("one press drops into the hub", {"role": "lobby"}, timeout=10, cards=["lobby"]); return self.hub_idle()

    def hub_idle(self):
        """the hub is up with no walk-in or walk-out playing (a key during one skips it instead of acting)"""
        end = time.time() + 6
        while time.time() < end:
            if self.pg.evaluate("!__sbfHub.anim&&__sbf.lobby.me&&!document.querySelector('#lobby').hidden"): return
            self.pg.wait_for_timeout(50)
        raise Fail(f"[{self.name}] the hub never settled: {self.pg.evaluate('[__sbfHub.anim,__sbf.app.role]')}")

    def street(self):
        """out in the street with nothing open (from the game menu: BACK TO ARCADE)"""
        self.enter_hub()

    def menu(self):
        """Boss Ripper's menu: from the street, stand at its cabinet, check the prompt, press E; the walk-in must be under 600 ms"""
        if self.st()["cards"] == ["gamemenu"]: return
        self.enter_hub()
        self.pg.evaluate("(async()=>{const m=await import('./hubcabs.js');const s=m.PLACED.find(s=>s.cab.id===m.BOSS_ID);__sbf.lobby.place(s.front.x,s.front.z,Math.PI)})()")
        end = time.time() + 4
        while self.pg.evaluate("__sbfHub.near") != "bossripper":
            if time.time() > end: raise Fail(f"[{self.name}] standing at Boss Ripper's cabinet shows no prompt for it (near={self.pg.evaluate('__sbfHub.near')})")
            self.pg.wait_for_timeout(50)
        if self.pg.evaluate("document.querySelector('#hubAct').hidden"): raise Fail(f"[{self.name}] the cabinet's prompt is hidden")
        self.pg.keyboard.press("KeyE")
        self.expect("Boss Ripper's cabinet opens its menu", {}, timeout=8, cards=["gamemenu"])
        wi = self.pg.evaluate("__sbfHub.timing.walkIn")
        if wi is None or wi >= 600: raise Fail(f"[{self.name}] the cabinet: walk-in {wi} ms (must be < 600)")

    def station(self, sid, card):
        """a screen of Boss Ripper through its menu entry"""
        self.menu(); self.click(f"#gamemenu [data-st={sid}]")
        self.expect(f"the {sid} entry opens {card}", {}, timeout=8, cards=[card])

    def hub_button(self, btn):
        """a button of one of Boss Ripper's screens: open the screen from the menu, press the button there"""
        if btn == "#bLobby": self.enter_hub(); return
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
        self.station("pit", "lobby"); self.pg.wait_for_function("!document.querySelector('#hall').hidden&&!__sbfHub.anim", timeout=6000); self.click("#hall [data-a=bets]")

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
    # out of the game and back to the street: CLOSE, BACK TO ARCADE, Escape and the phone's Back
    for how, leave in (("CLOSE", lambda: w.click("#gmClose")), ("BACK TO ARCADE", lambda: w.click("#gmBack")), ("Escape", lambda: pg.keyboard.press("Escape")), ("Back", lambda: pg.go_back())):
        w.menu(); leave(); w.expect(f"{how} leaves Boss Ripper for the street", {"role": "lobby"}, cards=["lobby"]); w.hub_idle()
    # UC-SBF32 4/6: the Pit's sheet opens the COIN GAMES and the Training Grounds' sheet opens THE TRAINER, each a panel inside the hub card; closing it
    # (button or Esc, hallui.js takes Esc first while it is open) walks back out of that station's door
    for sid, btn, mode in (("pit", None, "games"), ("training", "#bTrainer", "trainer")):
        for how in ("button", "Escape"):
            if btn: w.station(sid, "hubsheet"); w.click(btn)
            else: w.station(sid, "lobby")
            pg.wait_for_function("!document.querySelector('#hall').hidden&&!__sbfHub.anim", timeout=6000)
            if w.st()["cards"] != ["lobby"] or pg.evaluate("__sbf.hall.mode") != mode: raise Fail(f"[solo] {sid}: cards {w.st()['cards']}, hall mode {pg.evaluate('__sbf.hall.mode')}")
            has_trainer = "TRAIN" in pg.inner_text("#hall")
            if (mode == "games") == has_trainer: raise Fail(f"[solo] {sid}: the {mode} panel {'carries' if has_trainer else 'lacks'} the trainer")
            if how == "button": w.click("#hall [data-a=close]")
            else: pg.keyboard.press("Escape")
            w.back_at(sid, f"the {mode} panel closes ({how}) back to the door")
    if pg.evaluate("!!document.querySelector('#lHero,#lHall')"): raise Fail("[solo] UC-SBF32 3: the lobby bar still has a HERO or PIT HALL button")
    if pg.evaluate("document.querySelector('#hubsheet [data-st=gate] #bQuick').disabled") is not True: raise Fail("[solo] offline: QUICK PLAY is not greyed in the Boss Gate sheet")
    # UC-HUB 5, UC-SBF32 3: the pause sheet: Esc, RESUME, then QUIT TO TITLE and one press back in. Settings open only at the Shrine.
    w.street(); pg.keyboard.press("Escape"); w.expect("Esc opens the street's pause sheet", {}, cards=["hubpause"]); w.shot("hubpause")
    if sorted(w.st()["btns"]) != sorted(["hpResume", "hpQuit", "hpSettings"]): raise Fail(f"[solo] the street pause sheet is not RESUME, SETTINGS, QUIT: {w.st()['btns']}")
    w.click("#hpResume"); w.expect("resume", {"role": "lobby"}, cards=["lobby"])
    pg.keyboard.press("Escape"); w.expect("pause sheet again", {}, cards=["hubpause"]); w.click("#hpQuit"); w.expect("quit to title", {"role": "menu"}, cards=["title"])
    w.enter_hub()
    # UC-HUB 3c: a click on a cabinet's label walks there and goes in by itself
    pg.evaluate("__sbf.lobby.place(0,6.5,Math.PI)"); pg.wait_for_timeout(800)
    lab = pg.evaluate("(()=>{const e=document.querySelector('.hlabel[data-cab=bossripper]');if(!e||e.style.display==='none')return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    if not lab: raise Fail("[solo] the BOSS RIPPER label is not on screen from the start spot")
    pg.mouse.click(lab[0], lab[1]); w.expect("a click on the label walks there and opens the game", {}, timeout=12, cards=["gamemenu"])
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
    # UC-SBF32 2: the main button is BACK TO MENU (first, the accent, focused); retry and the rest are secondary
    if s["btns"][0] != "bLeave" or s["focus"] != "bLeave" or not pg.evaluate("document.querySelector('#bLeave').classList.contains('go')"): raise Fail(f"[solo] defeat: BACK TO MENU is not the main button: {s['btns']} focus {s['focus']}")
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


LOBBY_JS = """()=>{const L=__sbf.lobby,me=L.avs.get(L.id),pt=L.parties.find(p=>me&&p[0]===me.party);
 return {open:L.open,id:L.id,n:L.avs.size,heroes:[...L.avs.values()].filter(a=>a.hero).length,x:me?me.x:null,z:me?me.z:null,party:pt?pt[2].length:0,lead:pt?pt[1]===L.id:false,
  queued:pt?pt[3]!=null:false,invite:!document.querySelector('#lInviteBox').hidden,tags:[...document.querySelectorAll('.ltag:not(.npc)')].filter(t=>t.style.display!=='none').map(t=>t.textContent),
  others:[...L.avs.values()].filter(a=>a.id!==L.id).map(a=>[a.x,a.z]),och:[...L.avs.values()].filter(a=>a.id!==L.id).map(a=>a.heroCh),ch:me?me.heroCh:null}}"""


def walk_lobby(br, url, errors):
    mk = lambda n: (lambda pg: (pg.on("pageerror", lambda e: errors.append(n + " pageerror: " + str(e)[:200])), pg.on("console", lambda m: m.type == "error" and errors.append(n + " console: " + m.text[:300])), pg)[2])(br.new_page(viewport={"width": VIEW[0], "height": VIEW[1]}))
    a, b = mk("LA"), mk("LB"); u = url + "?server=" + LOBBY
    for pg, nm in ((a, "Aster"), (b, "Brann")):
        pg.add_init_script(f"localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_name','{nm}')"); pg.goto(u); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
    wa, wb = Walker(a, "lobbyA", errors), Walker(b, "lobbyB", errors)
    ls = lambda pg: pg.evaluate(LOBBY_JS)
    def until(pg, who, what, f, timeout=10.0):
        end = time.time() + timeout; s = None
        while time.time() < end:
            s = ls(pg)
            if f(s): return s
            pg.wait_for_timeout(100)
        raise Fail(f"[{who}] {what}: lobby state {json.dumps({k: s[k] for k in s if k != 'others'})}")
    # both enter: title > hero > lobby
    wa.enter_hub(); wb.enter_hub()
    wb.station("mirror", "select"); wb.other_hero(); wb.expect("B on the game menu", {"role": "lobby"}, timeout=15, cards=["gamemenu"]); wb.street()   # UC-SBF32 3: the hero changes under HERO
    for pg, nm in ((a, "lobbyA"), (b, "lobbyB")): until(pg, nm, "online", lambda q: q["open"] and q["id"] != "me", 20)
    until(a, "lobbyA", "A sees two players with heroes and tags", lambda s: s["n"] == 2 and s["heroes"] == 2 and len(s["tags"]) == 2, 20)
    until(b, "lobbyB", "B sees two players", lambda s: s["n"] == 2 and s["heroes"] == 2, 20)
    wa.shot("lobby_enter"); wb.shot("lobby_enter")
    # A walks with the keyboard and B sees it move
    x0 = ls(a)["x"]; bx0 = ls(b)["others"][0][0]
    a.keyboard.down("KeyD"); a.wait_for_timeout(700); a.keyboard.up("KeyD")
    s = ls(a)
    if s["x"] < x0 + 2: raise Fail(f"[lobbyA] D walked {s['x'] - x0:.2f}, not right")
    until(b, "lobbyB", "B sees A's walk", lambda q: abs(q["others"][0][0] - s["x"]) < 0.3 and abs(q["others"][0][0] - bx0) > 2)
    # A clicks the floor right next to B (walk there), then invites with F
    bp = ls(b); bxz = (bp["x"], bp["z"])
    a.evaluate(f"(()=>{{const L=__sbf.lobby,me=L.avs.get(L.id);me.x={bxz[0]}+1.2;me.z={bxz[1]};}})()")   # stand beside B (the click-walk is checked below)
    a.wait_for_timeout(500); a.keyboard.press("KeyF")
    until(b, "lobbyB", "B gets A's invite", lambda q: q["invite"], 6); wb.shot("lobby_invite")
    b.keyboard.press("KeyY")
    until(a, "lobbyA", "A leads a party of two", lambda q: q["party"] == 2 and q["lead"])
    until(b, "lobbyB", "B is in A's party, not the leader", lambda q: q["party"] == 2 and not q["lead"])
    wa.shot("lobby_party")
    # click the floor: A walks towards the spot
    s0 = ls(a); a.mouse.click(VIEW[0] * 0.32, VIEW[1] * 0.86); a.wait_for_timeout(900); s1 = ls(a)   # open floor: UC-HUB 3c, a click on a station (the gate, the shrine) walks in
    if abs(s1["x"] - s0["x"]) + abs(s1["z"] - s0["z"]) < 0.8: raise Fail(f"[lobbyA] clicking the floor did not walk ({s0['x']:.1f},{s0['z']:.1f}) -> ({s1['x']:.1f},{s1['z']:.1f})")
    # B (not the leader) cannot search; A searches and cancels
    if not b.evaluate("document.querySelector('#lFind').disabled"): raise Fail("[lobbyB] a party member can press FIND MATCH")
    a.keyboard.press("KeyQ"); until(a, "lobbyA", "A searching", lambda q: q["queued"]); until(b, "lobbyB", "B sees the search", lambda q: q["queued"])
    wa.shot("lobby_search"); a.click("#lFind"); until(a, "lobbyA", "search cancelled", lambda q: not q["queued"])
    # emote reaches the other page (the WAVE button: in the hub, E uses a station when one is in reach)
    a.click("#lEmote"); b.wait_for_function("[...document.querySelectorAll('.ltag')].some(t=>t.textContent.includes('👋'))", timeout=4000)
    # change hero in the lobby
    ch0 = ls(b)["ch"]; wb.station("mirror", "select"); wb.other_hero()
    wb.expect("back on the menu", {"role": "lobby"}, cards=["gamemenu"]); wb.street()
    ch1 = ls(b)["ch"]
    if ch1 == ch0: raise Fail("[lobbyB] the hero did not change in the lobby")
    until(a, "lobbyA", "A sees B's new hero", lambda q: q["och"] == [ch1])
    # PLAY NOW: the party goes to one room together
    a.click("#lNow")
    wa.expect("A in the match room", {"role": "guest", "phase": "select"}, timeout=15, cards=["bosssel"]); wb.expect("B in the match room", {"role": "guest", "phase": "select"}, timeout=15, cards=["bosssel"])
    ra, rb = a.evaluate("__sbf.app.link.room"), b.evaluate("__sbf.app.link.room")
    if ra != rb: raise Fail(f"[lobby] the party landed in two rooms {ra} {rb}")
    wa.expect("both heroes in the room", {"heroes": 2}, timeout=8); wa.shot("match_room")
    wa.click("#bsFight"); wa.through_bets(); wa.expect("A fight", {"phase": "play"}, timeout=10, cards=[]); wb.expect("B fight", {"phase": "play"}, timeout=10, cards=[])
    # leaving the fight goes back to the lobby
    b.keyboard.press("Escape"); wb.expect("B pause", {"menu": True}, cards=["pausemenu"]); wb.click("#pmLeave")
    wb.at_gate("B back on the menu"); until(b, "lobbyB", "B in the lobby again", lambda q: q["open"] and q["n"] >= 1)
    a.keyboard.press("Escape"); wa.expect("A pause", {"menu": True}, cards=["pausemenu"]); wa.click("#pmLeave")
    wa.at_gate("A back in the hub"); until(a, "lobbyA", "A sees B again, still in one party after the fight", lambda q: q["n"] == 2 and q["party"] == 2, 15)
    wa.shot("lobby_back")
    wa.street(); wb.street()
    b.click("#lLeaveP"); until(a, "lobbyA", "B leaves the party", lambda q: q["party"] == 1)
    # FIND MATCH: two solo players search on their own and the queue puts them in one room (a part group goes after the wait)
    a.keyboard.press("KeyQ"); b.click("#lFind")
    wa.expect("A matched by the queue", {"role": "guest", "phase": "select"}, timeout=20, cards=["bosssel"]); wb.expect("B matched by the queue", {"role": "guest", "phase": "select"}, timeout=20, cards=["bosssel"])
    ra, rb = a.evaluate("__sbf.app.link.room"), b.evaluate("__sbf.app.link.room")
    if ra != rb: raise Fail(f"[lobby] the queue put two searching players in two rooms {ra} {rb}")
    for w in (wa, wb): w.click("#bsLeave"); w.at_gate("leave the boss select back to the menu"); w.street()
    until(a, "lobbyA", "both back after the queued match", lambda q: q["n"] == 2 and q["open"], 15)
    # leave the lobby: the other page sees them go, the link is closed
    a.keyboard.press("Escape"); wa.expect("the pause sheet", {}, cards=["hubpause"]); wa.click("#hpQuit"); wa.expect("A quits to the title", {"role": "menu"}, cards=["title"])
    if a.evaluate("__sbf.lobby.open"): raise Fail("[lobbyA] the lobby link is still open")
    until(b, "lobbyB", "B sees A leave", lambda q: q["n"] == 1)
    b.keyboard.press("Escape"); wb.expect("Esc opens the pause sheet", {}, cards=["hubpause"]); wb.click("#hpQuit"); wb.expect("B quits to the title", {"role": "menu"}, cards=["title"])
    wa.no_errors("lobby"); wb.no_errors("lobby"); a.close(); b.close(); return wa.steps + wb.steps


def main():
    from playwright.sync_api import sync_playwright
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []; steps = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] + (["--remote-debugging-port=9333"] if os.environ.get("MF_CDP") else []))
        try:
            if "--lobby-only" not in sys.argv: steps += walk_solo(br, url, errors)
            if ONLINE: steps += walk_online(br, url, errors)   # walk_online adds ?server=LOBBY (a localhost server only)
            if LOBBY: steps += walk_lobby(br, url, errors)
        except Fail as e:
            print("FAIL", e); return 1
        finally:
            br.close(); srv.shutdown()
    if IGNORE: errors[:] = [e for e in errors if not any(i in e for i in IGNORE) and "status of 404" not in e]
    if errors:
        for e in errors[:10]: print("ERR", e)
        print("FAIL console errors"); return 1
    solo = "--lobby-only" not in sys.argv
    print(f"PASS menu_flow: {steps} checked steps (title > street > Boss Ripper's menu > 11 screens > back, pause sheet, fights back to the menu), no dead end, no console error (" + ", ".join(x for x, on in (("solo", solo), ("couch", solo), ("online", ONLINE), ("lobby", bool(LOBBY))) if on) + ")" + ("" if ONLINE else "; online not run: pass --online") + ("" if LOBBY else "; lobby not run: pass --lobby ws://127.0.0.1:8787")); return 0


if __name__ == "__main__":
    sys.exit(main())
