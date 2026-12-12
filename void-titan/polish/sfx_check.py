"""Sound map check for Stickman Boss Fight (UC-SBF11 step 4).

    py void-titan/polish/sfx_check.py            # check the game as it is; exit 1 on any fault
    py void-titan/polish/sfx_check.py selftest   # plant faults in a scratch copy; exit 0 only if every plant is refused

What it proves, reading the code rather than trusting it:
  names    every sound the game can ask for (sim.js fx 's' events, including 'hit_'+element for every
           ROSTER element, and main.js sfx.play calls) is a key in sfx.js BANK, and every BANK key is asked for
  files    every BANK key has exactly its n variants on disk, as .ogg and .mp3, and nothing else lies in sfx/
  decode   every .ogg decodes and lasts 0.05-4 s; every .mp3 starts with an MPEG frame or ID3 tag
  sources  sfx/SOURCES.md names every file
  specials every hero special (UC-SBF12) has a sound of its own: a recipe layer no other special uses,
           a layer set no other special has, and an .ogg whose bytes no other special's file has
  size     sfx/ stays under 4 MB
"""
import json, os, re, shutil, sys, tempfile
import soundfile as sf

GAME = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
MAX_BYTES = 4 * 1024 * 1024


def bank(src):
    m = re.search(r"export const BANK=\{(.*?)\};", src, re.S)
    if not m:
        raise SystemExit("sfx.js: no BANK")
    out = {k: int(n) for k, n in re.findall(r"(\w+):\{n:(\d+)", m.group(1))}
    # a key with from:'<other>' plays another key's files at a pitch (lmh-attacks): it has no files of its own, and its source must exist
    for k, src in re.findall(r"(\w+):\{from:'(\w+)'", m.group(1)):
        if src not in out:
            raise SystemExit(f"sfx.js: {k} plays from unknown {src}")
        out[k] = 0
    return out


def call_args(src, head):
    """The argument text of every call that starts with `head` (balanced parentheses)."""
    out = []
    i = src.find(head)
    while i >= 0:
        j, depth = i + len(head), 1
        while depth:
            c = src[j]
            depth += (c == "(") - (c == ")")
            j += 1
        out.append(src[i + len(head): j - 1])
        i = src.find(head, j)
    return out


def asked_names(sim, main, coins=""):
    roster = sim.split("export const ROSTER", 1)[1].split("];", 1)[0]
    elements = set(re.findall(r"\bel:'(\w+)'", roster))
    heroes = re.findall(r"^ \{n:'(\w+)'", roster, re.M)
    names, where = set(), {}
    for arg, file in [(a, "sim.js") for a in call_args(sim, "fx(S,'s',")] + [(a, "main.js") for a in call_args(main, "sfx.play(")] + [(a, "coins3d.js") for a in call_args(coins, "sfx.play(")]:   # coins3d.js plays the pickup ding
        if "'hit_'+" in arg:
            got = {"hit_" + e for e in elements}
        elif "'ab_'+r.n+'_'+s" in arg or "'ab_'+f[0]+'_'+f[1]" in arg:  # UC-SBF12: every hero's three specials (mods: f = the [hero, slot] a modded button borrows, still one of them)
            got = {f"ab_{h}_{i}" for h in heroes for i in range(3)}
        else:  # a ternary plays only its branches: read the strings after the last '?'
            got = set(re.findall(r"'(\w+)'", arg.rsplit("?", 1)[-1]))
        if not got:
            raise SystemExit(f"{file}: a sound call with no readable name: {arg[:80]}")
        for g in got:
            names.add(g); where.setdefault(g, file)
    return names, where, elements, heroes


def recipe(game):
    """The ABILITIES layer table and its aliases, read from sfx_build.py as data (not imported)."""
    import ast
    tree = ast.parse(open(os.path.join(game, "polish", "tools", "sfx_build.py"), encoding="utf-8").read())
    vals = {t.targets[0].id: ast.literal_eval(t.value) for t in tree.body
            if isinstance(t, ast.Assign) and isinstance(t.targets[0], ast.Name) and t.targets[0].id in ("A", "ABILITIES")}
    return {k: [(vals["A"][a], at, ln) + tuple(rest) for a, at, ln, *rest in layers] for k, layers in vals["ABILITIES"].items()}


def check_specials(game, heroes, faults):
    """UC-SBF12: every special has its own sound: a layer no other special uses, a layer set no other special has,
    and file bytes no other special has."""
    import hashlib
    ab = recipe(game)
    want = [f"ab_{h}_{i}" for h in heroes for i in range(3)]
    for k in want:
        if k not in ab:
            faults.append(f"specials: {k} has no recipe in sfx_build.py ABILITIES")
    for k in sorted(set(ab) - set(want)):
        faults.append(f"specials: recipe {k} is not a hero special")
    keyed = {k: frozenset(l[:3] for l in ab[k]) for k in want if k in ab}
    seen = {}
    for k, sset in keyed.items():
        if sset in seen:
            faults.append(f"specials: {k} and {seen[sset]} use the identical sound set")
        seen.setdefault(sset, k)
    for k, sset in keyed.items():
        others = set().union(*(v for o, v in keyed.items() if o != k))
        if not sset - others:
            faults.append(f"specials: {k} has no layer of its own (every layer is used by another special)")
    md5 = {}
    for k in want:
        f = os.path.join(game, "sfx", k + "_1.ogg")
        if os.path.exists(f):
            h = hashlib.md5(open(f, "rb").read()).hexdigest()
            if h in md5:
                faults.append(f"specials: sfx/{k}_1.ogg is byte-identical to {md5[h]}")
            md5.setdefault(h, k + "_1.ogg")
    return len(keyed)


def check(game):
    faults = []
    rd = lambda p: open(os.path.join(game, p), encoding="utf-8").read()
    B = bank(rd("sfx.js"))
    names, where, elements, heroes = asked_names(rd("sim.js"), rd("main.js") + chr(10) + rd("goreui.js"), rd("coins3d.js"))   # goreui.js plays the wiper sounds, coins3d.js the pickup dings
    for n in sorted(names - B.keys()):
        faults.append(f"names: {where[n]} plays '{n}' but sfx.js BANK has no such key")
    # voices-mf: view.js plays 'vo_<g>_<kind>' for the sim's fx 'vo' events (voices.js voiceKey): those keys are asked for when view.js handles 'vo'
    if "k==='vo'" in rd("view.js"):
        kinds = re.findall(r"(\w+):1", rd("voices.js").split("VOICE_KIND=", 1)[1].split("}", 1)[0])
        names |= {f"vo_{g}_{k}" for g in "mf" for k in kinds} & B.keys()
    # chainsaw upgrade: the held loops are asked for by chainsaw.js sfx.loop('<key>') calls, and only loop:1 keys may be looped
    cs = os.path.join(game, "chainsaw.js")
    if os.path.exists(cs):
        loops = set(re.findall(r"(\w+):\{[^}]*loop:1", re.search(r"export const BANK=\{(.*?)\};", rd("sfx.js"), re.S).group(1)))
        for arg in call_args(open(cs, encoding="utf-8").read(), "sfx.loop("):
            for g in re.findall(r"'(\w+)'", arg):
                names.add(g); where.setdefault(g, "chainsaw.js")
                if g in B and g not in loops:
                    faults.append(f"names: chainsaw.js loops '{g}' but BANK does not mark it loop:1")
    # h-sound sound-mix: every key belongs to a mix class (sfx.js classOf) that has a trim; an unclassified key would play on no bus
    import subprocess
    r = subprocess.run(["node", "-e", "import('./sfx.js').then(m=>console.log(JSON.stringify(Object.keys(m.BANK).filter(k=>!m.CLASSES.includes(m.classOf(k)))))).catch(e=>{console.error(e);process.exit(1)})"],
                       cwd=game, capture_output=True, text=True)
    if r.returncode:
        faults.append("classes: node could not import sfx.js: " + r.stderr.strip()[:200])
    else:
        for k in json.loads(r.stdout):
            faults.append(f"classes: BANK key '{k}' has no mix class (sfx.js classOf)")
    for n in sorted(B.keys() - names):
        faults.append(f"names: BANK key '{n}' is never played")
    d = os.path.join(game, "sfx")
    expect = {f"{k}_{i}.{e}" for k, n in B.items() for i in range(1, n + 1) for e in ("ogg", "mp3")}
    have = set(os.listdir(d)) if os.path.isdir(d) else set()
    for f in sorted(expect - have):
        faults.append(f"files: sfx/{f} is missing")
    for f in sorted(have - expect - {"SOURCES.md"}):
        faults.append(f"files: sfx/{f} is not in BANK")
    srcmd = open(os.path.join(d, "SOURCES.md"), encoding="utf-8").read() if "SOURCES.md" in have else ""
    if not srcmd:
        faults.append("sources: sfx/SOURCES.md is missing")
    total = 0
    for f in sorted(expect & have):
        p = os.path.join(d, f)
        total += os.path.getsize(p)
        if f.endswith(".ogg"):
            try:
                info = sf.info(p)
                if not 0.05 <= info.duration <= 4.0:
                    faults.append(f"decode: sfx/{f} lasts {info.duration:.2f} s")
            except Exception as e:
                faults.append(f"decode: sfx/{f} does not decode: {e}")
            if srcmd and f"| {f[:-4]} |" not in srcmd:
                faults.append(f"sources: SOURCES.md does not name {f[:-4]}")
        else:
            head = open(p, "rb").read(3)
            if not (head[:3] == b"ID3" or (len(head) > 1 and head[0] == 0xFF and head[1] & 0xE0 == 0xE0)):
                faults.append(f"decode: sfx/{f} is not an MPEG audio file")
    n_specials = check_specials(game, heroes, faults)
    if total > MAX_BYTES:
        faults.append(f"size: sfx/ is {total / 1e6:.2f} MB, over 4 MB")
    return faults, {"keys": len(B), "files": len(expect & have), "bytes": total, "names": len(names), "elements": sorted(elements), "specials": n_specials}


def report(faults, info):
    for f in faults:
        print("FAIL", f)
    print(f"{info['keys']} sounds, {info['files']} files, {info['bytes'] / 1e6:.2f} MB; {info['names']} names asked for; {info['specials']} specials with their own sound; elements {', '.join(info['elements'])}")
    print("SFX CHECK PASS" if not faults else f"SFX CHECK FAIL ({len(faults)})")


def selftest():
    plants = {
        "a sound file is deleted": lambda g: os.remove(os.path.join(g, "sfx", "slam_2.ogg")),
        "an mp3 copy is deleted": lambda g: os.remove(os.path.join(g, "sfx", "hit_ice_1.mp3")),
        "the sim plays a name BANK lacks": lambda g: edit(g, "sim.js", "fx(S,'s','jump')", "fx(S,'s','jumpp')"),
        "a ROSTER element has no hit sound": lambda g: edit(g, "sim.js", "el:'acid'", "el:'poison'"),
        "BANK asks for a 5th punch variant": lambda g: edit(g, "sfx.js", "punch:{n:4", "punch:{n:5"),
        "a stray file sits in sfx/": lambda g: open(os.path.join(g, "sfx", "old_1.ogg"), "wb").write(b"x"),
        "a file is not Vorbis": lambda g: open(os.path.join(g, "sfx", "roar_1.ogg"), "wb").write(b"not audio"),
        "SOURCES.md loses a row": lambda g: edit(g, os.path.join("sfx", "SOURCES.md"), "| big_2 |", "| big_x |"),
        "two specials share one sound set": lambda g: edit(g, os.path.join("polish", "tools", "sfx_build.py"),
            '"ab_Kage_1": [("trans05", .05, 1.0, 0, 0)],', '"ab_Kage_1": [("fswipe", .03, .32, 0, 0), ("fswipe", .03, .32, .08, -3), ("fswipe", .03, .32, .16, -6)],'),
        "a special borrows every layer from others": lambda g: edit(g, os.path.join("polish", "tools", "sfx_build.py"),
            '"ab_Tempo_0": [("clock", 1.0, 1.6, 0, 0)],', '"ab_Tempo_0": [("reverse", .02, 1.8, 0, 0), ("mallet", 0, .43, 1.6, 0)],'),
        "two specials ship the same file": lambda g: shutil.copy(os.path.join(g, "sfx", "ab_Star_0_1.ogg"), os.path.join(g, "sfx", "ab_Star_1_1.ogg")),
        "a hero's special has no sound": lambda g: edit(g, "sfx.js", "ab_Rage_1:{n:1", "ab_Rage_9:{n:1"),
        "the chainsaw loops a name BANK lacks": lambda g: edit(g, "chainsaw.js", "sfx.loop('saw_cut')", "sfx.loop('saw_cutt')"),
        "a chainsaw loop is not marked loop:1": lambda g: edit(g, "sfx.js", "saw_whine:{n:1,v:.6,p:1,loop:1}", "saw_whine:{n:1,v:.6,p:1}"),
    }
    ok = True
    base, _ = check(GAME)
    if base:
        print("selftest needs a clean game first:"); [print(" ", f) for f in base]; return 1
    for name, plant in plants.items():
        tmp = tempfile.mkdtemp(prefix="sfxcheck_")
        try:
            for f in ("sfx.js", "sim.js", "main.js", "view.js", "voices.js", "chainsaw.js"):
                shutil.copy(os.path.join(GAME, f), tmp)
            os.makedirs(os.path.join(tmp, "polish", "tools"))
            shutil.copy(os.path.join(GAME, "polish", "tools", "sfx_build.py"), os.path.join(tmp, "polish", "tools"))
            shutil.copytree(os.path.join(GAME, "sfx"), os.path.join(tmp, "sfx"))
            plant(tmp)
            faults, _ = check(tmp)
            print(("REFUSED " if faults else "MISSED  ") + name + (f"  ({faults[0]})" if faults else ""))
            ok &= bool(faults)
        finally:
            shutil.rmtree(tmp)
    print("SELFTEST PASS" if ok else "SELFTEST FAIL")
    return 0 if ok else 1


def edit(g, rel, a, b):
    p = os.path.join(g, rel)
    s = open(p, encoding="utf-8").read()
    if a not in s:
        raise SystemExit(f"plant: {a!r} not in {rel}")
    open(p, "w", encoding="utf-8").write(s.replace(a, b, 1))


PROBE = """async()=>{const {sfx,BANK}=await import('./sfx.js');const keys=Object.keys(BANK).filter(k=>!BANK[k].from);
 const t0=performance.now();while(sfx.loaded.length<keys.length&&!sfx.broken.length&&performance.now()-t0<20000)await new Promise(r=>setTimeout(r,100));
 const out={ext:sfx.ext,loaded:sfx.loaded.length,keys:keys.length,broken:sfx.broken};
 // the Safari copies: Chrome decodes mp3 too, so every one must decode here
 const ac=sfx.ctx(),bad=[];for(const k of keys)for(let i=1;i<=(BANK[k].n||0);i++){const u='./sfx/'+k+'_'+i+'.mp3';
  try{const d=await (await fetch(u)).arrayBuffer();await new Promise((res,rej)=>ac.decodeAudioData(d,res,rej))}catch(e){bad.push(u)}}
 out.mp3bad=bad;
 // voice cap: 40 sounds at once never exceed it
 for(let i=0;i<40;i++)sfx.play(keys[i%keys.length]);out.peakVoices=sfx.active;out.cap=sfx.MAX_VOICES;
 await new Promise(r=>setTimeout(r,4200));
 // mute: with the view's flag set nothing starts
 __sbf.view.audio.muted=true;const before=sfx.active;for(const k of keys)sfx.play(k);out.mutedStarted=sfx.active-before;__sbf.view.audio.muted=false;
 return out}"""


def browser():
    """Load the game in headless Chromium, give it one click (the audio unlock), and prove the sound bank loads,
    the mp3 copies decode, the voice cap and the mute flag hold, a real fight plays sounds with no console error,
    and a missing file is reported as a console error rather than skipped."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from check import serve
    from playwright.sync_api import sync_playwright
    srv = serve(os.path.dirname(GAME))
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    faults = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            errors = []
            pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:200]))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:200]))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            pg.mouse.click(5, 5)
            r = pg.evaluate(PROBE)
            print("bank:", r)
            if r["ext"] != "ogg": faults.append(f"Chrome was given {r['ext']}, not ogg")
            if r["loaded"] != r["keys"] or r["broken"]: faults.append(f"loaded {r['loaded']}/{r['keys']}, broken {r['broken']}")
            if r["mp3bad"]: faults.append(f"mp3 copies that do not decode: {r['mp3bad']}")
            if r["peakVoices"] > r["cap"] or r["peakVoices"] < 2: faults.append(f"voice cap: {r['peakVoices']} playing, cap {r['cap']}")
            if r["mutedStarted"] != 0: faults.append(f"muted, yet {r['mutedStarted']} sounds started")
            # a real fight through the fx 's' events: every boss, CPU heroes, 9 s each
            heard = pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;const seen={};
                const orig=__sbf.view.play;__sbf.view.play=ev=>{if(ev[0]==='s')seen[ev[1]]=(seen[ev[1]]||0)+1;return orig(ev)};
                A.role='local';A.mode='solo';__sbf.startLocal([0],2);await new Promise(r=>setTimeout(r,300));
                for(const id of m.BOSSES.map(b=>b.id)){A.S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);m.pickBoss(A.S,id);for(let k=0;k<100&&A.S.boss.state==='intro';k++)await new Promise(r=>setTimeout(r,200));await new Promise(r=>setTimeout(r,9000))}
                __sbf.view.play=orig;return seen}""")
            print("heard in 6 fights:", heard)
            if len(heard) < 10: faults.append(f"only {len(heard)} distinct sounds in 6 fights")
            if not any(k.startswith("ab_") for k in heard): faults.append("no hero special was heard in 6 fights")
            if not any(k.startswith("hit_") for k in heard): faults.append("no element hit was heard in 6 fights")
            # low-hp-heartbeat: the node is wired only while your own hero is under 30 %
            beat = pg.evaluate("""async()=>{const m=await import('./sim.js'),{heart}=await import('./heartbeat.js');const A=__sbf.app;
                __sbf.startLocal([0],2);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');m.pickBoss(A.S,'knight');
                const at=async f=>{let n=0,w=0;const end=performance.now()+1500;while(performance.now()<end){
                  for(const h of A.S.heroes)if(A.myIds.includes(h.id)){h.hp=h.maxHp*f;h.inv=999}
                  await new Promise(r=>requestAnimationFrame(r));n++;if(heart.graph())w++}return w/n};
                return [await at(1),await at(.1),await at(1)]}""")
            print("heartbeat node in the graph (full, 10 %, healed):", [round(x, 2) for x in beat])
            if not (beat[0] == 0 and beat[1] > .9 and beat[2] < .1): faults.append(f"heartbeat node not tied to low health: {beat}")
            faults += [f"console during the fights: {e}" for e in errors]
            # a missing file must be loud: block one file and expect the console error that names it
            pg2 = br.new_page()
            errs2 = []
            pg2.on("console", lambda m: m.type == "error" and errs2.append(m.text))
            pg2.route("**/sfx/slam_2.ogg", lambda route: route.fulfill(status=404, body="gone"))
            pg2.goto(url); pg2.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            pg2.mouse.click(5, 5)
            b2 = pg2.evaluate("async()=>{const {sfx}=await import('./sfx.js');const t=performance.now();while(!sfx.broken.length&&performance.now()-t<15000)await new Promise(r=>setTimeout(r,100));return sfx.broken}")
            named = any("slam_2.ogg" in e for e in errs2)
            print("with slam_2.ogg blocked:", {"broken": b2, "console names it": named})
            if b2 != ["slam"] or not named: faults.append("a missing file was not reported as a console error")
        finally:
            br.close(); srv.shutdown()
    for f in faults:
        print("FAIL", f)
    print("SFX BROWSER PASS" if not faults else f"SFX BROWSER FAIL ({len(faults)})")
    return 1 if faults else 0


if __name__ == "__main__":
    if sys.argv[1:] == ["selftest"]:
        sys.exit(selftest())
    if sys.argv[1:] == ["browser"]:
        sys.exit(browser())
    faults, info = check(GAME)
    report(faults, info)
    sys.exit(1 if faults else 0)
