// dark-hero-on-dark-floor: on a stage with a black floor a dark-coated hero was a black shape on black. A thin pale edge, lit from
// behind, on those stages only. It is lighting on the hero's own surface (no halo, no bloom: it stays far below the bloom threshold).
export const HERO_RIM={knight:1,sovereign:2.5,colossus:1};   // stages with a black walkway; every other stage keeps its heroes as they were
// sov-ally-lost-in-boss: on the Sovereign heroes also stand against its dark body, so the edge there is stronger
export const HERO_RIM_COLOR=[.11,.14,.23];                 // added light at the very edge, linear
// one value shared by every fight hero's materials; view.js sets it when the stage changes
export const STAGE_RIM={value:0};
export const heroRim=id=>HERO_RIM[id]||0;
// chain onto the patch the material already has (gore.js wounds) instead of replacing it; k is the {value} this material reads
export function patchRim(m,k){
  const prev=Object.prototype.hasOwnProperty.call(m,'onBeforeCompile')?m.onBeforeCompile:null;
  const prevKey=Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey')?m.customProgramCacheKey():'';
  m.onBeforeCompile=(sh,r)=>{
    if(prev)prev(sh,r);
    sh.uniforms.uRimK=k;
    const at='#include <emissivemap_fragment>';
    if(!sh.fragmentShader.includes(at))throw new Error('hero rim: the shader has no '+at);
    sh.fragmentShader='uniform float uRimK;\n'+sh.fragmentShader.replace(at,at+
      `\ntotalEmissiveRadiance+=vec3(${HERO_RIM_COLOR.map(c=>c.toFixed(3)).join(',')})*uRimK*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.5);`);
  };
  m.customProgramCacheKey=()=>prevKey+'sbf-rim-1';
  m.needsUpdate=true;
}
