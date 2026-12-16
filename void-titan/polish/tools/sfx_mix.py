"""Measure the sound mix: how loud every sound class is, through the game's real Web Audio graph (h-sound sound-mix).

    py void-titan/polish/tools/sfx_mix.py table [--check] [--write]   # every BANK key rendered offline through sfx.js's graph, loudness per key and class
    py void-titan/polish/tools/sfx_mix.py fight [--secs 25]            # a live 5-hero fight with the class analysers sampled every 50 ms

table: one OfflineAudioContext, every recording of every key played in turn (each in its own slot, Math.random fixed so pitch jitter is 0), the master
output (class bus -> priority bus -> compressor) K-weighted (ITU BS.1770 stage 1 + 2 filters, the same ones the files were normalised with) and cut into
400 ms blocks every 100 ms; a key's loudness is its loudest block (LUFS, momentary max) and its peak is the sample peak in dBFS. A class is the
median of its keys. --check exits 1 when an ordering target fails; --write puts the table in polish/SFX_MIX.md.
fight: the real AudioContext in headless Chromium, the class analysers (sfx.levels()) polled while 2 players and 3 CPUs fight a boss; reports
per class the loudest 400 ms RMS (unweighted dBFS) and how long it was above -60 dB. Nobody has listened to either; these are measurements.

TARGETS (authored, RJ 12-10: "voices above hits, the boss below specials"): see TARGETS below. They are the contract; sfx.js TRIM is what meets it.
"""
import functools, http.server, json, socketserver, statistics, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

GAME = Path(__file__).resolve().parents[2]
ROOT = GAME.parent
OUT = GAME / "polish" / "SFX_MIX.md"

# (name, left class, right class, margin in LU): left's median must be at least right's median + margin
TARGETS = [
    ("voices above hits", "voice", "hit", 2.0),
    ("specials above the boss", "special", "boss", 2.0),
    ("hits above movement sounds", "hit", "move", 2.5),
    ("voices above UI sounds", "voice", "ui", 2.0),
    ("voices above the music at full intensity (loudest stage)", "voice", "music_loudest", 6.0),
]

KW = r""" // K-weighting (BS.1770): RBJ high shelf (1681.97 Hz, +3.99984 dB, Q .70717) then high-pass (38.1355 Hz, Q .50033), as pyloudnorm builds them
 const sh=(()=>{const f=1681.974450955533,G=3.999843853973347,Q=.7071752369554196,A=10**(G/40),w=2*Math.PI*f/SR,c=Math.cos(w),al=Math.sin(w)/(2*Q),sa=2*Math.sqrt(A)*al;
  const b0=A*((A+1)+(A-1)*c+sa),b1=-2*A*((A-1)+(A+1)*c),b2=A*((A+1)+(A-1)*c-sa),a0=(A+1)-(A-1)*c+sa,a1=2*((A-1)-(A+1)*c),a2=(A+1)-(A-1)*c-sa;return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0]})();
 const hp=(()=>{const f=38.13547087602444,Q=.5003270373238773,w=2*Math.PI*f/SR,c=Math.cos(w),al=Math.sin(w)/(2*Q);
  const b0=(1+c)/2,b1=-(1+c),b2=(1+c)/2,a0=1+al,a1=-2*c,a2=1-al;return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0]})();
 const bq=(c,v)=>{const y=new Float64Array(v.length);let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<v.length;i++){const xi=v[i],yi=c[0]*xi+c[1]*x1+c[2]*x2-c[3]*y1-c[4]*y2;x2=x1;x1=xi;y2=y1;y1=yi;y[i]=yi}return y};
"""

TABLE_JS = r"""async()=>{
 const m=await import('./sfx.js');const {BANK,TRIM,classOf,createSfx}=m;const SR=44100;
 Math.random=()=>.5;
 const keys=Object.keys(BANK);
 // pass 1: decode on a tiny offline context to learn every recording's length
 const probe=createSfx('./sfx/',{ctx:new OfflineAudioContext(1,SR,SR)});probe.unlock();
 await Promise.all(keys.filter(k=>!BANK[k].from).map(k=>probe.load(k)));
 if(probe.broken.length)return {error:'could not load '+probe.broken.join(',')};
 const all=[];for(const k of keys){const n=probe.takeCount(k);for(let v=0;v<n;v++)all.push({k,v,d:(probe.durOf(k)||1)+.7})}   // every take of every key (takes.js)
 ${KW}
 const res={},W=Math.round(.4*SR),H=Math.round(.1*SR);let sfx=null;
 // the real render, 25 takes to an offline context (one context for every take takes many minutes)
 for(let from=0;from<all.length;from+=25){const jobs=all.slice(from,from+25);let cur=.2;for(const j of jobs){j.at=cur;cur+=j.d}
  const oc=new OfflineAudioContext(1,Math.ceil(cur*SR)+SR,SR);sfx=createSfx('./sfx/',{ctx:oc});sfx.unlock();
  await Promise.all(keys.filter(k=>!BANK[k].from).map(k=>sfx.load(k)));
  for(const j of jobs)sfx.play(j.k,{at:j.at,variant:j.v});
  const out=await oc.startRendering(),x=out.getChannelData(0);
  for(const j of jobs){const a=Math.floor(j.at*SR),z=Math.min(x.length,Math.floor((j.at+j.d)*SR)),seg=x.subarray(a,z),kw=bq(hp,bq(sh,seg));
   let best=-1e9,pk=0;for(let i=0;i<seg.length;i++){const q=Math.abs(seg[i]);if(q>pk)pk=q}
   for(let s=0;s+W<=kw.length+H;s+=H){let sq=0,n=0;for(let i=s;i<Math.min(kw.length,s+W);i++){sq+=kw[i]*kw[i];n++}const l=-.691+10*Math.log10(sq/W+1e-12);if(l>best)best=l}
   (res[j.k]=res[j.k]||{cls:classOf(j.k),v:BANK[j.k].v,p:BANK[j.k].p,L:[],pk:[]}).L.push(best);res[j.k].pk.push(20*Math.log10(pk+1e-6))}}
 return {keys:res,trim:{...TRIM},graph:sfx.graph(),broken:sfx.broken}}"""

TABLE_JS = TABLE_JS.replace('${KW}', KW)

BEFORE = """BEFORE (measured 12-10 before any trim; every class trim 1):
class     keys  median  min    max   peak
voice        9   -18.3  -19.8  -15.5   -3.1
hit         23   -22.3  -26.9  -15.3   -2.3
special     73   -16.4  -24.0  -12.5   -1.7
boss        15   -16.1  -22.8  -12.8   -1.6
move         4   -23.6  -31.5  -22.4   -7.2   (the jump/land efforts did not exist yet, so only 4 keys)
ui           6   -21.4  -28.0  -16.1   -5.3
saw          4   -16.7  -21.1  -14.3   -2.3
stinger      2   -15.3  -16.8  -13.9   -3.5
specials above the boss: -0.3 LU (the boss was LOUDER); hits above movement: +1.2 LU.
LIVE 5-hero fight, 25 s, boss trim .75 / move .7 / hit 1 / voice 1 (class analysers, loudest 400 ms RMS dBFS):
  hit -5.7, special -7.6, boss -10.9, voice -11.1, stinger -14.4, ui -16.4, move -23.5, music -25.7
  -> hits (17 a second, overlapping) were 5.4 dB LOUDER than the voices: the table said voices were above hits, the fight said the opposite."""

MUSIC_JS = r"""async()=>{
 const {createSfx,TRIM}=await import('./sfx.js'),{STAGES,gainFor,cutoffFor}=await import('./music.js');const SR=44100,SECS=62,res={};Math.random=()=>.5;
 ${KW}
 const W=Math.round(.4*SR),H=Math.round(.1*SR);
 // each stage's recording (jukebox/songs/music), its first minute, through the low-pass and level music.js gives it at that intensity and the real music bus
 for(const st in STAGES){const r=await fetch('../jukebox/songs/music/'+STAGES[st].file);if(!r.ok)return {error:STAGES[st].file+': HTTP '+r.status};
  const rec=await new OfflineAudioContext(1,1,SR).decodeAudioData(await r.arrayBuffer());
  for(const I of [.35,.65,1]){
  const oc=new OfflineAudioContext(1,SR*SECS,SR),sfx=createSfx('./sfx/',{ctx:oc}),o=sfx.musicOut();
  const src=oc.createBufferSource(),lp=oc.createBiquadFilter(),lv=oc.createGain();src.buffer=rec;src.loop=true;
  lp.type='lowpass';lp.frequency.value=cutoffFor(I);lv.gain.value=gainFor(I);src.connect(lp);lp.connect(lv);lv.connect(o.dest);src.start();
  const x=(await oc.startRendering()).getChannelData(0),kw=bq(hp,bq(sh,x.subarray(SR*2)));
  let best=-1e9,sum=0,nb=0,pk=0;for(let i=0;i<x.length;i++)pk=Math.max(pk,Math.abs(x[i]));
  for(let s=0;s+W<=kw.length;s+=H){let sq=0;for(let i=s;i<s+W;i++)sq+=kw[i]*kw[i];const l=-.691+10*Math.log10(sq/W+1e-12);best=Math.max(best,l);sum+=sq/W;nb++}
  res[st+'@'+I]={max:best,mean:-.691+10*Math.log10(sum/nb+1e-12),peak:20*Math.log10(pk+1e-6)}}}
 return {music:res,trim:TRIM.music}}"""
MUSIC_JS = MUSIC_JS.replace('${KW}', KW)

FAKE_PAD = """window.__pulses=[];{const pad={index:0,id:'fake pad',connected:true,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0],
 vibrationActuator:{playEffect:(k,p)=>{window.__pulses.push([Math.round(performance.now()),k,p]);return Promise.resolve('complete')}}};navigator.getGamepads=()=>[pad]}"""

FIGHT_JS = r"""async([secs])=>{
 const m=await import('./sim.js');const A=__sbf.app,sfx=(await import('./sfx.js')).sfx;
 A.role='local';A.mode='couch';__sbf.startLocal([0,1],3);await new Promise(r=>setTimeout(r,400));await __sbf.view.loadBoss('champion');
 if(!m.pickBoss(A.S,'champion'))return {error:'pick failed'};
 sfx.unlock();await new Promise(r=>setTimeout(r,2500));
 const names={},orig=sfx.play,{classOf}=await import('./sfx.js');sfx.play=(n,o)=>{names[n]=(names[n]||0)+1;return orig(n,o)};
 const keys=['a','s0','s1','s2','hv'],ev=[];const t0=performance.now();const mx={},on={},rows=[];let n=0,ticks=0;
 const iv=setInterval(()=>{ticks++;const k=keys[ticks%keys.length];for(const s of [0,1]){__sbf.press(s,k,true);setTimeout(()=>__sbf.press(s,k,false),120)}},350);
 const press=setInterval(()=>{for(const s of [0,1]){__sbf.press(s,ticks%2?'r':'l',true);setTimeout(()=>__sbf.press(s,ticks%2?'r':'l',false),300)}},900);
 while(performance.now()-t0<secs*1000){await new Promise(r=>setTimeout(r,50));const L=sfx.levels();n++;
  for(const c in L){const v=L[c].rms;rows.push([c,v]);(mx[c]=mx[c]||[]).push(v);if(v>-60)on[c]=(on[c]||0)+1}}
 clearInterval(iv);clearInterval(press);
 const out={};for(const c in mx){const a=mx[c];let best=-1e9;for(let i=0;i+8<=a.length;i++){const w=a.slice(i,i+8).reduce((s,v)=>s+10**(v/10),0)/8;best=Math.max(best,10*Math.log10(w))}
  out[c]={loudest400:best,activeSecs:(on[c]||0)*.05}}
 const byClass={};for(const k in names){const c=classOf(k);byClass[c]=(byClass[c]||0)+names[k]}
 const eff=Object.fromEntries(Object.entries(names).filter(([k])=>/^vo_._(jump|land)$/.test(k)));
 const log=__sbf.view.rumble.log,why={};for(const p of log)why[p.why]=(why[p.why]||0)+1;
 return {played:byClass,efforts:eff,rumble:{pulses:window.__pulses.length,logged:log.length,why,maxStrong:Math.max(0,...log.map(p=>p.strong))},music:__sbf.view.music.graph(),polls:n,heroes:A.S.heroes.length,boss:A.S.boss.hp/A.S.boss.max,classes:out,graph:sfx.graph(),ctxState:sfx.ctx()&&sfx.ctx().state}}"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def table():
    srv, url = serve()
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        try:
            pg = br.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            r = pg.evaluate(TABLE_JS)
            mj = pg.evaluate(MUSIC_JS)
            if "error" in mj:
                raise SystemExit(mj["error"])
            r["music"] = mj["music"]
        finally:
            br.close(); srv.shutdown()
    if "error" in r:
        raise SystemExit(r["error"])
    if errs:
        raise SystemExit("page errors: " + "; ".join(errs[:3]))
    return r


def summarise(r):
    by = {}
    for k, d in r["keys"].items():
        d["lufs"] = statistics.mean(d["L"]); d["peak"] = max(d["pk"]); d["spread"] = max(d["L"]) - min(d["L"])
        by.setdefault(d["cls"], []).append((k, d))
    cls = {}
    for c, rows in by.items():
        ls = [d["lufs"] for _, d in rows]
        cls[c] = {"n": len(rows), "median": statistics.median(ls), "min": min(ls), "max": max(ls), "peak": max(d["peak"] for _, d in rows),
                  "loudest": max(rows, key=lambda kd: kd[1]["lufs"])[0], "quietest": min(rows, key=lambda kd: kd[1]["lufs"])[0]}
    m = r["music"]
    full = [v["max"] for k, v in m.items() if k.endswith("@1")]
    cls["music"] = {"n": len(m), "median": statistics.median(full), "min": min(full), "max": max(full), "peak": max(v["peak"] for v in m.values()),
                    "loudest": max((k for k in m if k.endswith("@1")), key=lambda k: m[k]["max"]), "quietest": min((k for k in m if k.endswith("@1")), key=lambda k: m[k]["max"])}
    return cls


def verdicts(cls):
    out = []
    for name, a, b, margin in TARGETS:
        d = cls[a]["median"] - (cls["music"]["max"] if b == "music_loudest" else cls[b]["median"])
        out.append((name, a, b, margin, d, d >= margin))
    return out


def report(r, cls, vs):
    lines = ["class     keys  median  min    max   peak  loudest / quietest key (LUFS-M, momentary max, per class median of keys)"]
    order = ["voice", "hit", "special", "boss", "move", "saw", "ui", "stinger", "music"]
    for c in order:
        if c in cls:
            x = cls[c]
            lines.append(f"{c:9s} {x['n']:4d} {x['median']:7.1f} {x['min']:6.1f} {x['max']:6.1f} {x['peak']:6.1f}  {x['loudest']} / {x['quietest']}")
    lines.append("trim: " + ", ".join(f"{k} {v:g}" for k, v in r["trim"].items()))
    for name, a, b, margin, d, ok in vs:
        lines.append(f"{'PASS' if ok else 'FAIL'}  {name}: {a} - {b} = {d:+.1f} LU (needs >= {margin:g})")
    return "\n".join(lines)


def fight(secs):
    srv, url = serve()
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 960, "height": 480})
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.add_init_script(FAKE_PAD)
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            pg.mouse.click(400, 300)   # the first input unlocks the AudioContext
            r = pg.evaluate(FIGHT_JS, [secs])
        finally:
            br.close(); srv.shutdown()
    if errs:
        print("page errors:", errs[:3])
    return r


def main():
    a = sys.argv[1:]
    if not a or a[0] not in ("table", "fight"):
        raise SystemExit(__doc__)
    if a[0] == "fight":
        secs = float(a[a.index("--secs") + 1]) if "--secs" in a else 25
        r = fight(secs)
        if "error" in r:
            raise SystemExit(r["error"])
        print(f"fight: {r['heroes']} heroes, {r['polls']} polls, context {r['ctxState']}, boss at {r['boss']:.0%}")
        print("sounds played by class:", r["played"], "| jump/land efforts:", r["efforts"])
        print("rumble (a fake pad with a recording vibrationActuator):", r["rumble"])
        print("music:", r["music"])
        print("class      loudest 400 ms RMS (dBFS)   seconds above -60 dB")
        for c, v in sorted(r["classes"].items(), key=lambda kv: -kv[1]["loudest400"]):
            print(f"{c:9s}  {v['loudest400']:8.1f}   {v['activeSecs']:6.1f}")
        if "--write" in a:
            NL = chr(10)
            rows = NL.join(f"| {c} | {v['loudest400']:.1f} | {v['activeSecs']:.1f} |" for c, v in sorted(r["classes"].items(), key=lambda kv: -kv[1]["loudest400"]))
            head = (f"# Live 5-hero fight, {secs:g} s (measured, nobody has listened)" + NL*2 + "`py void-titan/polish/tools/sfx_mix.py fight --write`: 2 players + 3 CPUs against the first boss, the real "
                    "AudioContext, the class analysers polled every 50 ms. Loudest 400 ms RMS in dBFS before the master compressor." + NL*2)
            body = (f"Sounds played by class: {r['played']}" + NL*2 + f"Jump/land efforts heard: {r['efforts']}" + NL*2 + f"Rumble pulses sent to a fake pad: {r['rumble']}" + NL*2 + f"Music: {r['music']}" + NL*2
                    + "| class | loudest 400 ms RMS dBFS | seconds above -60 dB |" + NL + "|---|---|---|" + NL + rows + NL)
            (GAME / "polish" / "SFX_FIGHT.md").write_text(head + body, encoding="utf-8")
            print("wrote polish/SFX_FIGHT.md")
        return
    r = table()
    cls = summarise(r)
    vs = verdicts(cls)
    txt = report(r, cls, vs)
    print(txt)
    if "--write" in a:
        rows = sorted(r["keys"].items(), key=lambda kv: (kv[1]["cls"], -kv[1]["lufs"]))
        with open(OUT, "w", encoding="utf-8") as f:
            f.write("# Sound mix (measured, nobody has listened)\n\nGenerated by `polish/tools/sfx_mix.py table --write`. LUFS-M = the loudest 400 ms block of the key through the "
                    "real graph (class bus, priority bus, master compressor), K-weighted. Targets are in sfx_mix.py TARGETS; the class TRIM values are in sfx.js.\n\n```\n" + txt + "\n```\n\n")
            f.write("## Before the mix pass\n\n```\n" + BEFORE + "\n```\n\n")
            f.write("| key | class | v | takes | LUFS-M (mean of takes) | loudest - quietest take (LU) | peak dBFS |\n|---|---|---|---|---|---|---|\n")
            for k, d in rows:
                f.write(f"| {k} | {d['cls']} | {d['v']} | {len(d['L'])} | {d['lufs']:.1f} | {d['spread']:.1f} | {d['peak']:.1f} |\n")
        print("wrote", OUT)
    if "--check" in a and not all(v[-1] for v in vs):
        sys.exit(1)


if __name__ == "__main__":
    main()
