"""Render the game's sounds to WAV files you can listen to, and measure that takes of one sound really differ (nobody listening needed).

    py void-titan/polish/tools/sound_takes.py OUTDIR [--before D:/path/to/an/older/checkout]

Everything goes through the game's own Web Audio graph in headless Chromium (OfflineAudioContext): class trims and the master compressor included.
  takes      every take of the busiest sounds: how far apart two takes are (spectrum in 24 bands + loudness envelope, dB)
  fight_*    the same seeded 5-hero fight, 20 s of its sounds (no music), through this checkout and through --before
  takes_*    the takes of one sound one after another
"""
import base64, functools, http.server, json, socketserver, struct, sys, threading, wave
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]

# the helpers every render shares
JS_COMMON = r"""
 const SR=44100;
 let seed=4242;Math.random=()=>{seed=(seed+0x6D2B79F5)|0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
 const M=await import('./sfx.js'),{BANK,createSfx}=M;
 const offline=async(secs,ch=1)=>{const oc=new OfflineAudioContext(ch,Math.ceil(secs*SR),SR),sfx=createSfx('./sfx/',{ctx:oc});sfx.unlock();
  await Promise.all(Object.keys(BANK).filter(k=>!BANK[k].from).map(k=>sfx.load(k)));return {oc,sfx}};
 const pcm=buf=>{const n=buf.length,c=buf.numberOfChannels,out=new Int16Array(n*c);for(let k=0;k<c;k++){const d=buf.getChannelData(k);for(let i=0;i<n;i++)out[i*c+k]=Math.max(-32768,Math.min(32767,d[i]*32767))}
  let s='';const u=new Uint8Array(out.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return {ch:c,b64:btoa(s)}};
"""

# 20 s of a seeded fight's sound events, by the rules view.js uses; in a checkout with takes.js its limits apply too
JS_FIGHT = "async()=>{" + JS_COMMON + r"""
 const sim=await import('./sim.js'),{VOICE,voiceKey}=await import('./voices.js');let takes=null;try{takes=await import('./takes.js')}catch(e){}
 const S=sim.newState();for(let k=0;k<5;k++)sim.addHero(S,{ch:[0,2,6,9,19][k],cpu:true});sim.pickBoss(S,'champion');const ev=[],last={},DT=1/60;let combo=0,comboT=-9;
 for(let i=0;i<30/DT&&S.phase==='play';i++){const inp={};for(const h of S.heroes)inp[h.id]=sim.cpuInput(S,h,DT);sim.step(S,DT,inp);const t=i*DT;
  for(const [k,...a] of S.fx){
   if(k==='s'){const n=a[0];if(last[n]===undefined||t-last[n]>.04){last[n]=t;const h=S.heroes.find(o=>o.id===a[1]);ev.push([t,n,{who:h&&sim.ROSTER[h.ch].n,boss:S.bossId}])}}
   else if(k==='vo'){const h=S.heroes.find(o=>o.id===a[0]);if(!h)continue;const v=VOICE[sim.ROSTER[h.ch].n],key=voiceKey(v.g,a[1]);if(BANK[key])ev.push([t+(a[2]||0),key,{rate:v.p,who:sim.ROSTER[h.ch].n}])}
   else if(k==='cp'&&a[0]===S.heroes[0].id){if(t-comboT>.7)combo=0;comboT=t;for(let c=0;c<Math.min(3,a[1].length);c++)ev.push([t+c*.04,'coin',{rate:Math.pow(2,Math.min(14,combo++)/12)}])}}
  S.fx.length=0}
 const from=5,{oc,sfx}=await offline(21),pass=takes&&takes.createLimiter();let n=0;
 for(const [t,key,o] of ev.sort((a,b)=>a[0]-b[0]))if(t>=from&&t<from+20){if(pass&&!pass(key,BANK[key].p,t))continue;sfx.play(key,{...o,at:t-from});n++}
 return {n,...pcm(await oc.startRendering())}}"""

JS_TAKES = "async(keys)=>{" + JS_COMMON + r"""
 Math.random=()=>.5;const probe=await offline(1);const out={};
 for(const key of keys){const n=probe.sfx.takeCount(key),d=probe.sfx.durOf(key)+.25,{oc,sfx}=await offline(n*d);for(let v=0;v<n;v++)sfx.play(key,{at:v*d,variant:v});
  const buf=await oc.startRendering(),x=buf.getChannelData(0),L=Math.floor(d*SR),feats=[],levels=[];
  for(let v=0;v<n;v++){const seg=x.subarray(v*L,(v+1)*L);
   // 24 log-spaced bands by Goertzel over 2048-sample frames, and the envelope in 20 ms steps
   const bands=Array.from({length:24},(_,b)=>60*Math.pow(12000/60,b/23)),E=new Array(24).fill(1e-9),N=2048;
   for(let s=0;s+N<=seg.length;s+=N)for(let b=0;b<24;b++){const w=2*Math.PI*bands[b]/SR,c=2*Math.cos(w);let p=0,q=0;for(let i=0;i<N;i++){const h=.5-.5*Math.cos(2*Math.PI*i/(N-1)),y=seg[s+i]*h+c*p-q;q=p;p=y}E[b]+=p*p+q*q-c*p*q}
   const tot=E.reduce((a,b)=>a+b,0),spec=E.map(e=>Math.max(-50,10*Math.log10(e/tot))),env=[];let loud=0;
   for(let s=0;s<seg.length;s+=882){let sq=0;for(let i=s;i<Math.min(seg.length,s+882);i++)sq+=seg[i]*seg[i];env.push(Math.max(-60,10*Math.log10(sq/882+1e-9)))}
   const W=4410;let best=1e-12;for(let s=0;s+W<=seg.length;s+=441){let sq=0;for(let i=s;i<s+W;i++)sq+=seg[i]*seg[i];if(sq/W>best)best=sq/W}
   levels.push(10*Math.log10(best));feats.push({spec,env})}
  const dist=(a,b)=>{const rms=(p,q)=>Math.sqrt(p.reduce((s,v,i)=>s+(v-q[i])**2,0)/p.length);return Math.max(rms(a.spec,b.spec),rms(a.env,b.env))};
  let min=1e9,sum=0,m=0;for(let i=0;i<n;i++)for(let j=0;j<i;j++){const q=dist(feats[i],feats[j]);min=Math.min(min,q);sum+=q;m++}
  const med=levels.slice().sort((a,b)=>a-b)[levels.length>>1];
  out[key]={takes:n,minDist:+min.toFixed(1),meanDist:+(sum/m).toFixed(1),level:+med.toFixed(1),spread:[+(Math.min(...levels)-med).toFixed(1),+(Math.max(...levels)-med).toFixed(1)],audio:pcm(buf)}}
 return out}"""

def serve(root):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def save(path, audio):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(audio["ch"]); w.setsampwidth(2); w.setframerate(44100); w.writeframes(base64.b64decode(audio["b64"]))


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    before = Path(sys.argv[sys.argv.index("--before") + 1]) if "--before" in sys.argv else None
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for name, root in [("before", before), ("after", ROOT)]:
            if not root:
                continue
            srv = serve(root); pg = br.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and errors.append(m.text[:300]))
            pg.route("**/blank.html", lambda r: r.fulfill(body="<!doctype html>", content_type="text/html")); pg.route("**/favicon.ico", lambda r: r.fulfill(body=""))
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/blank.html")
            r = pg.evaluate(JS_FIGHT); save(out / f"fight_{name}.wav", r); print(f"fight_{name}.wav: {r['n']} sounds in 20 s")
            if name == "after":
                res = pg.evaluate(JS_TAKES, ["punch", "slash", "hit_phys", "coin", "vo_m_attack", "down", "shield", "roar", "reel_tick", "town_step"])
                print("sound        takes  closest two (dB)  mean (dB)   (loudness per take: sfx_mix.py table)")
                for k, v in res.items():
                    print(f"{k:12} {v['takes']:5} {v['minDist']:12} {v['meanDist']:12}")
                for k in ["punch", "coin", "vo_m_attack"]:
                    save(out / f"takes_{k}.wav", res[k]["audio"])
            pg.close(); srv.shutdown()
        br.close()
    errors = [e for e in errors if "status of 404" not in e]   # --before has no takes.js: the probe for it is a 404
    for e in errors[:8]:
        print("ERROR", e)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
