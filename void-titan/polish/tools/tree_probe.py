"""R9.2 optimisation tree probe: one real fight (Champion vs 3 CPU heroes, like perf_profile.py), two windows.

    py void-titan/polish/tools/tree_probe.py OUT.json [--query ?x] [--frames 300] [--boss champion] [--shot PNG]

  A  untouched frame timing (nothing wrapped but the timers): view.render, composer.render, draw calls, triangles, per frame, median.
     This is the number every step is judged by.
  G  attribution (renderBufferDirect is wrapped, so it is a little slower): per render context (shadow map, god-ray occlusion, main scene,
     each post pass) the draw calls and CPU ms; per object group inside the main scene and the shadow map the draw calls and CPU ms in the
     draw call itself; the scene matrix walk; object counts.
The test server sends COOP/COEP so performance.now() has 5 us resolution (checked and printed as timer_res_ms), which makes per-draw timing meaningful.
"""
import sys, json, threading, functools, http.server, socketserver, argparse, statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).parent))
from perf_profile import START, IMMORTAL, ROOT, WINDOW_A

WINDOW_G = r"""(n)=>new Promise(res=>{const V=__sbf.view.showcase,sc=V.scene,cp=V.composer,R=cp.renderer,SM=R.shadowMap;
 const groupOf=window.__treeGroup;let ctx='none';
 const A={};const add=(k,ms,n)=>{const a=A[k]||(A[k]={n:0,ms:0});a.n+=n;a.ms+=ms};
 const un=[];const wrap=(o,key,fn)=>{const f=o[key];o[key]=fn(f);un.push(()=>{o[key]=f})};
 wrap(R,'renderBufferDirect',f=>function(cam,scene,geo,mat,obj,grp){const t=performance.now();const r=f.apply(this,arguments);const d=performance.now()-t;add('draw|'+ctx+'|'+groupOf(obj),d,1);return r});
 wrap(R,'render',f=>function(scene,cam){const prev=ctx;if(scene===sc)ctx=sc.overrideMaterial?'occlusion':'main';else if(ctx==='none')ctx='other';const c0=R.info.render.calls;const t=performance.now();const r=f.apply(this,arguments);add('render|'+ctx,performance.now()-t,1);ctx=prev;return r});
 wrap(SM,'render',f=>function(){const prev=ctx;ctx='shadow';const t=performance.now();const r=f.apply(this,arguments);add('shadowmap|total',performance.now()-t,1);ctx=prev;return r});
 cp.passes.forEach((p,i)=>wrap(p,'render',f=>function(){const prev=ctx;if(!p.isRenderPass)ctx='post:'+p.constructor.name+i;const t=performance.now();const r=f.apply(this,arguments);add('pass|'+i+':'+p.constructor.name,performance.now()-t,1);ctx=prev;return r}));
 wrap(cp,'render',f=>function(){const t=performance.now();const r=f.apply(this,arguments);add('composer|total',performance.now()-t,1);return r});
 wrap(V,'draw',f=>f);
 wrap(sc,'updateMatrixWorld',f=>function(){const t=performance.now();const r=f.apply(this,arguments);add('matrixwalk|scene',performance.now()-t,1);return r});
 let k=0;const f=()=>{if(++k<=n)requestAnimationFrame(f);else{un.reverse().forEach(u=>u());
  let objs=0,vis=0,mesh=0,meshvis=0,noauto=0,cast=0,recv=0,lights=0,castlights=0,mats=new Set(),progs=R.info.programs.length;
  sc.traverse(o=>{objs++;if(o.visible)vis++;if(o.isMesh||o.isSprite||o.isPoints||o.isLine){mesh++;if(o.visible)meshvis++;if(o.castShadow)cast++;if(o.receiveShadow)recv++}if(!o.matrixAutoUpdate)noauto++;if(o.isLight){lights++;if(o.castShadow)castlights++}});
  const out={frames:n,counts:{objects:objs,visible:vis,drawables:mesh,drawables_visible:meshvis,casters:cast,receivers:recv,lights,shadow_lights:castlights,matrixAutoUpdate_false:noauto,programs:progs,sceneMatrixAutoUpdate:sc.matrixWorldAutoUpdate},rows:{}};
  for(const key in A)out.rows[key]={per_frame_n:+(A[key].n/n).toFixed(2),per_frame_ms:+(A[key].ms/n).toFixed(4),us_each:A[key].n?+(1000*A[key].ms/A[key].n).toFixed(1):0};
  res(out)}};requestAnimationFrame(f)})"""

PRELUDE = r"""()=>{const V=__sbf.view.showcase,sc=V.scene;const gcache=new WeakMap();
 const classify=(root,k)=>{if(root===V.bossRoot)return 'boss';
  if(root.isSprite)return 'sprites (text, nebula)';if(root.isPoints)return 'stars';
  if(root.isInstancedMesh)return root.name==='goreDeck'?'gore decals (instanced)':root.material.type==='ShaderMaterial'?'gore/fx (instanced shader)':'view particles + debris (instanced)';
  if(root.isMesh){if(root.material.type==='ShaderMaterial')return 'fx batches, beams, splats (ShaderMaterial)';return k<46?'arena set (deck, trims, parapet, posts, pylons)':'hero/mob markers, misc basic meshes'}
  let m=0,cast=0,box=0,skin=0;root.traverse(x=>{if(x.isMesh){m++;if(x.castShadow)cast++;if(x.geometry.type==='BoxGeometry')box++;if(x.isSkinnedMesh)skin++}});
  if(m>=30&&!cast)return 'stage deco (background set)';if(cast&&box>=m/2)return 'platforms';if(cast||skin)return 'characters (heroes, minions)';return 'hero/mob markers, misc basic meshes'};
 window.__treeGroup=o=>{let r=o;while(r.parent&&r.parent!==sc)r=r.parent;if(r.parent!==sc)return 'not in scene';let g=gcache.get(r);if(!g){g=classify(r,sc.children.indexOf(r));gcache.set(r,g)}return g};
 window.__treeHide=(name)=>{let n=0;for(const c of sc.children){if(window.__treeGroup(c).startsWith(name)){c.visible=false;n++}}return n};
 window.__treeNoShadow=()=>{sc.traverse(o=>{if(o.isLight&&o.castShadow)o.castShadow=false})};
 for(const c of sc.children)window.__treeGroup(c);return 'ok'}"""

TIMER = "()=>{const a=performance.now();let b=a;while(b===a)b=performance.now();return [self.crossOriginIsolated,b-a]}"

def run(query, frames, boss, shot, hide=(), noshadow=False, freeze=False, quiet_fx=False):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
        def end_headers(self):
            self.send_header("Cross-Origin-Opener-Policy", "same-origin"); self.send_header("Cross-Origin-Embedder-Policy", "require-corp"); super().end_headers()
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html" + query
    errors, res = [], {"query": query}
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"])
        try:
            ctx = br.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1); pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e))); pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}))")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfFx&&window.__sbfFx.doc&&window.__sbfWarm", timeout=90000)
            res["timer_isolated_res_ms"] = pg.evaluate(TIMER)
            r = pg.evaluate(START.replace("'champion'", f"'{boss}'"))
            if r != "ok": print("FAILED", r); sys.exit(2)
            for _ in range(12): pg.wait_for_timeout(500); pg.evaluate(IMMORTAL)
            if freeze:
                pg.evaluate("()=>{__sbf.app.paused=true}"); pg.wait_for_timeout(3500); res["frozen"] = True
                if quiet_fx: pg.evaluate("()=>{__sbfFx.update=()=>{};__sbfFx.timeScale=0}")
            pg.evaluate(PRELUDE)
            for h in hide: res.setdefault("hidden", {})[h] = pg.evaluate("(n)=>__treeHide(n)", h)
            if noshadow: pg.evaluate("()=>__treeNoShadow()"); res["noshadow"] = True
            if hide or noshadow:
                for _ in range(8): pg.wait_for_timeout(500); pg.evaluate(IMMORTAL)
            res["A"] = pg.evaluate(WINDOW_A, frames); pg.evaluate(IMMORTAL)
            if shot: pg.screenshot(path=shot)
            res["G"] = pg.evaluate(WINDOW_G, min(frames, 150)); res["live_particles"] = pg.evaluate("__sbfFx.live")
            ctx.close()
        finally:
            br.close(); srv.shutdown()
    res["page_errors"] = errors[:8]
    return res

def show(res):
    A = res["A"]
    print("timer", res["timer_isolated_res_ms"], " A:", {k: A[k]["med"] for k in ("frame", "view", "comp", "fx", "gore", "calls", "tris", "live")})
    G = res["G"]; print("counts", G["counts"])
    rows = G["rows"]
    print("-- contexts (per frame): n, ms");
    for k in sorted(rows):
        if k.split("|")[0] in ("render", "shadowmap", "pass", "composer", "matrixwalk"): print(f"   {k:34s} n {rows[k]['per_frame_n']:7.2f}  ms {rows[k]['per_frame_ms']:8.4f}")
    print("-- draws by context|group (per frame): n, ms, us each")
    for k in sorted(rows, key=lambda x: -rows[x]["per_frame_ms"]):
        if k.startswith("draw|"): print(f"   {k[5:]:80s} n {rows[k]['per_frame_n']:7.2f}  ms {rows[k]['per_frame_ms']:8.4f}  {rows[k]['us_each']:6.1f}us")

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--query", default=""); ap.add_argument("--frames", type=int, default=300)
    ap.add_argument("--boss", default="champion"); ap.add_argument("--shot", default=None); ap.add_argument("--quiet", action="store_true"); ap.add_argument("--hide", action="append", default=[]); ap.add_argument("--noshadow", action="store_true"); ap.add_argument("--freeze", action="store_true"); ap.add_argument("--quietfx", action="store_true")
    a = ap.parse_args(); res = run(a.query, a.frames, a.boss, a.shot, a.hide, a.noshadow, a.freeze, a.quietfx)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True); Path(a.out).write_text(json.dumps(res, indent=1))
    if not a.quiet: show(res)
    if res["page_errors"]: print("PAGE ERRORS", res["page_errors"]); sys.exit(1)
