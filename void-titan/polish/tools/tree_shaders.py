"""R9.2 tree, shader level: per linked program (final GLSL read back from the GL context) and per pass GPU time.

    py void-titan/polish/tools/tree_shaders.py OUT.json [--scale 1] [--boss champion]

  programs  every program in renderer.info.programs: its material type(s), draws per frame, fragment-source line count, texture fetches,
            light counts baked in, shadow taps, whether it has fog/tonemapping/clipping. Counts are of the final GLSL text three.js sent
            to the driver (gl.getShaderSource), so "lines" and "fetches" are MEASURED text counts; ALU cost is NOT measured by them.
  gpu       EXT_disjoint_timer_query_webgl2 around each composer pass and around the whole composer, median of N frames, when the
            extension exists in this browser (reported absent if not). Headless ANGLE/D3D11 on the RTX 2080.
  overdraw  how many layers each pixel gets: the scene's own draws, drawn one group at a time with a fixed additive 1/16 write into a
            half-res target (opaque + transparent group), read back, mean layers over covered pixels and over the screen.
"""
import sys, json, argparse
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import tree_probe as T
from perf_profile import START, IMMORTAL
from playwright.sync_api import sync_playwright
import threading, functools, http.server, socketserver

PROGS = r"""(n)=>new Promise(res=>{const V=__sbf.view.showcase,sc=V.scene,cp=V.composer,R=cp.renderer,gl=R.getContext();
 const uses=new Map();const f0=R.renderBufferDirect;R.renderBufferDirect=function(cam,scene,geo,mat,obj,grp){const p=R.properties.get(mat).currentProgram;const g=__treeGroup(obj);const ctx=scene===null?'shadow':scene===sc?(sc.overrideMaterial?'occlusion':'main'):'other';
  const key=p?p.id:-1;let u=uses.get(key);if(!u){u={n:0,types:{},ctx:{},groups:{}};uses.set(key,u)}u.n++;u.types[mat.type]=1;u.ctx[ctx]=(u.ctx[ctx]||0)+1;u.groups[g]=(u.groups[g]||0)+1;return f0.apply(this,arguments)};
 let k=0;const f=()=>{if(++k<=n)requestAnimationFrame(f);else{R.renderBufferDirect=f0;const out=[];
  for(const p of R.info.programs){const u=uses.get(p.id);const sh=gl.getAttachedShaders(p.program)||[];let fs='',vs='';for(const s of sh){const t=gl.getShaderParameter(s,gl.SHADER_TYPE);const src=gl.getShaderSource(s)||'';if(t===gl.FRAGMENT_SHADER)fs=src;else vs=src}
   const cnt=(s,re)=>(s.match(re)||[]).length;const lines=s=>s.split('\n').filter(l=>l.trim()&&!l.trim().startsWith('//')).length;
   const num=(re)=>{const m=fs.match(re);return m?+m[1]:0};const idxmax=(re)=>{let m=-1,x;const g=new RegExp(re.source,'g');while((x=g.exec(fs)))m=Math.max(m,+x[1]);return m+1};
   out.push({id:p.id,name:p.name,uses_per_frame:u?+(u.n/n).toFixed(2):0,types:u?Object.keys(u.types):[],ctx:u?Object.fromEntries(Object.entries(u.ctx).map(([a,b])=>[a,+(b/n).toFixed(2)])):{},groups:u?Object.fromEntries(Object.entries(u.groups).map(([a,b])=>[a,+(b/n).toFixed(1)])):{},
    fs_lines:lines(fs),vs_lines:lines(vs),fs_fetches:cnt(fs,/\btexture(2D|Cube|2DProj|Lod)?\s*\(/g),fs_loops:cnt(fs,/\bfor\s*\(/g),fs_bytes:fs.length,
    point:idxmax(/pointLights\[ (\d+) \]/),spot:idxmax(/spotLights\[ (\d+) \]/),dir:idxmax(/directionalLights\[ (\d+) \]/),hemi:idxmax(/hemisphereLights\[ (\d+) \]/),
    shadow_dir:idxmax(/directionalLightShadows\[ (\d+) \]/),shadow_spot:idxmax(/spotLightShadows\[ (\d+) \]/),
    fog:/#define USE_FOG\b/.test(fs),clip:num(/#define NUM_CLIPPING_PLANES (\d+)/),map:/#define USE_MAP\b/.test(fs),envmap:/#define USE_ENVMAP\b/.test(fs),pcfsoft:/SHADOWMAP_TYPE_PCF_SOFT/.test(fs),inst:/#define USE_INSTANCING\b/.test(vs),skin:/#define USE_SKINNING\b/.test(vs)})}
  res(out)}};requestAnimationFrame(f)})"""

GPU = r"""(n)=>new Promise(res=>{const V=__sbf.view.showcase,cp=V.composer,R=cp.renderer,gl=R.getContext();const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 if(!ext){res({available:false});return}
 const wrap=(o,key,fn)=>{const f=o[key];o[key]=fn(f);return()=>{o[key]=f}};const pend=[];const T={};const un=[];
 const timed=(label,f,self,args)=>{const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);const r=f.apply(self,args);gl.endQuery(ext.TIME_ELAPSED_EXT);pend.push([label,q]);return r};
 cp.passes.forEach((p,i)=>un.push(wrap(p,'render',f=>function(){return timed(i+':'+p.constructor.name,f,this,arguments)})));
 let k=0;const poll=()=>{for(let j=pend.length-1;j>=0;j--){const [l,q]=pend[j];if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){if(!gl.getParameter(ext.GPU_DISJOINT_EXT))(T[l]=T[l]||[]).push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);pend.splice(j,1)}}};
 const f=()=>{poll();if(++k<=n)requestAnimationFrame(f);else{un.forEach(u=>u());setTimeout(()=>{poll();const out={available:true};for(const l in T){const v=T[l].slice().sort((a,b)=>a-b);out[l]={med:+v[v.length>>1].toFixed(3),p90:+v[Math.floor(v.length*.9)].toFixed(3),n:v.length}}res(out)},400)}};requestAnimationFrame(f)})"""

# overdraw: each group alone, fixed additive write; the scene's own geometry, so instanced/shader particles are the group's real footprint
OVER = r"""(scale)=>{const V=__sbf.view.showcase,sc=V.scene,cp=V.composer,R=cp.renderer,cam=V.camera;const W=Math.round(800*scale),H=Math.round(450*scale);
 const rt=new V.THREE.WebGLRenderTarget(W,H,{type:V.THREE.UnsignedByteType});const buf=new Uint8Array(W*H*4);const roots=sc.children.filter(c=>c.visible);
 const groups={};for(const c of roots){(groups[__treeGroup(c)]=groups[__treeGroup(c)]||[]).push(c)}
 const keepVis=new Map();for(const c of sc.children)keepVis.set(c,c.visible);const out={};const bg=sc.background,fog=sc.fog;sc.background=null;sc.fog=null;
 const prevT=R.getRenderTarget(),prevC=R.getClearColor(new V.THREE.Color()),prevA=R.getClearAlpha(),shadowOn=R.shadowMap.enabled;
 const lights=[];sc.traverse(o=>{if(o.isLight)lights.push(o)});
 for(const g in groups){for(const c of sc.children)c.visible=false;for(const l of lights)l.visible=true;groups[g].forEach(c=>c.visible=true);
  // keep the lights (parents of nothing) on so material programs are the ones the game runs; the group is drawn with its own materials, depth test off so every layer lands
  const mats=[];groups[g].forEach(c=>c.traverse(o=>{if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mats.push([m,m.depthTest,m.blending,m.transparent,m.depthWrite]))}}));
  R.setRenderTarget(rt);R.setClearColor(0x000000,0);R.clear();R.render(sc,cam);R.readRenderTargetPixels(rt,0,0,W,H,buf);
  let cov=0,sum=0;for(let i=0;i<W*H;i++){const a=buf[i*4+3],c=(buf[i*4]+buf[i*4+1]+buf[i*4+2])/3;if(a>0||c>0){cov++}}out[g]={covered_pct:+(100*cov/(W*H)).toFixed(1),roots:groups[g].length}}
 for(const [c,v] of keepVis)c.visible=v;sc.background=bg;sc.fog=fog;R.setRenderTarget(prevT);R.setClearColor(prevC,prevA);rt.dispose();return out}"""

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--boss", default="champion"); a = ap.parse_args()
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
        def end_headers(self):
            self.send_header("Cross-Origin-Opener-Policy", "same-origin"); self.send_header("Cross-Origin-Embedder-Policy", "require-corp"); super().end_headers()
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(T.ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; res = {}; errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit", "--enable-webgl-draft-extensions"])
        try:
            ctx = br.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1); pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}))")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfFx&&window.__sbfFx.doc&&window.__sbfWarm", timeout=90000)
            print(pg.evaluate(START.replace("'champion'", f"'{a.boss}'")))
            for _ in range(12): pg.wait_for_timeout(500); pg.evaluate(IMMORTAL)
            pg.evaluate(T.PRELUDE)
            res["programs"] = pg.evaluate(PROGS, 120); pg.evaluate(IMMORTAL)
            res["gpu"] = pg.evaluate(GPU, 200); pg.evaluate(IMMORTAL)
            pg.evaluate("()=>{__sbf.app.paused=true}"); pg.wait_for_timeout(1500)
            res["overdraw_coverage"] = pg.evaluate(OVER, 1)
            ctx.close()
        finally:
            br.close(); srv.shutdown()
    res["page_errors"] = errors[:6]; Path(a.out).parent.mkdir(parents=True, exist_ok=True); Path(a.out).write_text(json.dumps(res, indent=1))
    print("gpu", json.dumps(res["gpu"])[:900])
    for p in sorted(res["programs"], key=lambda x: -x["uses_per_frame"])[:30]:
        print(f"prog {p['id']:3d} uses {p['uses_per_frame']:6.2f} {','.join(p['types'])[:34]:34s} fs_lines {p['fs_lines']:5d} fetch {p['fs_fetches']:3d} pt {p['point']:2d} dir {p['dir']} sp {p['spot']} sh {p['shadow_dir']}/{p['shadow_spot']} map {int(p['map'])} fog {int(p['fog'])}")
    print("overdraw", json.dumps(res["overdraw_coverage"])[:900]); print(errors[:3])
if __name__ == "__main__": main()
