# Storm is a fists monk: his hand is welded to his vest in the model, and in idle those triangles stretched into a long gun-like slab. Count triangles drawn over 3x their modelled size.
import sys; from _ui import *
tag = 'before' if '--before' in sys.argv else 'after'; bad = []
VIEWS['desk'] = dict(viewport={'width': 1280, 'height': 640})
GRAB = "async()=>{const T=await import('three'),f=T.SkinnedMesh.prototype.updateMatrixWorld;window.__sk=new Set();T.SkinnedMesh.prototype.updateMatrixWorld=function(...a){window.__sk.add(this);return f.apply(this,a)}}"
MEASURE = """async()=>{const T=await import('three');let worst=-1;for(const m of window.__sk){
 if(!m.skeleton.bones.some(b=>b.name=='Bone_000')||!m.skeleton.bones.some(b=>/mixamorigSpine2/.test(b.name)))continue;
 let r=m,vis=true;for(;r;r=r.parent){vis=vis&&r.visible;if(r.isScene)break}if(!vis||!r)continue;
 const g=m.geometry,p=g.attributes.position,I=g.index;if(p.count<3000)continue;
 m.skeleton.update();const P=[],B=[],v=new T.Vector3();for(let i=0;i<p.count;i++){B.push(new T.Vector3().fromBufferAttribute(p,i));P.push(m.applyBoneTransform(i,B[i].clone()))}
 let n=0;for(let t=0;t<I.count;t+=3){for(let e=0;e<3;e++){const a=I.getX(t+e),b=I.getX(t+(e+1)%3),d0=B[a].distanceTo(B[b]),d=P[a].distanceTo(P[b]);if(d>.2&&d>3*d0){n++;break}}}
 worst=Math.max(worst,n)}return worst}"""
with sync_playwright() as p:
    port = serve()
    for v in ('land', 'desk'):
        b, pg = page(p, port, v); pg.evaluate(GRAB)
        for _ in range(12):
            if not pg.evaluate("document.querySelector('#lobby').hidden"): break
            pg.keyboard.press('KeyE'); pg.wait_for_timeout(1500)
        pg.wait_for_timeout(2500); pg.evaluate("__sbfHub.open('mirror')"); pg.wait_for_timeout(2500)
        pg.evaluate("__sbfSelect3d.goHero(0)"); pg.wait_for_timeout(6000); n = []
        for k in range(5):
            n.append(pg.evaluate(MEASURE)); pg.wait_for_timeout(900)
            if k == 3: pg.screenshot(path=f'{SHOTS}/{tag}_storm_prop_{v}.png')
        print(v, 'stretched triangles per sample', n)
        if min(n) < 0: bad.append(f'{v}: Storm mesh not found')
        elif max(n) > 12: bad.append(f'{v}: {max(n)} triangles stretched into a prop')
        b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   nothing hangs from Storm\'s hands'); sys.exit(1 if bad else 0)
