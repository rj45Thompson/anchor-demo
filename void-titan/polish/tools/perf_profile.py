"""Where a fight's frame goes, per subsystem (PERF_WASM_WEBGPU.md reads this).

    py void-titan/polish/tools/perf_profile.py [OUT.json] [--query ?webgpu] [--frames 300]

One headless Chromium (desktop path, 1600x900, dpr 1), a fight against the Champion with 3 CPU heroes (the local hero is switched to
CPU so nobody idles), all heroes made unkillable so the fight keeps going. After 6 s of fighting, three windows of --frames frames:

  A  inclusive CPU time per call (performance.now around the call, no GPU wait):
       view.render total, fx.update, gore.frame, composer.render (three.js CPU submit), draw calls + triangles per frame
  B  CPU sampling profile (CDP Profiler, 100 us) over the same kind of window: self time grouped by script file, top functions
  C  per post pass: gl.finish() before and after each pass's render, so each number is that pass's CPU + GPU, serialised
     (the GPU is made to wait, so C's total is above A's; it says which pass costs, not the frame time)

The sim step is not on this page's call graph as a wrappable function (main.js imports it), so it is read from window B by file
(sim.js self time) and measured on its own in node by sim_bench.mjs.
"""
import sys, json, threading, functools, http.server, socketserver, argparse
from collections import defaultdict
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]

START = """async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],2);
 await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';
 for(const h of A.S.heroes){h.cpu=true}return 'ok'}"""
IMMORTAL = "()=>{for(const h of __sbf.app.S.heroes){h.hp=h.maxHp=99999;h.inv=999;h.down=false}}"

WINDOW_A = """(n)=>new Promise(res=>{const V=__sbf.view,F=__sbfFx,G=__sbfGore,cp=V.showcase.composer,R=cp.renderer;
 const t={view:[],fx:[],gore:[],comp:[],frame:[],calls:[],tris:[],live:[]};let calls=0,tris=0;
 const wrap=(o,k,arr)=>{const f=o[k];o[k]=function(...a){const s=performance.now();const r=f.apply(this,a);arr.push(performance.now()-s);return r};return()=>{o[k]=f}};
 const r0=R.render;R.render=function(...a){const o=r0.apply(this,a);calls+=R.info.render.calls;tris+=R.info.render.triangles;return o};
 const un=[wrap(V,'render',t.view),wrap(F,'update',t.fx),wrap(G,'frame',t.gore),wrap(cp,'render',t.comp)];
 let l=performance.now(),k=0;
 const f=now=>{t.frame.push(now-l);l=now;t.calls.push(calls);t.tris.push(tris);calls=0;tris=0;t.live.push(F.live);
  if(++k<n)requestAnimationFrame(f);else{un.forEach(u=>u());R.render=r0;
   const q=(v,p)=>{v=v.slice(1).sort((a,b)=>a-b);return +v[Math.min(v.length-1,Math.floor(v.length*p))].toFixed(3)};
   const out={};for(const key in t)out[key]={med:q(t[key],.5),p90:q(t[key],.9),n:t[key].length};res(out)}};
 requestAnimationFrame(f)})"""

WINDOW_C = """(n)=>new Promise(res=>{const cp=__sbf.view.showcase.composer,R=cp.renderer,gl=R.getContext();const per={},un=[];
 cp.passes.forEach((p,i)=>{const key=i+':'+p.constructor.name;per[key]=[];const f=p.render;p.render=function(...a){gl.finish();const s=performance.now();const o=f.apply(this,a);gl.finish();per[key].push(performance.now()-s);return o};un.push(()=>{p.render=f})});
 const all=[];const c0=cp.render;cp.render=function(...a){gl.finish();const s=performance.now();const o=c0.apply(this,a);gl.finish();all.push(performance.now()-s);return o};un.push(()=>{cp.render=c0});
 let k=0;const f=()=>{if(++k<n)requestAnimationFrame(f);else{un.forEach(u=>u());const q=(v,p)=>{v=v.slice().sort((a,b)=>a-b);return v.length?+v[Math.min(v.length-1,Math.floor(v.length*p))].toFixed(3):null};
  const out={composer_finish:{med:q(all,.5),p90:q(all,.9)}};for(const k2 in per)out[k2]={med:q(per[k2],.5),p90:q(per[k2],.9),n:per[k2].length};res(out)}};requestAnimationFrame(f)})"""


def profile_window(pg, cdp, ms):
    cdp.send("Profiler.enable"); cdp.send("Profiler.setSamplingInterval", {"interval": 100}); cdp.send("Profiler.start")
    pg.wait_for_timeout(ms)
    prof = cdp.send("Profiler.stop")["profile"]
    nodes = {n["id"]: n for n in prof["nodes"]}
    dts = prof["timeDeltas"]; samples = prof["samples"]
    self_us = defaultdict(float)
    for sid, dt in zip(samples, dts):
        self_us[sid] += dt
    by_file, by_fn = defaultdict(float), defaultdict(float)
    for nid, us in self_us.items():
        cf = nodes[nid]["callFrame"]; url = cf["url"].split("/")[-1] or ("(" + cf["functionName"] + ")" if cf["functionName"] else "(native)")
        by_file[url] += us
        by_fn[f'{url}:{cf["functionName"] or "(anon)"}:{cf["lineNumber"] + 1}'] += us
    total = sum(self_us.values())
    wall = (prof["endTime"] - prof["startTime"])
    top = lambda d, n: [(k, round(v / 1000, 1), round(100 * v / total, 1)) for k, v in sorted(d.items(), key=lambda x: -x[1])[:n]]
    return {"wall_ms": round(wall / 1000, 1), "sampled_ms": round(total / 1000, 1), "by_file": top(by_file, 16), "top_functions": top(by_fn, 30)}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("out", nargs="?", default=str(ROOT / "void-titan/polish/out/perf_profile.json"))
    ap.add_argument("--query", default=""); ap.add_argument("--frames", type=int, default=300); ap.add_argument("--chrome", action="store_true")
    a = ap.parse_args()

    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html" + a.query
    errors, res = [], {"query": a.query}
    with sync_playwright() as p:
        kw = dict(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit", "--enable-unsafe-webgpu"])
        if a.chrome: kw["channel"] = "chrome"
        br = p.chromium.launch(**kw)
        try:
            ctx = br.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}))")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfFx&&window.__sbfFx.doc&&window.__sbfWarm", timeout=90000)
            res["gpu"] = pg.evaluate("()=>{const gl=__sbf.view.showcase.composer.renderer.getContext();const e=gl.getExtension&&gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):String(gl.constructor.name)}")
            r = pg.evaluate(START)
            if r != "ok": print("FAILED", r); sys.exit(2)
            for _ in range(12): pg.wait_for_timeout(500); pg.evaluate(IMMORTAL)
            res["A_inclusive_cpu_ms"] = pg.evaluate(WINDOW_A, a.frames); pg.evaluate(IMMORTAL)
            cdp = ctx.new_cdp_session(pg)
            res["B_cpu_profile"] = profile_window(pg, cdp, 4000); pg.evaluate(IMMORTAL)
            res["C_per_pass_cpu_plus_gpu_ms"] = pg.evaluate(WINDOW_C, min(150, a.frames))
            res["particles_live_end"] = pg.evaluate("__sbfFx.live")
            ctx.close()
        finally:
            br.close(); srv.shutdown()
    res["page_errors"] = errors[:10]
    out = Path(a.out); out.parent.mkdir(parents=True, exist_ok=True); out.write_text(json.dumps(res, indent=1))
    A = res["A_inclusive_cpu_ms"]
    print("GPU:", res["gpu"])
    for k, v in A.items(): print(f"A {k:6s} med {v['med']:9.3f}  p90 {v['p90']:9.3f}")
    print("B by file (self ms over", res["B_cpu_profile"]["wall_ms"], "ms wall):")
    for k, ms, pc in res["B_cpu_profile"]["by_file"]: print(f"   {k:40s} {ms:8.1f} ms {pc:5.1f}%")
    print("B top functions:")
    for k, ms, pc in res["B_cpu_profile"]["top_functions"][:20]: print(f"   {k:60s} {ms:8.1f} ms {pc:5.1f}%")
    for k, v in res["C_per_pass_cpu_plus_gpu_ms"].items(): print(f"C {k:28s} med {v['med']}  p90 {v['p90']}")
    if errors: print("PAGE ERRORS:", errors[:6]); sys.exit(1)


if __name__ == "__main__":
    main()
