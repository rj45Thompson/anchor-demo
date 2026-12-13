"""UC-HUB hub tour (polish/UC_HUB.md): screenshots the hub and every station, and measures what the use case promises.

    py void-titan/polish/tools/hub_tour.py [--out DIR] [--only desk|tall|phone]

Three screens: 1280x640 desktop (keyboard), 390x844 touch (a phone held upright), 800x400 touch (a phone on its side).
For each: the title, one press (a key or a tap) and the time until the hero stands in the hub (hub.timing.ms, must be <= 3000 ms on this
local server), the hub, then every station: the hero is stood at its door (the prompt must show the station), the prompt is used (E or
the big action button), the walk-in must finish in under 600 ms and land on that station's screen, the screen is shot, BACK returns
to the hub with the hero outside the same door. Then a click on a station's label must walk the hero there and go in by itself.
Desktop also reads the hub's frame time (median of 150 animation frames).
The page never dials the production lobby: under automation hub.js stays offline unless ?server= names a localhost address.
Exit 1 on any failure or console error. PNGs go to polish/out/hub_tour/ (or --out)."""
import sys, time, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow as mf

ARG = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
OUT = Path(ARG("--out", str(Path(__file__).resolve().parents[1] / "out" / "hub_tour"))); OUT.mkdir(parents=True, exist_ok=True)
for _old in OUT.glob("*.png"): _old.unlink()   # a renamed station leaves no stale shot behind
SCREENS = {"desk": (1280, 640, False), "tall": (390, 844, True), "phone": (800, 400, True)}
# station -> (the card its action opens, the button that closes it); UC-SBF32 4/6: the Pit and the Training Grounds open their sheets
OPENS = {"gate": ("hubsheet", "#hsBack"), "armory": ("shop", "#shop [data-close]"), "party": ("hubsheet", "#hsBack"), "training": ("hubsheet", "#hsBack"),
         "pit": ("hubsheet", "#hsBack"), "theatre": ("hubsheet", "#hsBack"), "notice": ("profile", "#bPrBack"), "mirror": ("select", "#bBack"),
         "workshop": ("mods", "#mBack"), "versus": ("vsset", "#vsBack"), "shrine": ("settings", "#stBack")}
CARDS = "[...document.querySelectorAll('.card')].filter(c=>!c.hidden&&c.id!=='rot'&&!c.classList.contains('ghost')).map(c=>c.id)"
HUB = "(()=>{const H=__sbfHub,L=__sbf.lobby,m=L.me;return {near:H.near,anim:H.anim,inside:H.inside,net:H.net,t:H.timing,x:m?m.x:null,z:m?m.z:null,hero:!!(m&&m.hero),models:H.models,role:__sbf.app.role}})()"


def until(pg, js, what, timeout=8.0):
    end = time.time() + timeout; v = None
    while time.time() < end:
        v = pg.evaluate(js)
        if v: return v
        pg.wait_for_timeout(50)
    raise mf.Fail(f"{what}: timed out ({js[:80]})")


def tour(br, url, key, errors, rows, notes):
    w, h, touch = SCREENS[key]
    ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch, device_scale_factor=1)
    pg = ctx.new_page(); tag = f"{w}x{h}"
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg.on("pageerror", lambda e: errors.append(f"{tag} pageerror: {str(e)[:300]}"))
    pg.on("console", lambda m: m.type == "error" and errors.append(f"{tag} console: {m.text[:300]}"))
    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfHub", timeout=45000); pg.wait_for_timeout(1500)
    if pg.evaluate(CARDS) != ["title"]: raise mf.Fail(f"[{tag}] the page did not open on the title card: {pg.evaluate(CARDS)}")
    pg.screenshot(path=str(OUT / f"{key}_0_title.png"))
    # UC-HUB 1: one press
    if touch: pg.touchscreen.tap(w // 2, int(h * 0.85))
    else: pg.keyboard.press("KeyE")
    until(pg, "__sbfHub.timing.ms!==null", f"[{tag}] the hero never stood in the hub", 10)
    st = pg.evaluate(HUB); ms = st["t"]["ms"]
    rows.append(f"{tag} press->hero in hub {ms} ms (net {st['net']})")
    if ms > 3000: raise mf.Fail(f"[{tag}] press to hero took {ms} ms (> 3000)")
    if pg.evaluate(CARDS) != ["lobby"]: raise mf.Fail(f"[{tag}] after the press: {pg.evaluate(CARDS)}")
    pg.wait_for_timeout(2500)   # the armory loads after the hero stands
    pg.screenshot(path=str(OUT / f"{key}_1_hub.png"))
    # UC-HUB 2: no two station labels closer than a label's height (they crowded at the top of the ring on a phone)
    near_pairs = pg.evaluate("""()=>{const r=[...document.querySelectorAll('.hlabel')].filter(e=>e.style.display!=='none').map(e=>({n:e.textContent,b:e.getBoundingClientRect()}));const out=[];
      for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i].b,c=r[j].b,h=Math.min(a.height,c.height),dx=Math.max(0,Math.max(a.left,c.left)-Math.min(a.right,c.right)),dy=Math.max(0,Math.max(a.top,c.top)-Math.min(a.bottom,c.bottom));
       if(Math.max(dx,dy)<h-1)out.push(r[i].n+' / '+r[j].n+' '+Math.round(Math.max(dx,dy))+'px');}return {n:r.length,out}}""")
    if near_pairs["out"]: raise mf.Fail(f"[{tag}] station labels closer than their height: {near_pairs['out']}")
    # aaa-hub-labels: the gate and the shrine are named from the start, gate above shrine
    pos = pg.evaluate("(()=>{const y=(id)=>{const e=document.querySelector('.hlabel[data-st='+id+']');return e&&e.style.display!=='none'?e.getBoundingClientRect().top:null};return [y('gate'),y('shrine')]})()")
    if None in pos or not pos[0] < pos[1]: raise mf.Fail(f"[{tag}] BOSS GATE must be on screen above SETTINGS SHRINE: tops {pos}")
    rows.append(f"{tag} {near_pairs['n']} station labels on screen, none closer than a label's height")
    # hub-gate-cut: on arrival the whole gate arch is on screen, below the top strip
    top, strip = pg.evaluate("[__sbf.lobby.gateTop(),document.querySelector('.lp.ltop').getBoundingClientRect().bottom]")
    if top is None or top < strip: raise mf.Fail(f"[{tag}] the Boss Gate arch top is at y {top} under the top strip (bottom {strip})")
    rows.append(f"{tag} gate arch top y {top:.0f}, top strip ends y {strip:.0f}")
    if key == "desk":
        fr = pg.evaluate("()=>new Promise(res=>{const t=[];let l=performance.now();function f(n){t.push(n-l);l=n;if(t.length<150)requestAnimationFrame(f);else{t.sort((a,b)=>a-b);res(t[t.length>>1])}}requestAnimationFrame(f)})")
        rows.append(f"{tag} hub frame median {fr:.2f} ms ({1000 / fr:.0f} fps)")
    # UC-SBF32 4/6: every model station (the armory, the Pit's booth and bookie, the training yard and coach) loads lazily, nearest first, after the hero
    # stands; with all of them in, the hub still holds 60 fps on a desktop (median frame <= 17.5 ms, the rAF interval at 60 Hz plus a little)
    until(pg, "__sbfHub.models&&Object.values(__sbfHub.models).every(v=>v==='ready')", f"[{tag}] the model stations never all loaded", 45)
    order = pg.evaluate("__sbfHub.models"); rows.append(f"{tag} model stations ready: {', '.join(order)}")
    pg.wait_for_timeout(800); pg.screenshot(path=str(OUT / f"{key}_1b_hub_models.png"))
    if key == "desk":
        fr = pg.evaluate("()=>new Promise(res=>{const t=[];let l=performance.now();function f(n){t.push(n-l);l=n;if(t.length<150)requestAnimationFrame(f);else{t.sort((a,b)=>a-b);res(t[t.length>>1])}}requestAnimationFrame(f)})")
        rows.append(f"{tag} hub frame median with every model loaded {fr:.2f} ms ({1000 / fr:.0f} fps)")
        if fr > 17.5: raise mf.Fail(f"[{tag}] the hub drops under 60 fps with the models loaded: median frame {fr:.2f} ms")
    stations = pg.evaluate("(async()=>{const m=await import('./hubstations.js');return m.STATIONS.map(s=>({id:s.id,door:s.door,yaw:s.yaw}))})()")
    for i, s in enumerate(stations):
        sid = s["id"]; card, back = OPENS[sid]
        # stand inward of the door, facing it, so the prompt is the station's
        pg.evaluate(f"__sbf.lobby.place({s['door']['x'] * 0.9},{s['door']['z'] * 0.9 + (1.2 if sid == 'shrine' else 0)},{s['yaw'] + 3.14159})")
        until(pg, f"__sbfHub.near==='{sid}'", f"[{tag}] standing at the {sid} door shows no prompt for it")
        pg.wait_for_timeout(700)
        pg.screenshot(path=str(OUT / f"{key}_s{i:02d}_{sid}_door.png"))
        # aaa-hub-labels: your name tag never sits on a station label
        hit = pg.evaluate("(()=>{const t=document.querySelector('.ltag.me');if(!t||t.style.display==='none'||getComputedStyle(t).visibility==='hidden')return null;const a=t.getBoundingClientRect();"
                          "for(const e of document.querySelectorAll('.hlabel')){if(e.style.display==='none')continue;const b=e.getBoundingClientRect();if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)return e.textContent}return null})()")
        if hit: raise mf.Fail(f"[{tag}] {sid}: the name tag sits on the {hit} label")
        if touch: pg.tap("#hubAct")
        else: pg.keyboard.press("KeyE")
        opened = "!document.querySelector('#hall').hidden" if card == "hall" else f"{CARDS}.includes('{card}')"   # the pit hall is a panel inside the hub card
        until(pg, f"(()=>{opened}&&!__sbfHub.anim)()", f"[{tag}] {sid}: the action did not open {card}", 8)
        wi, wf = pg.evaluate("[__sbfHub.timing.walkIn,__sbfHub.timing.walkInFull]")
        if wi is None or wi >= 600: raise mf.Fail(f"[{tag}] {sid}: the walk-in took {wi} ms to put the screen up (must be < 600)")
        if wf >= 600: notes.append(f"{tag} {sid}: fade fully up after {wf} ms (the screen's own first frame; the walk-in itself {wi} ms)")
        pg.wait_for_timeout(1300 if sid == "armory" else 700)
        pg.screenshot(path=str(OUT / f"{key}_s{i:02d}_{sid}_open.png"))
        if touch: pg.tap(back)
        else: pg.click(back)
        until(pg, f"(()=>{{const c={CARDS};return c.length===1&&c[0]==='lobby'&&!__sbfHub.anim}})()", f"[{tag}] {sid}: BACK did not return to the hub", 8)
        b = pg.evaluate(HUB); d = ((b["x"] - s["door"]["x"]) ** 2 + (b["z"] - s["door"]["z"]) ** 2) ** 0.5
        if sid != "shrine" and d > 0.3: raise mf.Fail(f"[{tag}] {sid}: back in the hub {d:.2f} m from the door")
        rows.append(f"{tag} {sid}: prompt, walk-in {wi} ms (fade up {wf} ms) -> {card}, back at the door (walk-out {pg.evaluate('__sbfHub.timing.walkOut')} ms)")
    # UC-HUB 3c: a click (tap) on a label walks there and goes in by itself
    pg.evaluate("__sbf.lobby.place(0,6.5,3.14159)"); pg.wait_for_timeout(900)
    lab = pg.evaluate("(()=>{const e=document.querySelector('.hlabel[data-st=party]');if(!e||e.style.display==='none')return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    if not lab: raise mf.Fail(f"[{tag}] the PARTY BOARD label is not on screen from the start spot")
    if touch: pg.touchscreen.tap(lab[0], lab[1])
    else: pg.mouse.click(lab[0], lab[1])
    until(pg, f"(()=>{{const c={CARDS};return c.includes('hubsheet')&&!__sbfHub.anim}})()", f"[{tag}] clicking the PARTY BOARD label did not walk there and enter", 12)
    pg.screenshot(path=str(OUT / f"{key}_9_clicked_party.png"))
    pg.click("#hsBack") if not touch else pg.tap("#hsBack")
    until(pg, f"(()=>{{const c={CARDS};return c.length===1&&c[0]==='lobby'&&!__sbfHub.anim}})()", f"[{tag}] back from the clicked party board", 8)
    rows.append(f"{tag} click on the PARTY BOARD label walked there and entered")
    # UC-HUB 5: the pause sheet
    if touch: pg.tap("#hubMenu")
    else: pg.keyboard.press("Escape")
    until(pg, f"(()=>{{const c={CARDS};return c.length===1&&c[0]==='hubpause'}})()", f"[{tag}] the pause sheet did not open")
    pg.wait_for_timeout(500); pg.screenshot(path=str(OUT / f"{key}_8_pause.png"))
    pg.click("#hpQuit") if not touch else pg.tap("#hpQuit")
    until(pg, f"(()=>{{const c={CARDS};return c.length===1&&c[0]==='title'}})()", f"[{tag}] QUIT TO TITLE")
    ctx.close()


def main():
    from playwright.sync_api import sync_playwright
    srv = mf.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors, rows, notes = [], [], []
    only = ARG("--only")
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for k in SCREENS:
                if only and k != only: continue
                tour(br, url, k, errors, rows, notes)
        except mf.Fail as e:
            for r in rows: print("  ", r)
            print("FAIL", e); return 1
        finally:
            br.close(); srv.shutdown()
    for r in rows: print("  ", r)
    for n in notes: print("NOTE", n)
    if errors:
        for e in errors[:10]: print("ERR", e)
        print("FAIL console errors"); return 1
    print(f"PASS hub_tour: {len(rows)} checks, PNGs in {OUT}"); return 0


if __name__ == "__main__":
    sys.exit(main())
