// sovereign-ledge-dark-on-dark: the Sovereign slab body and cap are lifted a step so the edge reads on the dark sky (no glow).
// side-ledges-same: every stage draws its platforms in its own material and shape (look only; sim.js PLATS still says where they are).
// The Celestial Knight's stone bridges are built in view.js (knight-side-tables); the other five are here. A mod's own stage keeps the plain slab.
// body/cap = [stone colour, joint colour] of the slab and of the walking surface; shape = what hangs or stands under it.
// mob-under-ledge: a ledge goes see-through while anyone stands under it, hero or minion. p = {x0,x1,y}; S = the view's snapshot
// (S.h heroes, S.mb minions as [id,kind,x,y,...]).
export function underLedge(p,S){const under=(x,y)=>x>p.x0-.7&&x<p.x1+.7&&y<p.y-.2;
 return (S.h||[]).some(h=>under(h.x,h.y))||(S.mb||[]).some(m=>under(m[2],m[3]))}
// ledge-washes-over-own-hero: while YOUR hero stands behind a slab, the slab goes nearly clear and its cap faint, so your waist and legs read.
// Returns [slab opacity target, cap opacity factor target]; allies and minions keep the .22 slab.
export function ledgeFade(p,S,myIds,over){if(underLedge(p,{h:(S.h||[]).filter(h=>myIds.includes(h.id))}))return [.05,.28];
 return [underLedge(p,S)?.22:over?.35:1,1]}
export const LEDGES={
 champion:{shape:'masonry',tex:'blocks',body:['#b97f4e','#6b3f26'],cap:['#e6c08a','#8e623c'],rough:.85,metal:.05},
 seraph:{shape:'pendants',tex:'marble',body:['#e9e6f2','#a9a3c4'],cap:['#f0c25a','#a9761f'],rough:.45,metal:.35},
 sovereign:{shape:'shards',tex:'facets',body:['#3d2c70','#120a26'],cap:['#a47cff','#4a2a96'],rough:.25,metal:.55},
 // vharaxis-ledge-blend: the titan is dark warm rock, so its ledge is cool slate under a pale ash top (the old brown read as part of its body)
 vharaxis:{shape:'rock',tex:'cracks',body:['#2e3a52','#c85a26'],cap:['#9fb0cc','#52617d'],rough:.95,metal:0},
 colossus:{shape:'truss',tex:'plates',body:['#6b4a2a','#2a1b10'],cap:['#c89a4e','#5d4020'],rough:.4,metal:.75}};

function paint(THREE,kind,[base,line]){const cv=document.createElement('canvas');cv.width=256;cv.height=128;const c=cv.getContext('2d');
 // a fixed sequence, not Math.random: the same ledge every visit
 let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 const path=(pts,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()};
 const wander=(x,y,n,dx,dy)=>{const p=[[x,y]];for(let i=0;i<n;i++)p.push([x+=dx*(.4+rnd()),y+=(rnd()-.5)*dy]);return p};
 c.fillStyle=base;c.fillRect(0,0,256,128);
 if(kind==='blocks'){c.fillStyle=line;for(let r=0;r<4;r++){c.fillRect(0,r*32,256,3);for(let x=(r%2?42:0);x<256;x+=85)c.fillRect(x,r*32,3,32)}
  for(let i=0;i<260;i++){c.fillStyle=rnd()<.5?'rgba(255,240,210,.14)':'rgba(70,30,10,.14)';c.fillRect(rnd()*256,rnd()*128,3,2)}}
 else if(kind==='marble'){for(let i=0;i<9;i++)path(wander(rnd()*200-40,rnd()*128,9,18,30),line,rnd()*1.6+.4);c.fillStyle=line;for(let x=0;x<256;x+=128)c.fillRect(x,0,2,128)}
 else if(kind==='facets'){for(let i=0;i<26;i++){const x=rnd()*256,y=rnd()*128;c.fillStyle=i%3?line:'rgba(150,110,255,.22)';c.beginPath();c.moveTo(x,y);c.lineTo(x+18+rnd()*40,y-22+rnd()*44);c.lineTo(x-8+rnd()*22,y+14+rnd()*30);c.fill()}}
 else if(kind==='cracks'){for(let i=0;i<120;i++){c.fillStyle=rnd()<.5?'rgba(0,0,0,.35)':'rgba(140,80,60,.25)';c.fillRect(rnd()*256,rnd()*128,6+rnd()*14,4+rnd()*8)}
  for(let i=0;i<6;i++)path(wander(rnd()*220-20,rnd()*128,5,14,34),line,rnd()*1.8+1)}
 else{c.fillStyle=line;for(let x=0;x<256;x+=64)c.fillRect(x,0,4,128);c.fillRect(0,0,256,5);c.fillRect(0,62,256,4);
  for(let x=0;x<256;x+=64)for(const y of [14,50,78,114])for(const dx of [12,52]){c.fillStyle=line;c.beginPath();c.arc(x+dx,y,4,0,7);c.fill();c.fillStyle='rgba(255,225,160,.6)';c.beginPath();c.arc(x+dx-1,y-1,1.6,0,7);c.fill()}}
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}

// parts under the slab, in world units; z<0 is behind the fight line, so nothing stands in front of a hero
function under(THREE,shape,x0,x1,y,uvBox){const w=x1-x0,cx=(x0+x1)/2,b=y-.44,parts=[];
 const box=(bw,bh,bd,x,yy,z,turn)=>{const g=new THREE.BoxGeometry(bw,bh,bd);if(turn)g.rotateZ(turn);parts.push(uvBox(g.translate(x,yy,z)))};
 const round=(rt,rb,h,sides,x,yy,z)=>parts.push(new THREE.CylinderGeometry(rt,rb,h,sides).translate(x,yy,z));
 if(shape==='masonry'){   // arena-props: three courses of broken stone, each narrower and off centre - a floating ruin, nothing that reads as legs
  [[.9,.3,1.9,.02],[.66,.28,1.6,-.07],[.36,.26,1.2,.08]].reduce((yy,[k,h,d,off])=>{const n=Math.max(2,Math.round(w*k/.75)),bw=w*k/n;
   for(let i=0;i<n;i++){const jag=((i*7+n)%3)*.06;box(bw-.05,h+jag,d,cx+w*off-w*k/2+(i+.5)*bw,yy-(h+jag)/2,-.15)}return yy-h-.03},b)}
 else if(shape==='columns'){for(let i=0,n=Math.floor(w/.42);i<n;i++)box(.2,.14,.2,x0+(i+.5)*w/n,b-.07,.9);   // dentils under the front edge
  box(w-.1,.2,.7,cx,b-.1,-.75);   // a lintel over three columns: a colonnade, not a table
  for(const px of [x0+.4,cx,x1-.4]){box(.66,.18,.6,px,.09,-.75);round(.2,.25,b-.5,10,px,(b-.5)/2+.18,-.75);box(.56,.11,.54,px,b-.26,-.75)}}
 else if(shape==='pendants'){box(w*.74,.14,1.5,cx,b-.07,-.2);box(w*.42,.14,1,cx,b-.21,-.3);
  for(const [px,h] of [[x0+w*.16,.34],[cx,.66],[x1-w*.16,.34]])round(h*.34,0,h,4,px,b-.27-h/2+(px===cx?0:.13),-.3)}
 else if(shape==='shards'){const lens=[.45,.8,.55,1.05,.62,.9,.4];lens.forEach((h,i)=>round(.26,0,h,5,x0+(i+.5)*w/lens.length,b-h/2+.03,i%2?-.55:.25))}
 else if(shape==='rock'){const drop=[.22,.46,.34,.68,.5,.74,.3,.52,.24];drop.forEach((h,i)=>box(w/drop.length+.08,h,1.5+(i%3)*.2,x0+(i+.5)*w/drop.length,b-h/2+.02,-.2,(i%3-1)*.06))}
 else{const n=Math.max(3,Math.round(w/.8)),d=w/n,H=.5,len=Math.hypot(d,H),a=Math.atan2(H,d);box(w,.09,.16,cx,b-H,.75);
  for(let i=0;i<=n;i++)box(.09,H,.14,x0+i*d,b-H/2,.75);for(let i=0;i<n;i++)box(len,.07,.1,x0+(i+.5)*d,b-H/2,.75,i%2?a:-a)}
 return parts}

/** Builds one platform in a stage's own look into group g; returns the entry view.js fades (body and cap go see-through like the other slabs). */
export function buildSkinnedLedge(THREE,mergeGeometries,g,L,x0,x1,y){const w=x1-x0,cx=(x0+x1)/2,dz=2.2,T=.34;
 const mat=(pair,glow)=>{const map=paint(THREE,L.tex,pair);return new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:glow,metalness:L.metal,roughness:L.rough,transparent:true})};
 // one block size on every face, whatever the box measures
 const uvBox=b=>{const p=b.attributes.position,n=b.attributes.normal,uv=b.attributes.uv;
  for(let i=0;i<p.count;i++){const sx=Math.abs(n.getX(i))>.5,sy=Math.abs(n.getY(i))>.5;uv.setXY(i,(sx?p.getZ(i):p.getX(i))/2.1,(sy?p.getZ(i):p.getY(i))/1.05)}return b};
 const rock=mat(L.body,.18),coping=mat(L.cap,.24);
 const parts=[uvBox(new THREE.BoxGeometry(w,T,dz).translate(cx,y-.1-T/2,0)),...under(THREE,L.shape,x0,x1,y,uvBox)];
 const body=new THREE.Mesh(mergeGeometries(parts,false),rock),lid=new THREE.Mesh(uvBox(new THREE.BoxGeometry(w+.18,.14,dz+.12).translate(cx,y-.05,0)),coping);
 for(const m of [body,lid]){m.castShadow=m.receiveShadow=true;g.add(m)}
 return {g,x0,x1,y,mats:[rock],lip:coping,trim:null,stone:true,a:1}}
