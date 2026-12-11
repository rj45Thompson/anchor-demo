"""UC-SBF23 menu chain test: walks every chain of screens and samples WHICH screens are visible on EVERY animation frame during each transition.

    py void-titan/polish/tools/menu_chain.py [--phone] [--online] [--lobby wss://sbf-rooms.tami-play.workers.dev] [--runs N] [--throttle K] [--root DIR] [--shots DIR]

menu_flow.py asks "did the expected screen arrive"; this asks "was anything ELSE on screen on the way". A requestAnimationFrame recorder in the page
(installed before the game loads) lists the visible cards (+ the fight HUD, + the loading card) once per frame. A transition is one action plus its settle time.
Each one must read as  [from, to]  (or [to]), optionally with the loading card between.  It FAILS on
  - FLASH:   a frame where a screen that is neither the from nor the to screen is up (a title flashing between hero select and a room, the fight HUD between two cards, blank)
  - OVERLAP: two screens up at once that are not one transition's own ghost fade
  - FLICKER: the target lands and then something else shows (or the from screen comes back)
A flash is listed with its frame times, so the cause (which show() call, which await) can be read off.  --runs N repeats the whole walk in fresh pages (a race is intermittent),
--throttle K slows the CPU K times (a slow phone makes late loads and awaits land in the middle of a transition).  --root DIR serves another checkout (the before/after proof).
Chains: title, hero select, boss select, the bets card (pit-bets: before every fight, NO BET or PLACE BETS), shop, fight, pause, settings, defeat, victory, mega-boss summary, credits, profile, mods, couch, and with --online / --lobby the room and the lobby.
There is no move-list screen in this game.
"""
import sys, os, time, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow as mf
from menu_flow import Walker, Fail, VIEW, serve

ARG = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
RUNS = int(ARG("--runs", "1")); THROTTLE = float(ARG("--throttle", "0")); ROOT = ARG("--root")
SETTLE_MS = 550   # a late second swap lands within this after the target shows

REC_JS = """(()=>{const R=window.__rec={on:false,f:[],t0:0};
 const sample=()=>{const ids=[];for(const c of document.querySelectorAll('.card')){if(c.hidden||c.id==='rot'||c.classList.contains('ghost'))continue;const cs=getComputedStyle(c);if(cs.display==='none'||cs.visibility==='hidden')continue;ids.push(c.id||'?')}
  const h=document.querySelector('#hud');if(h&&!h.hidden)ids.push('hud');const l=document.querySelector('#load');if(l&&getComputedStyle(l).display!=='none')ids.push('load');return ids.sort()};
 R.sample=sample;
 R.start=()=>{R.f=[];R.t0=performance.now();R.on=true;R.f.push([0,sample()])};
 R.stop=()=>{R.on=false;return R.f};
 const loop=t=>{requestAnimationFrame(loop);if(R.on&&R.f.length<5000)R.f.push([Math.round(t-R.t0),sample()])};requestAnimationFrame(loop)})()"""


class Chain(Walker):
    def __init__(self, pg, name, errors, flashes):
        super().__init__(pg, name, errors); self.flashes = flashes; self.n = 0

    def step(self, name, action, cards, want=None, timeout=10.0):
        pg = self.pg; self.n += 1
        pg.evaluate("__rec.start()")
        action()
        w = dict(want or {})
        end = time.time() + timeout; s = None
        while time.time() < end:
            s = self.st()
            if sorted(s["cards"]) == sorted(cards) and all(self._ok(s.get(k), v) for k, v in w.items()): break
            pg.wait_for_timeout(50)
        else:
            raise Fail(f"[{self.name}] {name}: wanted cards {cards} {w}, got {json.dumps({k: s[k] for k in ('cards', 'hud', 'phase', 'role', 'paused', 'menu')})}")
        pg.wait_for_timeout(SETTLE_MS)
        self.judge(name, pg.evaluate("__rec.stop()"))
        return s

    def judge(self, name, frames):
        # frames: [[ms, ids]]. The loading card is allowed between screens; a frame with nothing up is BLANK.
        seq = []   # [token, first ms, last ms, frame count]
        for ms, ids in frames:
            raw = tuple(sorted(ids)); t = tuple(i for i in raw if i != "loadcard")
            t = ("LOADING",) if "loadcard" in raw and not t else t if t else ("BLANK",)
            if seq and seq[-1][0] == t: seq[-1][2] = ms; seq[-1][3] += 1
            else: seq.append([t, ms, ms, 1])
        core = []
        for q in seq:
            if q[0] != ("LOADING",) and (not core or core[-1] != q[0]): core.append(q[0])
        F, T = core[0], core[-1]
        if core == [T] or core == [F, T]: return
        kinds = set()
        for t in core[1:-1]:
            if t == ("BLANK",): kinds.add("BLANK")
            elif set(t) & (set(F) - set(T)) and set(t) & (set(T) - set(F)): kinds.add("OVERLAP")
            elif t == F or t == T: kinds.add("FLICKER")
            else: kinds.add("FLASH")
        if not kinds: kinds.add("FLICKER")
        line = " > ".join(f"{'+'.join(q[0])}[{q[1]}-{q[2]}ms,{q[3]}f]" for q in seq)
        self.flashes.append((self.name, self.n, name, sorted(kinds), line))
        print(f"  FLASH {self.name} #{self.n} {name}: {'/'.join(sorted(kinds))}  {line}", flush=True)


def new_page(br, errors, tag, flashes, view=VIEW):
    pg = br.new_page(viewport={"width": view[0], "height": view[1]})
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')"); pg.add_init_script(REC_JS)
    pg.on("pageerror", lambda e: errors.append(f"{tag} pageerror: " + str(e)[:300]))
    pg.on("console", lambda m: m.type == "error" and errors.append(f"{tag} console: " + m.text[:300]))
    pg.on("response", lambda r: r.status >= 400 and errors.append(f"{tag} HTTP {r.status} {r.url}"))
    if THROTTLE: pg.context.new_cdp_session(pg).send("Emulation.setCPUThrottlingRate", {"rate": THROTTLE})
    return pg, Chain(pg, tag, errors, flashes)


def boot(pg, url):
    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(800)


def solo(br, url, errors, flashes):
    pg, w = new_page(br, errors, "solo", flashes); boot(pg, url); S = w.step; c = w.click
    esc = lambda: pg.keyboard.press("Escape")
    def fight(name, trigger, want, phase="select", place=False, wait=0):
        """pit-bets: every fight opens on the bets card, so one fight start is two transitions: [trigger > bets] then [bets > fight] (NO BET, or PLACE BETS with a stake)"""
        a, b = name.split(">")
        S(a + ">bets", lambda: c(trigger), ["bets"], {"phase": phase}); pg.wait_for_timeout(500)
        if place: c("#bpRows [data-t=win] [data-a=plus]"); pg.wait_for_timeout(100)
        S("bets>" + b + (" (placed)" if place else " (no bet)"), lambda: c("#bpGo" if place else "#bpSkip"), [], want)
        if wait: pg.wait_for_timeout(wait)
    def to_boss():
        S("title>hero select", lambda: c("#bSolo"), ["select"]); S("hero select>boss select", lambda: c("#bFight"), ["bosssel"], {"phase": "select"})
    def to_fight():
        to_boss(); fight("boss select>fight", "#bsFight", {"phase": "play", "hud": True})
        pg.wait_for_timeout(600)
    S("title>hero select", lambda: c("#bSolo"), ["select"]); pg.wait_for_timeout(600)
    S("hero select>title (back)", lambda: c("#bBack"), ["title"])
    S("title>hero select", lambda: c("#bSolo"), ["select"]); pg.wait_for_timeout(400)
    S("hero select>boss select", lambda: c("#bFight"), ["bosssel"], {"phase": "select"}); pg.wait_for_timeout(600)
    S("boss select>change hero", lambda: c("#bsHero"), ["select"]); pg.wait_for_timeout(400)
    S("change hero>boss select (back)", lambda: c("#bBack"), ["bosssel"])
    S("boss select>change hero again", lambda: c("#bsHero"), ["select"]); pg.wait_for_timeout(300)
    S("change hero>boss select (FIGHT)", lambda: c("#bFight"), ["bosssel"])
    S("boss select>shop", lambda: c("#bShop"), ["bosssel", "shop"]); pg.wait_for_timeout(500)
    S("shop>boss select (done)", lambda: c("#shop [data-close]"), ["bosssel"])
    fight("boss select>fight", "#bsFight", {"phase": "play", "hud": True}, place=True, wait=700)
    S("fight>pause", esc, ["pausemenu"], {"paused": True})
    S("pause>settings", lambda: c("#pmSet"), ["settings"])
    S("settings>pause", lambda: c("#stBack"), ["pausemenu"])
    S("pause>fight (resume)", lambda: c("#pmResume"), [], {"paused": False})
    S("fight>pause (button)", lambda: c("#pause"), ["pausemenu"])
    S("pause>fight (Esc)", esc, [], {"paused": False})
    S("fight>pause", esc, ["pausemenu"])
    S("pause>change hero", lambda: c("#pmHero"), ["select"]); pg.wait_for_timeout(400)
    S("change hero>pause (back)", lambda: c("#bBack"), ["pausemenu"])
    S("pause>change hero", lambda: c("#pmHero"), ["select"]); pg.wait_for_timeout(300)
    S("change hero>pause (FIGHT)", lambda: c("#bFight"), ["pausemenu"])
    fight("pause>restart fight", "#pmRestart", {"phase": "play", "hud": True}, phase="play", wait=500)
    S("fight>pause", esc, ["pausemenu"])
    S("pause>title (leave)", lambda: c("#pmLeave"), ["title"], {"role": "menu"})
    # a loss
    to_fight(); S("fight>defeat", w.kill_team, ["end"], {"phase": "end", "title": "DEFEATED"}, 15)
    fight("defeat>retry fight", "#bAgain", {"phase": "play", "hud": True}, phase="end", place=True, wait=700)
    S("fight>defeat", w.kill_team, ["end"], {"phase": "end"}, 15)
    S("defeat>boss select", lambda: c("#bBoss"), ["bosssel"]); pg.wait_for_timeout(400)
    fight("boss select>fight", "#bsFight", {"phase": "play"}, wait=600)
    S("fight>defeat", w.kill_team, ["end"], {"phase": "end"}, 15)
    S("defeat>change hero", lambda: c("#bChange"), ["select"]); pg.wait_for_timeout(400)
    S("change hero>defeat (back)", lambda: c("#bBack"), ["end"])
    S("defeat>change hero", lambda: c("#bChange"), ["select"]); pg.wait_for_timeout(300)
    S("change hero>defeat (FIGHT)", lambda: c("#bFight"), ["end"])
    S("defeat>title (main menu)", lambda: c("#bLeave"), ["title"], {"role": "menu"})
    # a win
    to_fight(); S("fight>victory", w.kill_boss, ["end"], {"phase": "end", "win": True}, 15)
    S("victory>boss select", lambda: c("#bAgain"), ["bosssel"]); pg.wait_for_timeout(400)
    fight("boss select>fight", "#bsFight", {"phase": "play"}, wait=600)
    S("fight>victory", w.kill_boss, ["end"], {"phase": "end", "win": True}, 15)
    S("victory>title (main menu)", lambda: c("#bLeave"), ["title"], {"role": "menu"})
    # the mega boss summary
    to_fight()
    S("fight>run complete", lambda: pg.evaluate("(async()=>{const m=await import('./sim.js');const S=__sbf.app.S;S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);S.phase='select';m.pickBoss(S,'colossus');const b=S.boss;b.hp=0;b.state='dying';b.st=0})()"),
      ["end"], {"phase": "end", "title": "YOU WIN!"}, 15)
    S("run complete>boss select (new run)", lambda: c("#bAgain"), ["bosssel"])
    S("boss select>title (leave)", lambda: c("#bsLeave"), ["title"], {"role": "menu"})
    pg.evaluate("window.__sbf.save.data.unlocks.heroes=false;window.__sbf.save.save('test: relock')")
    # credits, profile
    S("title>credits", lambda: c("#bCredits"), ["credits"]); pg.wait_for_timeout(500); S("credits>title (back)", lambda: c("#bCrBack"), ["title"])
    S("title>credits", lambda: c("#bCredits"), ["credits"]); S("credits>title (Esc)", esc, ["title"])
    S("title>profile", lambda: c("#bProfile"), ["profile"]); S("profile>title (back)", lambda: c("#bPrBack"), ["title"])
    S("title>profile", lambda: c("#bProfile"), ["profile"]); S("profile>title (Esc)", esc, ["title"])
    # mods
    S("title>mods", lambda: c("#bMods"), ["mods"]); pg.wait_for_timeout(500); S("mods>title (back)", lambda: c("#mBack"), ["title"])
    S("title>mods", lambda: c("#bMods"), ["mods"]); pg.wait_for_timeout(500)
    pg.click("#modList .mrow[data-src=ex]", timeout=4000); pg.wait_for_timeout(300)
    S("mods>hero select (play solo)", lambda: c("#mSolo"), ["select"]); pg.wait_for_timeout(400)
    S("hero select>boss select (mod)", lambda: c("#bFight"), ["bosssel"]); S("boss select>title (leave)", lambda: c("#bsLeave"), ["title"], {"role": "menu"})
    # couch
    S("title>player 1 picks", lambda: c("#bCouch"), ["select"]); pg.wait_for_timeout(500)
    S("player 1>player 2 picks", lambda: c("#bFight"), ["select"]); pg.wait_for_timeout(500)
    S("player 2>boss select", lambda: c("#bFight"), ["bosssel"], {"heroes": 2})
    fight("boss select>couch fight", "#bsFight", {"phase": "play"}, wait=600)
    S("couch fight>pause", esc, ["pausemenu"]); S("pause>couch fight", lambda: c("#pmResume"), [])
    S("couch fight>defeat", w.kill_team, ["end"], {"phase": "end"}, 15)
    fight("defeat>couch retry", "#bAgain", {"phase": "play", "heroes": 2}, phase="end", wait=500)
    S("couch fight>pause", esc, ["pausemenu"]); S("pause>title (leave)", lambda: c("#pmLeave"), ["title"], {"role": "menu"})
    # team versus (versus.js): setup, fight, pause, results, rematch, leave
    S("title>versus setup", lambda: c("#bVersus"), ["vsset"]); pg.wait_for_timeout(500)
    S("versus setup>title (back)", lambda: c("#vsBack"), ["title"]); S("title>versus setup", lambda: c("#bVersus"), ["vsset"]); pg.wait_for_timeout(400)
    S("versus setup>versus fight", lambda: c("#vsGo"), [], {"phase": "play"}); pg.wait_for_timeout(700)
    S("versus fight>pause", esc, ["pausemenu"]); S("pause>versus fight", lambda: c("#pmResume"), [])
    S("versus fight>results", lambda: pg.evaluate("__sbf.app.S.heroes.forEach(h=>{if(h.team===1){h.stocks=0;h.out=true}})"), ["vres"], {"phase": "end"}, 15); pg.wait_for_timeout(500)
    S("results>versus rematch", lambda: c("#vrAgain"), [], {"phase": "play"}); pg.wait_for_timeout(500)
    S("versus rematch>results", lambda: pg.evaluate("__sbf.app.S.heroes.forEach(h=>{if(h.team===1){h.stocks=0;h.out=true}})"), ["vres"], {"phase": "end"}, 15); pg.wait_for_timeout(500)
    S("results>versus setup (change setup)", lambda: c("#vrSetup"), ["vsset"]); S("versus setup>title (back)", lambda: c("#vsBack"), ["title"])
    S("title>versus setup", lambda: c("#bVersus"), ["vsset"]); S("versus setup>versus fight", lambda: c("#vsGo"), [], {"phase": "play"}); pg.wait_for_timeout(500)
    S("versus fight>pause", esc, ["pausemenu"]); S("pause>title (leave)", lambda: c("#pmLeave"), ["title"], {"role": "menu"})
    w.no_errors("solo chains"); pg.close(); return w.n


def online(br, url, errors, flashes):
    pg, w = new_page(br, errors, "room", flashes); boot(pg, url); S = w.step; c = w.click; esc = lambda: pg.keyboard.press("Escape")
    S("title>hero select (create room)", lambda: c("#bCreate"), ["select"]); pg.wait_for_timeout(500)
    S("hero select>room boss select", lambda: c("#bFight"), ["bosssel"], {"role": "guest", "phase": "select"}, 20); pg.wait_for_timeout(500)
    S("room boss select>bets", lambda: c("#bsFight"), ["bets"], {"phase": "select"}); pg.wait_for_timeout(500)
    S("bets>room fight (no bet)", lambda: c("#bpSkip"), [], {"phase": "play"}, 15); pg.wait_for_timeout(800)
    S("room fight>pause", esc, ["pausemenu"]); S("pause>title (leave room)", lambda: c("#pmLeave"), ["title"], {"role": "menu"})
    S("title>hero select (create room)", lambda: c("#bCreate"), ["select"]); pg.wait_for_timeout(400)
    S("hero select>room boss select", lambda: c("#bFight"), ["bosssel"], {"role": "guest"}, 20)
    S("room boss select>title (leave)", lambda: c("#bsLeave"), ["title"], {"role": "menu"})
    pg.fill("#code", "ZZZZ")
    S("title>hero select (join a missing room)", lambda: c("#bJoin"), ["select"]); pg.wait_for_timeout(400)
    S("hero select>title (no such room)", lambda: c("#bFight"), ["title"], {"role": "menu"}, 20)
    # team versus in a room: the host opens the setup from the boss select, starts it, the room runs it, results, back to the room
    S("title>hero select (create room)", lambda: c("#bCreate"), ["select"]); pg.wait_for_timeout(400)
    S("hero select>room boss select", lambda: c("#bFight"), ["bosssel"], {"role": "guest"}, 20); pg.wait_for_timeout(500)
    S("room boss select>versus setup (host)", lambda: c("#bsVersus"), ["vsset"]); pg.wait_for_timeout(400)
    S("versus setup>room versus fight", lambda: c("#vsGo"), [], {"phase": "play"}, 15); pg.wait_for_timeout(800)
    S("room versus fight>pause", esc, ["pausemenu"]); S("pause>title (leave room)", lambda: c("#pmLeave"), ["title"], {"role": "menu"})
    w.no_errors("room chains"); pg.close(); return w.n


def lobby(br, url, errors, flashes, server):
    pg, w = new_page(br, errors, "lobby", flashes); boot(pg, url); S = w.step; c = w.click; esc = lambda: pg.keyboard.press("Escape")
    S("title>hero select (lobby)", lambda: c("#bLobby"), ["select"]); pg.wait_for_timeout(500)
    S("hero select>lobby", lambda: c("#bFight"), ["lobby"], {"role": "lobby"}, 20); pg.wait_for_timeout(800)
    S("lobby>hero select (change hero)", lambda: c("#lHero"), ["select"]); pg.wait_for_timeout(400)
    S("hero select>lobby (back)", lambda: c("#bBack"), ["lobby"]); pg.wait_for_timeout(500)
    S("lobby>match boss select (PLAY NOW)", lambda: c("#lNow"), ["bosssel"], {"role": "guest"}, 25); pg.wait_for_timeout(500)
    S("match boss select>lobby (leave)", lambda: c("#bsLeave"), ["lobby"], {"role": "lobby"}, 20); pg.wait_for_timeout(800)
    S("lobby>title (exit)", lambda: c("#lExit"), ["title"], {"role": "menu"})
    w.no_errors("lobby chains"); pg.close(); return w.n


def main():
    from playwright.sync_api import sync_playwright
    mf.ROOT = Path(ROOT) if ROOT else mf.ROOT
    srv = serve_root(mf.ROOT)
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors, flashes, steps = [], [], 0
    lobby_ws = ARG("--lobby")
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for r in range(RUNS):
                print(f"run {r + 1}/{RUNS} at {VIEW[0]}x{VIEW[1]}{' throttle x' + str(THROTTLE) if THROTTLE else ''}", flush=True)
                steps += solo(br, url, errors, flashes)
                if "--online" in sys.argv: steps += online(br, url + ("?server=" + lobby_ws if lobby_ws else ""), errors, flashes)   # a localhost stand-in server when --lobby is given, never the production one by accident
                if lobby_ws: steps += lobby(br, url, errors, flashes, lobby_ws)
        except Fail as e:
            print("FAIL (dead end or wrong state)", e); return 1
        finally:
            br.close(); srv.shutdown()
    if errors:
        for e in errors[:10]: print("ERR", e)
        print("FAIL console errors"); return 1
    if flashes:
        seen = {}
        for who, n, name, kinds, line in flashes: seen.setdefault((who, name), []).append((kinds, line))
        print(f"FAIL menu_chain: {len(flashes)} bad transition(s) in {steps} transitions over {RUNS} run(s); {len(seen)} distinct:")
        for (who, name), v in seen.items(): print(f"  {who} | {name}: {len(v)}x {'/'.join(v[0][0])}  e.g. {v[0][1]}")
        return 1
    print(f"PASS menu_chain: {steps} transitions over {RUNS} run(s) at {VIEW[0]}x{VIEW[1]}, every one [from > to] with nothing else on any frame")
    return 0


def serve_root(root):
    import functools, http.server, socketserver, threading
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


if __name__ == "__main__":
    sys.exit(main())
