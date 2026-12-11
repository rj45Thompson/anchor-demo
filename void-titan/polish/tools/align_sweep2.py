"""align-sweep-2: alignment of the FIGHT HUD, the RESULTS card, the LOBBY hub, the TRAINING panel and the LOADING cards at five aspects.

RJ 12-10: "check alignments". align_sweep.py covers the menu cards; select_layout.py the hero/boss select and the shop. This opens
  fight    a solo fight with the biggest party (you + 4 CPU): boss bar, team meter, party rows, MENU button, room badge, mod tag,
           warning banner, hero tags, damage numbers, and the phone touch controls (stick, 3 specials, 3 attacks)
  couch    two players on one device (the two-sided touch controls)
  train    the training room (the TRAINING panel with its combo line, the tutor box, the move hint)
  lose/win the RESULTS card (XP bar, stats, four buttons)
  lobby    the lobby hub: top bar, party card (5 members, a running search), button bar, an invite box, the note, the help line, the phone stick
  loading  the LOADING card with its longest title and status line, and the boot "Loading..." line
at 1280x640, 920x1000, 1000x1000, 800x400 (touch) and 390x844 (touch; a fight there shows the TURN SIDEWAYS card, which is checked
instead). It FAILS on any of:
  offscreen  - a visible element (or its text) reaches outside the window
  overlap    - two HUD elements (bars, rows, buttons, touch controls, banners) cover each other by more than 2 px both ways
  clipped    - text wider than its box where the box clips (scrollWidth > clientWidth), or inside a box that hides overflow
  rowmis     - the children of one row (party row, team meter, room badge, touch button line, lobby button bar) sit on different centre lines
  offcentre  - an element that is meant to be centred (boss bar, banner, tutor, result panel) is more than 6 px off the window centre
Frames: polish/shots/align2/<screen>_<w>x<h>.png (READ them; the numbers alone are not the proof).

  py void-titan/polish/tools/align_sweep2.py                 # every screen, every aspect; exit 1 on any finding
  py void-titan/polish/tools/align_sweep2.py --only fight    # one screen
  py void-titan/polish/tools/align_sweep2.py --json          # findings as JSON lines
"""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import align_sweep as A1   # the menu sweep: its server, its card measure and its aspects

GAME = A1.GAME
OUT = GAME / "polish" / "shots" / "align2"
ASPECTS = A1.ASPECTS
ARG = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d

# one measure for every HUD-like screen: cfg = {units, rows, centred, clip}; every finding names the element and the numbers
HUD_JS = r"""(cfg)=>{
 const W=innerWidth,H=innerHeight,out=[];
 const vis=e=>{const r=e.getBoundingClientRect(),cs=getComputedStyle(e);if(!(r.width>0&&r.height>0)||cs.visibility==='hidden'||cs.display==='none')return false;
  for(let p=e;p&&p!==document.body;p=p.parentElement){const c=getComputedStyle(p);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05||p.hidden)return false}return true};
 const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/)[0]:''))+(e.textContent&&e.children.length<3?' "'+e.textContent.trim().slice(0,22)+'"':'');
 const R=e=>e.getBoundingClientRect();
 const units=[];for(const s of cfg.units)for(const e of document.querySelectorAll(s))if(vis(e)&&!units.includes(e))units.push(e);
 const floaters=e=>e.classList.contains('tag')||e.classList.contains('dmg');   // world-anchored text: it follows a hero, so it may pass over the HUD
 for(const e of units){const r=R(e);
  if(r.left<-1||r.right>W+1||r.top<-1||r.bottom>H+1)out.push({kind:'offscreen',el:name(e),rect:[r.left|0,r.top|0,r.right|0,r.bottom|0],win:[W,H]});}
 for(let i=0;i<units.length;i++)for(let j=i+1;j<units.length;j++){const a=units[i],b=units[j];
  if(a.contains(b)||b.contains(a)||floaters(a)||floaters(b))continue;
  const ra=R(a),rb=R(b),ox=Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left),oy=Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top);
  if(ox>2&&oy>2)out.push({kind:'overlap',el:name(a)+' x '+name(b),by:[ox|0,oy|0]});}
 // clipped text: a box that clips (overflow hidden/ellipsis, a button) whose text is wider than it, anywhere under the clip scopes
 const scope=[];for(const s of cfg.clip)for(const e of document.querySelectorAll(s)){if(vis(e)){scope.push(e);for(const k of e.querySelectorAll('*'))if(vis(k))scope.push(k)}}
 const seen=new Set();for(const e of scope){if(seen.has(e))continue;seen.add(e);const cs=getComputedStyle(e);if(cs.display==='inline'||e.clientWidth<1)continue;
  const clips=cs.overflowX!=='visible'||cs.textOverflow==='ellipsis'||e.tagName==='BUTTON';
  if(clips&&e.scrollWidth>e.clientWidth+1)out.push({kind:'clipped',el:name(e),text:[e.scrollWidth,e.clientWidth]});
  if(cs.overflowY==='hidden'&&e.scrollHeight>e.clientHeight+2&&e.children.length===0)out.push({kind:'clipped',el:name(e)+' (tall)',text:[e.scrollHeight,e.clientHeight]});
  // nowrap text longer than its box that does not clip is drawn past the edge: compare the text's own range
  if(cs.whiteSpace==='nowrap'&&!clips&&e.children.length===0&&e.textContent.trim()){const g=document.createRange();g.selectNodeContents(e);const t=g.getBoundingClientRect(),r=R(e);
   if(t.right>r.right+2||t.left<r.left-2)out.push({kind:'clipped',el:name(e)+' (text past box)',text:[Math.round(t.width),Math.round(r.width)]});}}
 // rows: the visible children of a row container share a centre line (a flex/grid line = boxes whose heights overlap)
 for(const s of cfg.rows)for(const row of document.querySelectorAll(s)){if(!vis(row))continue;
  const ks=[...row.children].filter(vis).filter(k=>getComputedStyle(k).position!=='absolute').map(k=>({k,r:R(k)})).sort((a,b)=>a.r.top-b.r.top),lines=[];
  for(const o of ks){const ln=lines.find(l=>Math.min(l.b,o.r.bottom)-Math.max(l.t,o.r.top)>Math.min(l.b-l.t,o.r.height)/2);
   if(ln){ln.os.push(o);ln.t=Math.min(ln.t,o.r.top);ln.b=Math.max(ln.b,o.r.bottom)}else lines.push({t:o.r.top,b:o.r.bottom,os:[o]})}
  for(const {os} of lines){if(os.length<2)continue;const cy=os.map(o=>(o.r.top+o.r.bottom)/2),sp=Math.max(...cy)-Math.min(...cy);
   if(sp>3)out.push({kind:'rowmis',el:name(row)+' line of '+os.length,by:Math.round(sp*10)/10,items:os.map(o=>name(o.k).slice(0,14)+'@'+Math.round((o.r.top+o.r.bottom)/2))});}}
 for(const [s,ref] of cfg.centred)for(const e of document.querySelectorAll(s)){if(!vis(e))continue;
  const r=R(e),mid=(r.left+r.right)/2,want=ref==='win'?W/2:(()=>{const p=R(e.parentElement);return (p.left+p.right)/2})();
  if(Math.abs(mid-want)>6)out.push({kind:'offcentre',el:name(e),by:Math.round(mid-want)});}
 return {out,n:units.length,names:units.map(name)}}"""

FIGHT_UNITS = ["#bossname", "#bossbar .bar", "#effects", "#team .tl", "#team .pips", "#teamGo", "#party .pf", "#pause", "#room .code", "#room #invite",
               "#modTag", "#warn", "#tutor", "#train", "#mobhint", "#controls .sp", "#controls .btn", "#controls .stick", ".tag", ".dmg"]
FIGHT = dict(units=FIGHT_UNITS, rows=["#party .pf", "#team", "#room", "#bossbar", "#controls .wts"], centred=[["#bossbar", "win"], ["#warn", "win"], ["#tutor", "win"]],
             clip=["#hud", "#controls", "#tutor", "#train"])
CARD_CLIP = ["#__none__"]

START = """async([n,cpus,train])=>{const m=await import('./sim.js'),A=__sbf.app;A.role='local';A.mode=train?'training':n>1?'couch':'solo';A.training=!!train;
 __sbf.startLocal(n>1?[0,1]:[0],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(m.BOSSES[0].id);
 localStorage.setItem('sbf-intro-seen',m.BOSSES.map(b=>b.id).join(','));
 if(!m.pickBoss(A.S,m.BOSSES[0].id))return 'pick failed';if(train)__sbf.learn.trainStart(A.S);
 return 'ok'}"""

# a worst-case fight frame: the party hurt, the team meter full (the TEAM SURGE button shows), a long banner, a room badge, a mod tag, damage numbers
DRESS = """()=>{const A=__sbf.app,S=A.S;if(!S)return;S.heroes.forEach(x=>{x.hp=Math.max(1,x.maxHp*.7);x.inv=999});S.boss.next=999;S.meter=5;
 __sbf.view.warn('MACE SLAM','get out of the gold circle, then jump the shock ring - '+location.origin+'/void-titan/?room=MABC');
 const R=document.getElementById('room'),M=document.getElementById('modTag');R.hidden=false;document.getElementById('roomCode').textContent='ROOM MABC';M.hidden=false;M.textContent='MODS: 2 ON';
 const h=S.heroes[0];for(const [t,dx,dy,c,sz] of [['CRIT 1234',0,2.4,'#fb7185',24],['-87',-2.5,1.2,'#fff',17],['COMBO x7',2.5,3,'#ffe066',24]])__sbf.view.play(['tx',t,h.x+dx,h.y+dy,0,c,sz])}"""


def fresh(br, url, w, h, touch, errors, ws=None):
    ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch and w < h)
    if ws: ctx.route_web_socket(*ws)   # before the page exists: only sockets made after the route are answered
    pg = ctx.new_page()
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_name','Hunter Wanda12')")
    pg.on("pageerror", lambda e: errors.append(f"{w}x{h} pageerror: {str(e)[:200]}"))
    for attempt in (1, 2):   # the boot loads the boss model over a software GL: a slow first load gets one reload before it counts as a failure
        pg.goto(url)
        try:
            pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=45000); break
        except Exception:
            if attempt == 2: raise
    pg.wait_for_timeout(900)
    return ctx, pg


def record(findings, screen, w, h, r):
    for f in r["out"]: findings.append({"screen": screen, "aspect": f"{w}x{h}", **f})


def shoot(pg, screen, w, h):
    pg.screenshot(path=str(OUT / f"{screen}_{w}x{h}.png"))


def screen_fight(br, url, w, h, touch, findings, errors, kind):
    ctx, pg = fresh(br, url, w, h, touch, errors)
    try:
        r = pg.evaluate(START, [2 if kind == "couch" else 1, 0 if kind in ("couch", "train") else 4, kind == "train"])
        if r != "ok": raise RuntimeError(f"setup: {kind}: {r}")
        pg.add_style_tag(content='#cinema{display:none!important}')   # the boss intro card and its captions are a cutscene layer over the fight, not HUD
        pg.wait_for_timeout(2200)
        if kind == "train":   # a few presses so the INPUT HISTORY rows and the combo line are filled (the panel at its tallest)
            for k in ["a", "a", "m", "hv", "a", "a", "m", "a"]:
                pg.evaluate("([k])=>{__sbf.press(0,k,true)}", [k]); pg.wait_for_timeout(120); pg.evaluate("([k])=>{__sbf.press(0,k,false)}", [k]); pg.wait_for_timeout(200)
            pg.evaluate("()=>{const S=__sbf.app.S;S.heroes.forEach(x=>{x.inv=999});__sbf.view.warn('TRAINING','hit the dummy')}")
        portrait = touch and w < h
        if portrait:   # a phone held upright shows the TURN SIDEWAYS card over the fight: that card is what the player sees
            shoot(pg, kind, w, h)
            record(findings, kind + "-rot", w, h, {"out": pg.evaluate(A1.MEASURE_JS, "rot")["out"]})
        else:
            # dress and measure in ONE call, two frames apart: a CPU hero's own banner (BASTION...) would replace ours in a slower gap
            m = pg.evaluate("async(cfg)=>{(" + DRESS + ")();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return (" + HUD_JS + ")(cfg)}", FIGHT) if kind != "train" else pg.evaluate(HUD_JS, FIGHT)
            if m["n"] < 5: errors.append(f"{w}x{h} {kind}: only {m['n']} HUD elements found: {m['names']}")
            shoot(pg, kind, w, h); record(findings, kind, w, h, m)
    except RuntimeError as e:
        errors.append(f"{w}x{h} {e}")
    ctx.close()


def screen_results(br, url, w, h, touch, findings, errors, kind):
    ctx, pg = fresh(br, url, w, h, touch, errors)
    try:
        r = pg.evaluate(START, [1, 2, False])
        if r != "ok": raise RuntimeError(f"setup: {kind}: {r}")
        pg.wait_for_timeout(900)
        if kind == "lose":
            for _ in range(40):
                pg.evaluate("__sbf.app.S.heroes.forEach(h=>{h.hp=0;h.down=true;h.downT=0;h.revive=0})")
                # aaa-rotate-pauses: on an upright phone the fight holds still behind TURN SIDEWAYS, so step the sim by hand to reach the results card
                if pg.evaluate("__sbf.app.paused"): pg.evaluate("__sbf.stepN(15)")
                if pg.evaluate("__sbf.app.S.phase") == "end": break
                pg.wait_for_timeout(250)
        else:
            pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()")
            for _ in range(60):
                # aaa-rotate-pauses: on an upright phone the fight holds still behind TURN SIDEWAYS, so step the sim by hand to reach the results card
                if pg.evaluate("__sbf.app.paused"): pg.evaluate("__sbf.stepN(15)")
                if pg.evaluate("__sbf.app.S.phase") == "end": break
                pg.wait_for_timeout(250)
        A1.wait_card(pg, "end", kind)
        pg.wait_for_timeout(1500)
        pg.evaluate("()=>{document.getElementById('endBar').hidden=false}")   # the XP bar shows for a signed-in run; show it so it is measured
        pg.wait_for_timeout(700)
        shoot(pg, kind, w, h)
        record(findings, kind, w, h, {"out": pg.evaluate(A1.MEASURE_JS, "end")["out"]})
        # the end card's own parts: the four buttons are one column, the panel is centred
        m = pg.evaluate(HUD_JS, dict(units=["#end .in", "#end h1", "#end p", "#endBar", "#endStats", "#end .mlist button"], rows=["#endBar", "#end .mlist"],
                                      centred=[["#end .in", "win"]], clip=["#end"]))
        record(findings, kind + "-parts", w, h, m)
    except RuntimeError as e:
        errors.append(f"{w}x{h} {e}")
    ctx.close()


LOBBY = dict(units=["#lobby .ltop", "#lobby .lparty", "#lobby .lbar", "#lobby .linv", "#lNote", "#lobby .lhelp", "#lStick", "#lShard", "#lCount", "#lName", "#lMembers li",
                    "#lSearch", "#lobby button"],
             rows=["#lobby .ltop", "#lobby .lbar", "#lobby .linv", "#lobby .lparty", "#lMembers li"], centred=[["#lobby .lhelp", "win"]], clip=["#lobby .lp", "#lNote", "#lobby .lhelp"])


def lobby_handler(ws):
    """a stand-in for the lobby server: five in your party (you lead, a search running), four more walking, an invite waiting and a note"""
    names = ["Hunter Wanda12", "Hunter B", "Hunter C", "Hunter D", "Hunter E", "Loner F", "Loner G"]
    ps = [[i + 1, names[i], i % 5, (i - 3) * 2.2, 2 + (i % 3), 0, 0, 1 if i < 5 else 0] for i in range(7)]
    def on_msg(m):
        d = json.loads(m)
        if d.get("t") == "hello":
            ws.send(json.dumps({"t": "lwelcome", "id": 1}))
            ws.send(json.dumps({"t": "state", "p": ps, "pt": [[1, 1, [1, 2, 3, 4, 5], 12]]}))
            ws.send(json.dumps({"t": "invite", "from": 6, "name": "Loner F", "ttl": 20}))
            ws.send(json.dumps({"t": "note", "msg": "Hunter B joined your party. Walk up to someone and press F to invite them."}))
    ws.on_message(on_msg)


def screen_lobby(br, url, w, h, touch, findings, errors):
    # ?server= points the page at a localhost address (net.js takes only those), so the lobby socket never leaves this machine; the stand-in answers it
    ctx, pg = fresh(br, url + "?server=ws://127.0.0.1:9", w, h, touch, errors, ws=("ws://127.0.0.1:9/**", lobby_handler))
    try:
        pg.evaluate("__sbf.enterLobby(0)")
        A1.wait_card(pg, "lobby", "lobby")
        pg.wait_for_timeout(2500)   # heroes dress, the note and the invite are up
        shoot(pg, "lobby", w, h)
        m = pg.evaluate(HUD_JS, LOBBY)
        if m["n"] < 8: errors.append(f"{w}x{h} lobby: only {m['n']} elements found: {m['names']}")
        record(findings, "lobby", w, h, m)
    except RuntimeError as e:
        errors.append(f"{w}x{h} {e}")
    ctx.close()


SHOW_LOAD = """([t,s])=>{for(const c of ['#title','#select','#end','#bosssel','#credits','#profile','#mods','#lobby','#loadcard'])document.querySelector(c).hidden=c!=='#loadcard';
 document.body.classList.add('incard');document.getElementById('lcT').textContent=t;document.getElementById('lcS').textContent=s}"""


def screen_loading(br, url, w, h, touch, findings, errors):
    ctx, pg = fresh(br, url, w, h, touch, errors)
    try:
        for tag, (t, s) in {"loading": ("MATCH FOUND: JOINING THE FIGHT…", "Every public fight is full right now, try again in a moment"), "loading2": ("ENTERING THE LOBBY…", "Entering the lobby… (8)")}.items():
            pg.evaluate(SHOW_LOAD, [t, s]); pg.wait_for_timeout(800)
            shoot(pg, tag, w, h)
            record(findings, tag, w, h, {"out": pg.evaluate(A1.MEASURE_JS, "loadcard")["out"]})
            m = pg.evaluate(HUD_JS, dict(units=["#loadcard .in", "#lcT", "#lcS"], rows=[], centred=[["#loadcard .in", "win"], ["#lcT", "parent"], ["#lcS", "parent"]], clip=["#loadcard"]))
            record(findings, tag + "-parts", w, h, m)
        # the boot line (bottom centre) with the longest message it can show
        pg.evaluate("()=>{const l=document.createElement('div');l.id='load';l.textContent='The boss model failed to load: Failed to fetch dynamically imported module';document.body.appendChild(l);for(const c of document.querySelectorAll('.card'))c.hidden=true}")
        pg.wait_for_timeout(300); shoot(pg, "bootline", w, h)
        record(findings, "bootline", w, h, pg.evaluate(HUD_JS, dict(units=["#load"], rows=[], centred=[["#load", "win"]], clip=["#load"])))
    except RuntimeError as e:
        errors.append(f"{w}x{h} {e}")
    ctx.close()


SCREENS = {
    "fight": lambda *a: screen_fight(*a, "fight"), "couch": lambda *a: screen_fight(*a, "couch"), "train": lambda *a: screen_fight(*a, "train"),
    "lose": lambda *a: screen_results(*a, "lose"), "win": lambda *a: screen_results(*a, "win"),
    "lobby": screen_lobby, "loading": screen_loading,
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    only = ARG("--only")
    srv = A1.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    findings, errors = [], []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        try:
            for name, fn in SCREENS.items():
                if only and name != only: continue
                for w, h, touch in ASPECTS:
                    try: fn(br, url, w, h, touch, findings, errors)
                    except Exception as e: errors.append(f"{w}x{h} {name}: {type(e).__name__}: {str(e)[:160]}")   # an ERROR line fails the run; it is never skipped
        finally:
            br.close(); srv.shutdown()
    for f in findings:
        print(json.dumps(f) if "--json" in sys.argv else f"  {f['screen']:11} {f['aspect']:9} {f['kind']:9} {f.get('el','')} {f.get('rect') or f.get('by') or f.get('text') or ''} {f.get('items','')}")
    for e in errors: print("  ERROR", e)
    print(f"align_sweep2: {len(findings)} findings, {len(errors)} errors, frames in {OUT}")
    print("PASS" if not findings and not errors else "FAIL")
    sys.exit(0 if not findings and not errors else 1)


if __name__ == "__main__":
    main()
