"""Learn screens probe: the first-fight tutorial (fresh vs returning profile), the shield hint, the pause menu's move list, the training room.

    py void-titan/polish/tools/learn_probe.py [--shots DIR] [--phone]

One headless Chromium, one page at a time. Prints a PASS line per check and exits 1 on the first failure or any console error.
"""
import sys, threading, http.server, socketserver, functools, json
from pathlib import Path

GAME = Path(__file__).resolve().parents[2]; ROOT = GAME.parent
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
VIEW = (800, 400) if "--phone" in sys.argv else (1280, 640)
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
errors = []


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def fail(m): print("FAIL", m); sys.exit(1)
def ok(m): print("PASS", m)


def main():
    from playwright.sync_api import sync_playwright
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        ctx = br.new_context(viewport={"width": VIEW[0], "height": VIEW[1]})   # one context: localStorage survives a reload (the returning profile)
        ctx.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300]))
        pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
        pg.on("response", lambda r: r.status >= 400 and errors.append(f"HTTP {r.status} {r.url}"))
        def load():
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(600)
        def shot(tag, clip=None):
            if SHOTS: pg.screenshot(path=str(SHOTS / (tag + ".png")), clip=clip)
        def solo(btn="#bSolo"):
            pg.click(btn); pg.wait_for_timeout(500); pg.click("#bFight"); pg.wait_for_timeout(400)
        def start_fight():
            solo(); pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='select'"); pg.click("#bsFight")
            pg.wait_for_function("__sbf.app.S.phase==='play'&&__sbf.app.S.boss.state!=='intro'", timeout=20000); pg.wait_for_timeout(300)
        vis = lambda sel: pg.evaluate(f"(()=>{{const e=document.querySelector('{sel}');return !!e&&!e.hidden&&getComputedStyle(e).display!=='none'}})()")
        txt = lambda sel: pg.evaluate(f"document.querySelector('{sel}').textContent")
        tap = lambda k: (pg.evaluate(f"__sbf.press(0,'{k}',true)"), pg.wait_for_timeout(120), pg.evaluate(f"__sbf.press(0,'{k}',false)"), pg.wait_for_timeout(120))
        stored = lambda: pg.evaluate("localStorage.getItem('brp-learn')")

        # ---- tutorial: a fresh profile sees the prompts in order
        load(); start_fight()
        pg.wait_for_timeout(400)
        if not vis("#tutor"): fail("tutorial: a fresh profile shows no prompt")
        seen = []
        def step_is(head):
            pg.wait_for_function(f"document.querySelector('#tuH').textContent.replace('\\u2713 ','')==={json.dumps(head)}", timeout=5000)
        step_is("MOVE"); seen.append("MOVE"); shot("tut_1_move", {"x": 0, "y": 0, "width": VIEW[0], "height": VIEW[1] // 2})
        pg.evaluate("__sbf.press(0,'r',true)"); pg.wait_for_timeout(200); pg.evaluate("__sbf.press(0,'r',false)")
        for key, head in [("u", "JUMP"), ("d", "DROP"), ("a", "HIT THE BOSS"), ("s0", "USE A SPECIAL")]:
            step_is(head)
            seen.append(head)
            if head == "JUMP": shot("tut_2_jump", {"x": 0, "y": 0, "width": VIEW[0], "height": VIEW[1] // 2})
            tap(key)
        step_is("REVIVE A FRIEND"); seen.append("REVIVE")
        shot("tut_6_revive", {"x": 0, "y": 0, "width": VIEW[0], "height": VIEW[1] // 2})
        if not vis("#tutor"): fail("tutorial: hidden before the last prompt was done")
        ok("tutorial shows move, jump, drop, hit, special, revive in order on a fresh profile")
        # it never blocks: the fight ticks and keys still work while it is up
        t0 = pg.evaluate("__sbf.app.S.t"); pg.wait_for_timeout(500)
        if pg.evaluate("__sbf.app.S.t") <= t0: fail("tutorial: the fight stopped while a prompt was up")
        if pg.evaluate("getComputedStyle(document.querySelector('#tutor')).pointerEvents") != "none": fail("tutorial: the prompt takes the pointer")
        ok("the prompt does not block play (sim runs, pointer-events none)")
        # leaving with it up counts as seen; a returning profile sees nothing
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300); pg.click("#pmLeave"); pg.wait_for_timeout(500)
        if '"tut":1' not in (stored() or ""): fail("tutorial: not stored after the fight: " + str(stored()))
        start_fight(); pg.wait_for_timeout(600)
        if vis("#tutor"): fail("tutorial: a returning profile sees the prompts again")
        ok("a returning profile (stored brp-learn) sees no tutorial")

        # ---- the move list (UC-SBF32 3: in the fight's settings card, opened from the pause menu's SETTINGS)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300); pg.click("#pmSet"); pg.wait_for_timeout(300)
        if not vis("#pmMoves"): fail("the fight's settings have no MOVE LIST button")
        pg.click("#pmMoves"); pg.wait_for_timeout(500)
        if not vis("#movelist"): fail("move list did not open")
        body = txt("#mlBody")
        for w in ("LIGHT", "MEDIUM", "HEAVY", "COMBO", "DROP", "REVIVE", "double jump"):
            if w not in body: fail("move list lacks " + w)
        hero = pg.evaluate("__sbf.ROSTER[__sbf.app.local[0].ch].n")
        if hero not in body: fail("move list is not for the hero played: " + hero)
        shot("movelist"); ok("pause > SETTINGS > MOVE LIST shows the played hero (" + hero + "): attacks, specials, combo, drop, jump, revive")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        if not vis("#settings") or vis("#movelist"): fail("Esc in the move list did not go back to the settings")
        pg.click("#pmMoves"); pg.wait_for_timeout(300); pg.click("#mlBack"); pg.wait_for_timeout(400)
        if not vis("#settings") or vis("#movelist"): fail("BACK in the move list did not return to the settings")
        pg.click("#stBack"); pg.wait_for_timeout(300); pg.click("#pmResume"); pg.wait_for_timeout(300)
        if pg.evaluate("__sbf.app.paused"): fail("resume left the fight paused")
        ok("move list: Esc and BACK return to the settings, resume runs the fight")

        # ---- the shield hint: once per profile, over the first shield-bearer
        pg.evaluate("localStorage.removeItem('brp-learn')"); pg.evaluate("localStorage.setItem('brp-learn','{\"tut\":1}')")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200); pg.click("#pmLeave"); pg.wait_for_timeout(400)
        start_fight()
        pg.evaluate("import('./sim.js').then(m=>{const S=__sbf.app.S;S.boss.state='idle';S.boss.next=999;m.forceAttack(S,'brood')})")
        pg.wait_for_function("(__sbf.app.S.mobs||[]).some(m=>m.k==='shield')", timeout=8000)
        pg.wait_for_function("(()=>{const e=document.querySelector('#mobhint');return e&&!e.hidden})()", timeout=4000); pg.wait_for_timeout(300)
        shot("mobhint", {"x": 0, "y": 0, "width": VIEW[0], "height": VIEW[1]})
        if "light" not in txt("#mobhint").lower(): fail("mob hint text: " + txt("#mobhint"))
        pg.evaluate("__sbf.app.S.mobs.forEach(m=>{m.guard=0})"); pg.wait_for_timeout(600)
        if vis("#mobhint"): fail("mob hint stays after the guard broke")
        if '"mob":1' not in (stored() or ""): fail("mob hint not stored: " + str(stored()))
        pg.evaluate("__sbf.app.S.mobs.length=0"); pg.evaluate("import('./sim.js').then(m=>{const S=__sbf.app.S;S.boss.state='idle';S.boss.next=999;m.forceAttack(S,'brood')})")
        pg.wait_for_function("(__sbf.app.S.mobs||[]).some(m=>m.k==='shield')", timeout=8000); pg.wait_for_timeout(500)
        if vis("#mobhint"): fail("mob hint shown a second time on the same profile")
        ok("shield hint shows over the first guarded shield-bearer, hides when the guard breaks, once per profile")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200); pg.click("#pmLeave"); pg.wait_for_timeout(400)

        # ---- the training room
        pg.click("#bTrain"); pg.wait_for_timeout(500); pg.click("#bFight"); pg.wait_for_timeout(500)
        pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'", timeout=15000)
        if not pg.evaluate("__sbf.app.training"): fail("training flag not set")
        pg.wait_for_timeout(600)
        hp0 = pg.evaluate("__sbf.app.S.boss.hp")
        for k in ("a", "m", "hv"): tap(k); pg.wait_for_timeout(250)
        tap("r"); pg.evaluate("__sbf.press(0,'r',true)"); pg.wait_for_timeout(300); pg.evaluate("__sbf.press(0,'r',false)")
        pg.wait_for_timeout(400)
        st = pg.evaluate("(()=>{const S=__sbf.app.S,b=S.boss;return {state:b.state,hp:b.hp,max:b.max,n:b.n,beam:!!b.beam,mobs:(S.mobs||[]).length,phase:S.phase,t:S.t}})()")
        if st["hp"] != st["max"]: fail("dummy health not refilled: %r" % st)
        if st["phase"] != "play": fail("training fight ended: %r" % st)
        if not vis("#train"): fail("training panel not visible")
        panel = txt("#train")
        for w in ("TRAINING ROOM", "startup", "LIGHT", "HEAVY", "INPUT HISTORY", "LAST HIT"):
            if w not in panel: fail("training panel lacks " + w)
        if not pg.evaluate("__sbf.learn.train.log.some(e=>e.k==='hv')"): fail("input history did not record the heavy press")
        shot("training"); ok("training room: dummy keeps full health, panel shows frame data and the input history")
        # the dummy never attacks: run 20 s of sim and watch for any boss attack state
        pg.evaluate("window.__tr=new Set();window.__trI=setInterval(()=>{const b=__sbf.app.S.boss;__tr.add(b.state)},50)")
        pg.evaluate("__sbf.stepN(60*20)"); pg.wait_for_timeout(500)
        states = pg.evaluate("clearInterval(__trI),[...__tr]"); hp = pg.evaluate("__sbf.app.S.heroes[0].hp/__sbf.app.S.heroes[0].maxHp")
        if any(s not in ("idle", "stag") for s in states): fail("dummy left idle: %r" % states)
        ok("dummy never attacks in 20 s of sim (states seen: %s)" % ",".join(states))
        # pause menu in training: no restart, still has the move list
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        if vis("#pmRestart"): fail("restart offered in the training room")
        if "TRAINING" not in txt("#pmKick"): fail("pause kicker: " + txt("#pmKick"))
        pg.click("#pmLeave"); pg.wait_for_timeout(500)
        if pg.evaluate("__sbf.app.training") or vis("#train"): fail("training state left over on the title")
        ok("leaving the training room clears it")
        br.close()
    srv.shutdown()
    if errors:
        for e in errors[:10]: print("ERR", e)
        fail("console errors")
    print("PASS learn_probe")


main()
