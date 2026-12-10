"""The particle loop two ways on the SAME workload (PERF_WASM_WEBGPU.md): fx.js as it ships (one object per particle), its flat-array
JavaScript path (the default now, fxkernel.js; ?fxobj is the shipped one).

    py void-titan/polish/tools/fx_kernel_bench.py [OUT.json]

One headless Chromium on the game page (title screen; the game's own effects are not involved). Three fresh createFx instances, each on
its own scene, are driven by the same seeded random numbers (mulberry32, reseeded per variant) through the same schedule: every effect in
fx.json spawned round-robin at seeded positions, plus 6 looping effects attached to points that move on circles (local-space layers).
Two loads: 'fight' (one spawn every 4 frames, ~ the live count a 3-CPU fight shows) and 'max' (3 spawns a frame, pinned at the cap).
Per variant and load, after 120 warm-up frames, 600 frames of:
  update  fx.step(1/60) - emission + the particle loop + writing vertex data (the JS<->WASM boundary is inside it)
  render  renderer.render(that fx scene) into a 256x256 target, CPU time only - the vertex upload (8 bufferSubData per batch for the
          shipped path, 1 for the flat store) happens here
reported as total ms / 600. Then EQUIVALENCE: the shipped path and each flat variant are run 300 frames from the same seed and every
batch's instance count and vertex data compared (max abs difference; float32 storage, so ~1e-6 is the same picture).
Exit 1 when a variant's vertex data differs by more than 1e-4 or an instance count differs.
--selftest gives the variants another seed for the equivalence run and exits 0 only if the check refuses them.
"""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]

BENCH = r"""async(plant)=>{const THREE=await import('three');const {createFx}=await import('./fx.js');const {LAYOUT}=await import('./fxkernel.js');
 const cam=__sbf.view.showcase.camera.clone();cam.position.set(0,6.2,17);cam.lookAt(0,6.4,-6);cam.updateMatrixWorld();
 const R=__sbf.view.showcase.composer.renderer,rt=new THREE.WebGLRenderTarget(256,256);
 const realRandom=Math.random;let seed=0;const mulberry=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 // every batch and layer is made before the seeded run: three.js draws a uuid from Math.random for each new geometry / material / buffer, and the
 // shipped path makes batches inside the particle loop while the flat store makes them at emission, so un-warmed the random streams would part
 const make=async k=>{const scene=new THREE.Scene();const fx=createFx(scene,cam,{kernel:k});await fx.ready;
  // a few effects at a time, so the particle cap never stops a layer from emitting; once spawned, once attached (looping) for 6 s
  const all=Object.keys(fx.doc.effects),drain=()=>{let n=0;do{fx.step(1/60);n++}while(fx.live>0&&n<6000);if(fx.live)throw new Error('warm-up particles never died')};
  for(let i=0;i<all.length;i+=4){const grp=all.slice(i,i+4);grp.forEach(id=>fx.spawn(id,0,2,0));for(let f=0;f<360;f++){grp.forEach((id,j)=>fx.attach('warm'+j,id,0,2,0));fx.step(1/60)}drain()}
  return {fx,scene,batches:()=>{let n=0;scene.traverse(m=>{if(m.isMesh)n++});return n}}};
 const V={ship:await make(null),fxsoa:await make('js')};
 const ids=Object.keys(V.ship.fx.doc.effects);
 function drive(v,frames,every,per,timed){const {fx,scene}=v;let tu=0,tr=0,live=0;
  for(let f=0;f<frames;f++){
   if(f%every===0)for(let k=0;k<per;k++){const id=ids[(f*per+k)%ids.length];fx.spawn(id,(Math.random()*2-1)*9,Math.random()*6,(Math.random()*2-1)*3,{scale:.6+Math.random()*.8})}
   for(let a=0;a<6;a++){const t=f/60+a;fx.attach('bench'+a,ids[(a*7)%ids.length],Math.cos(t*1.7)*6,3+Math.sin(t*2.3)*2,Math.sin(t*1.7)*2)}
   const t0=performance.now();fx.step(1/60);const t1=performance.now();
   if(timed){R.setRenderTarget(rt);R.render(scene,cam);R.setRenderTarget(null)}
   const t2=performance.now();tu+=t1-t0;tr+=t2-t1;live+=fx.live}
  return {update:tu,render:tr,live:live/frames}}
 const out={};
 try{Math.random=mulberry;
  for(const [load,every,per] of [['fight',4,1],['max',1,3]]){out[load]={};
   for(const name of ['ship','fxsoa']){const v=await make(name==='ship'?null:'js');   // a fresh instance per load
    seed=12345;drive(v,120,every,per,true);const r=drive(v,600,every,per,true);
    out[load][name]={update_ms_per_frame:+(r.update/600).toFixed(4),render_cpu_ms_per_frame:+(r.render/600).toFixed(4),live_avg:Math.round(r.live)}}}
  // equivalence: same seed, same schedule, compare every batch's vertex data
  const snap=v=>{const o={};v.scene.traverse(m=>{if(!m.isMesh||!m.geometry.isInstancedBufferGeometry)return;const g=m.geometry,n=g.instanceCount,key=m.name;
   const names=['iPos','iVel','iSize','iRot','iMode','iCol','iUv','iStr'],rows=[];for(let j=0;j<n;j++){const r=[];for(const a of names){const A=g.attributes[a];for(let c=0;c<A.itemSize;c++)r.push(A.getComponent(j,c))}rows.push(r)}
   if(!key)throw new Error('an fx batch mesh has no name');o[key]=rows});return o};
  out.equivalence={};
  for(const name of ['fxsoa']){const a=await make(null),b=await make('js'),n0=[a.batches(),b.batches()];seed=777;drive(a,300,2,2,false);const A=snap(a);seed=plant?778:777;drive(b,300,2,2,false);const B=snap(b);   // --selftest: the variant gets another seed, and the check must refuse it
   let maxd=0,cntBad=0,batches=0,rows=0;for(const k in A){batches++;const x=A[k],y=B[k]||[];if(x.length!==y.length){cntBad++;continue}rows+=x.length;
    for(let j=0;j<x.length;j++)for(let c=0;c<x[j].length;c++)maxd=Math.max(maxd,Math.abs(x[j][c]-y[j][c]))}
   for(const k in B)if(!(k in A)&&B[k].length)cntBad++;
   out.equivalence[name]={batches,rows,count_mismatch:cntBad,max_abs_diff:maxd,live_ship:a.fx.live,live_variant:b.fx.live,batches_before:n0,batches_after:[a.batches(),b.batches()]}}
 }finally{Math.random=realRandom;rt.dispose()}
 return out}"""


PLANT = "--selftest" in sys.argv


def main():
    args = [x for x in sys.argv[1:] if x != "--selftest"]
    out = Path(args[0]) if args else ROOT / "void-titan/polish/out/fx_kernel_bench.json"

    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"])
        try:
            pg = br.new_context(viewport={"width": 1280, "height": 720}).new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({sound:false}))")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbfFx&&window.__sbfFx.doc", timeout=60000)
            res = pg.evaluate(BENCH, PLANT)
        finally:
            br.close(); srv.shutdown()
    res["page_errors"] = errors[:10]
    out.parent.mkdir(parents=True, exist_ok=True); out.write_text(json.dumps(res, indent=1))
    for load in ("fight", "max"):
        for k, v in res[load].items():
            print(f"{load:6s} {k:6s} update {v['update_ms_per_frame']:.4f} ms  render CPU {v['render_cpu_ms_per_frame']:.4f} ms  live {v['live_avg']}")
    bad = False
    for k, v in res["equivalence"].items():
        print("EQUIV", k, v)
        if v["count_mismatch"] or v["max_abs_diff"] > 1e-4: bad = True
    if errors: print("PAGE ERRORS", errors[:5]); bad = True
    if PLANT:
        print("SELFTEST", "PASS: the planted difference was refused" if bad else "FAIL: a variant on another seed passed - the check is blind")
        sys.exit(0 if bad else 1)
    print("RESULT", "FAIL" if bad else "PASS", out)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
