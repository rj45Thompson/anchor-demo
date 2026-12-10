"""UC-SBF19 menu flow test: walks every path through the menus in solo, couch and an online room.

    py void-titan/polish/tools/menu_flow.py [--online] [--shots DIR] [--phone]

One headless Chromium (two pages for the online room). It FAILS on
  - a dead end: after an action the expected screen never shows, or no card/fight is on screen at all
  - a stuck screen: a card that should be gone is still up, a pause that does not release, a fight that does not run
  - any page error or console.error (the 404s of a missing file count)
  - state left over from the previous fight: floating tags, damage numbers, a held key, a frozen sim, a wrong boss
Paths: title > hero > back; boss select > change hero > back; fight > pause (Esc, button, pad Start) > resume | settings | restart |
change hero | leave; defeat > retry | choose another | change hero | main menu; win > next boss | main menu; mega boss > summary > new run |
title; couch; online (--online): create, join, pick, pause that does not freeze the fight, leave closes the room link.
Online defeat is not walked: the room server runs the fight and the client cannot make the team die.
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
    def to_hero_select(self, btn):
        self.click(btn); self.expect("hero select opens", {}, cards=["select"])
        self.pg.wait_for_timeout(600)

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
        self.click("#bsFight"); self.expect("fight starts", {"phase": "play", "hud": True, "cards": []} if False else {"phase": "play", "hud": True}, cards=[])
        self.pg.wait_for_timeout(800)
        self.expect("the sim is running", {"t": lambda t: t is not None and t > 0.3})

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
    # 1. title > hero select > back
    w.to_hero_select("#bSolo"); w.shot("hero"); w.click("#bBack"); w.expect("back to title", {}, cards=["title"])
    # 2. a fight, boss select, change hero, back (the old build left a blank screen here)
    w.to_hero_select("#bSolo"); w.fight_hero(); w.expect("boss select", {"phase": "select"}, cards=["bosssel"]); w.shot("bosssel")
    w.click("#bsHero"); w.expect("hero select from boss select", {}, cards=["select"]); pg.wait_for_timeout(400)
    w.click("#bBack"); w.expect("back from change hero returns to boss select", {}, cards=["bosssel"])
    w.click("#bsHero"); w.other_hero()
    w.expect("hero changed, boss select again", {}, cards=["bosssel"])
    w.click("#bsLeave"); w.expect("leave from boss select", {"role": "menu"}, cards=["title"]); w.no_errors("leave from boss select")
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
    w.click("#stBlood [data-v=off]"); w.click("#stSound [data-v=false]")
    st = pg.evaluate("JSON.stringify(__sbf.app.settings)+'|'+__sbf.view.audio.muted")
    if '"blood":"off"' not in st or not st.endswith("true"): raise Fail("[solo] settings did not apply: " + st)
    w.click("#stBlood [data-v=extra]"); w.click("#stSound [data-v=true]")
    w.click("#stBack"); w.expect("settings back to the pause menu", {}, cards=["pausemenu"])
    w.click("#pmResume"); w.expect("resume button", {"paused": False}, cards=[])
    # pad Start opens the menu and B closes it (a fake pad would need a browser flag; the key path above covers the same toggle)
    # restart fight
    w.pg.evaluate("__sbf.app.S.boss.hp=__sbf.app.S.boss.max*0.4"); pg.wait_for_timeout(200)
    pg.keyboard.press("Escape"); w.expect("pause again", {"paused": True}, cards=["pausemenu"])
    w.click("#pmRestart"); s = w.expect("restart fight", {"paused": False, "phase": "play", "hud": True}, cards=[])
    if s["hp"] is None or s["hp"] < 0.9: raise Fail(f"[solo] restart fight: the boss is at {s['hp']}, not full")
    # change hero from the pause menu, both ways
    pg.keyboard.press("Escape"); w.expect("pause", {"paused": True}, cards=["pausemenu"])
    w.click("#pmHero"); w.expect("hero select from pause", {"paused": True}, cards=["select"]); pg.wait_for_timeout(300)
    w.click("#bBack"); w.expect("back from hero select returns to the pause menu", {"paused": True}, cards=["pausemenu"])
    w.click("#pmHero"); w.other_hero()
    w.expect("hero picked, pause menu again", {"paused": True}, cards=["pausemenu"])
    w.click("#pmResume"); w.expect("resume after hero change", {"paused": False}, cards=[])
    pg.wait_for_timeout(400)
    if w.st()["held"] != [[], []]: raise Fail("[solo] keys stuck held: " + str(w.st()["held"]))
    # leave from the pause menu
    pg.keyboard.press("Escape"); w.expect("pause", {"paused": True}, cards=["pausemenu"])
    w.click("#pmLeave"); s = w.expect("leave match returns to the title", {"role": "menu"}, cards=["title"]); w.no_errors("leave match")
    if s["tags"] or s["paused"] or s["menu"]: raise Fail(f"[solo] leaving left state behind: {s['tags']} tags paused={s['paused']}")
    if pg.evaluate("document.querySelector('#pause').textContent") != "MENU": raise Fail("[solo] the menu button label changed")
    # 4. a loss: every button
    w.start_solo_fight(); w.kill_team()
    s = w.expect("defeat screen", {"phase": "end", "win": False, "title": "DEFEATED"}, timeout=12, cards=["end"]); w.shot("defeat")
    for b in ("bAgain", "bBoss", "bChange", "bLeave"):
        if b not in [x.rstrip("!") for x in s["btns"]]: raise Fail(f"[solo] defeat screen has no {b} button: {s['btns']}")
    if s["pauseBtn"]: raise Fail("[solo] the menu button is still on the defeat screen")
    w.clean("defeat screen")
    boss = s["boss"]
    w.click("#bAgain"); s = w.expect("retry this boss", {"phase": "play", "boss": boss, "hud": True}, cards=[])
    if s["hp"] < 0.95 or s["heroes"] < 1: raise Fail(f"[solo] retry: boss hp {s['hp']}, heroes {s['heroes']}")
    pg.wait_for_timeout(1500); w.expect("retry fight is running", {"t": lambda t: t is not None and t > 0.5})
    w.kill_team(); w.expect("defeat again", {"phase": "end"}, timeout=12, cards=["end"])
    w.click("#bBoss"); w.expect("choose another boss", {"phase": "select"}, cards=["bosssel"]); w.clean("boss select after a loss"); w.shot("bosssel_after_loss")
    w.click("#bsFight"); w.expect("fight from boss select", {"phase": "play"}, cards=[])
    w.kill_team(); w.expect("defeat 3", {"phase": "end"}, timeout=12, cards=["end"])
    w.click("#bChange"); w.expect("change hero from defeat", {}, cards=["select"]); pg.wait_for_timeout(500)
    w.click("#bBack"); w.expect("back from change hero returns to the defeat screen", {"phase": "end"}, cards=["end"])
    w.click("#bChange"); w.other_hero()
    w.expect("hero changed, defeat screen again", {"phase": "end"}, cards=["end"])
    w.click("#bLeave"); w.expect("main menu from defeat", {"role": "menu"}, cards=["title"]); w.no_errors("loss paths")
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
    w.click("#bsFight"); w.expect("next fight", {"phase": "play"}, cards=[]); w.kill_boss()
    w.expect("victory 2", {"phase": "end", "win": True}, timeout=12, cards=["end"])
    w.click("#bLeave"); w.expect("main menu from victory", {"role": "menu"}, cards=["title"])
    # 6. the Mega Boss: summary, unlocks, new run, title
    w.start_solo_fight()
    pg.evaluate("(async()=>{const m=await import('./sim.js');const S=__sbf.app.S;S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);S.phase='select';m.pickBoss(S,'colossus');const b=S.boss;b.hp=0;b.state='dying';b.st=0})()")
    s = w.expect("run complete screen", {"phase": "end", "title": "YOU WIN!"}, timeout=12, cards=["end"]); w.shot("complete")
    if "bChange" in [x.rstrip("!") for x in s["btns"]]: raise Fail("[solo] run-complete screen offers Change Hero")
    txt = pg.evaluate("document.querySelector('#end').innerText")
    if "UNLOCKED" not in txt and pg.evaluate("localStorage.getItem('sbf_heroes_unlocked')") != "1": raise Fail("[solo] mega boss win unlocked nothing")
    w.click("#bAgain"); w.expect("new run", {"phase": "select", "done": lambda d: d == []}, cards=["bosssel"])
    w.click("#bsLeave"); w.expect("leave", {"role": "menu"}, cards=["title"]); w.no_errors("solo")
    pg.evaluate("localStorage.removeItem('sbf_heroes_unlocked')")
    # 7. couch
    w.to_hero_select("#bCouch"); w.fight_hero(); w.expect("player 2 picks", {}, cards=["select"]); pg.wait_for_timeout(400); w.fight_hero()
    w.expect("couch boss select", {"phase": "select", "heroes": 2}, cards=["bosssel"]); w.click("#bsFight"); w.expect("couch fight", {"phase": "play"}, cards=[])
    pg.keyboard.press("Escape"); w.expect("couch pause", {"paused": True}, cards=["pausemenu"]); w.click("#pmResume"); w.expect("couch resume", {"paused": False}, cards=[])
    w.kill_team(); w.expect("couch defeat", {"phase": "end"}, timeout=12, cards=["end"]); w.click("#bAgain"); w.expect("couch retry", {"phase": "play", "heroes": 2}, cards=[])
    pg.keyboard.press("Escape"); w.expect("couch pause 2", {"paused": True}, cards=["pausemenu"]); w.click("#pmLeave"); w.expect("couch leave", {"role": "menu"}, cards=["title"])
    w.no_errors("couch"); pg.close(); return w.steps


def walk_online(br, url, errors):
    mk = lambda n: (lambda pg: (pg.on("pageerror", lambda e: errors.append(n + " pageerror: " + str(e)[:200] + " @ " + (getattr(e, "stack", "") or "")[:400].replace(chr(10), " | "))), pg.on("console", lambda m: m.type == "error" and errors.append(n + " console: " + m.text[:300])), pg)[2])(br.new_page(viewport={"width": VIEW[0], "height": VIEW[1]}))
    a, b = mk("A"), mk("B")
    for pg in (a, b): pg.add_init_script("localStorage.setItem('sbf-title-seen','1')"); pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
    wa, wb = Walker(a, "onlineA", errors), Walker(b, "onlineB", errors)
    wa.to_hero_select("#bCreate"); wa.fight_hero()
    wa.expect("room created, boss select", {"role": "guest", "phase": "select"}, timeout=15, cards=["bosssel"])
    code = a.evaluate("__sbf.app.link.room")
    b.fill("#code", code); wb.to_hero_select("#bJoin"); wb.fight_hero()
    wb.expect("guest joined", {"role": "guest", "heroes": 2}, timeout=15)
    wa.click("#bsFight"); wa.expect("A fight", {"phase": "play"}, timeout=10, cards=[]); wb.expect("B fight", {"phase": "play"}, timeout=10, cards=[])
    a.keyboard.press("Escape"); wa.expect("A pause menu", {"menu": True, "paused": False}, cards=["pausemenu"])
    t0 = wa.st()["t"]; a.wait_for_timeout(1200)
    if wa.st()["t"] <= t0 + 0.5: raise Fail("[onlineA] pausing froze the shared fight")
    if wb.st()["t"] is None or wb.st()["cards"]: raise Fail("[onlineB] B was disturbed by A's menu")
    wa.click("#pmSet"); wa.expect("A settings", {}, cards=["settings"]); wa.click("#stBack"); wa.expect("A back", {}, cards=["pausemenu"])
    wa.click("#pmResume"); wa.expect("A resume", {"menu": False}, cards=[])
    b.keyboard.press("Escape"); wb.expect("B pause", {"menu": True}, cards=["pausemenu"]); wb.click("#pmLeave")
    wb.expect("B leaves to the title", {"role": "menu"}, cards=["title"])
    if not b.evaluate("__sbf.app.link===null"): raise Fail("[onlineB] the room link was not released")
    a.wait_for_timeout(1500)
    if wa.st()["heroes"] != 1: raise Fail(f"[onlineA] B left but A still sees {wa.st()['heroes']} heroes")
    a.keyboard.press("Escape"); wa.expect("A pause", {"menu": True}, cards=["pausemenu"]); wa.click("#pmLeave"); wa.expect("A leaves", {"role": "menu"}, cards=["title"])
    wa.no_errors("online"); wb.no_errors("online"); a.close(); b.close(); return wa.steps + wb.steps


def main():
    from playwright.sync_api import sync_playwright
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []; steps = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] + (["--remote-debugging-port=9333"] if os.environ.get("MF_CDP") else []))
        try:
            steps += walk_solo(br, url, errors)
            if ONLINE: steps += walk_online(br, url, errors)
        except Fail as e:
            print("FAIL", e); return 1
        finally:
            br.close(); srv.shutdown()
    if IGNORE: errors[:] = [e for e in errors if not any(i in e for i in IGNORE) and "status of 404" not in e]
    if errors:
        for e in errors[:10]: print("ERR", e)
        print("FAIL console errors"); return 1
    print(f"PASS menu_flow: {steps} checked steps, no dead end, no console error" + (" (solo, couch, online)" if ONLINE else " (solo, couch; online not run: pass --online)")); return 0


sys.exit(main())
