// dark-hero-on-dark-floor: the rim is on for the black-floor stages only, and its patch keeps the wound patch before it.
import {heroRim,heroDark,STAGE_DARK,patchRim,HERO_RIM_COLOR} from './herorim.js';
let bad=0;const ok=(c,n)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)bad++};
for(const id of ['knight','colossus'])ok(heroRim(id)===1,'rim on: '+id);
ok(heroRim('sovereign')>=2,'stronger rim against the dark Sovereign');   // sov-ally-lost-in-boss
for(const id of ['void','champion','seraph','vharaxis'])ok(heroRim(id)===0,'rim off: '+id);
ok(Math.max(...HERO_RIM_COLOR)*Math.max(heroRim('knight'),heroRim('sovereign'),heroRim('colossus'))<.6,'rim stays far below the bloom threshold');
const m={onBeforeCompile(sh){sh.fragmentShader=sh.fragmentShader.replace('//a','//gore')},customProgramCacheKey:()=>'gore'};
const k={value:0};patchRim(m,k);
const sh={uniforms:{},fragmentShader:'//a\n#include <emissivemap_fragment>\n#include <opaque_fragment>\n'};m.onBeforeCompile(sh);
ok(sh.fragmentShader.includes('//gore'),'the earlier patch still runs');
ok(sh.uniforms.uRimK===k,'the material reads the shared value');
ok(/uniform float uRimK;/.test(sh.fragmentShader)&&/totalEmissiveRadiance\+=vec3/.test(sh.fragmentShader),'rim code is in the shader');
ok(m.customProgramCacheKey()==='goresbf-rim-2','its own program key');
// seraph-floor-pale-hero-lost: only the pale stage darkens the edge; the dark stages keep their light rim, never both
ok(heroDark('seraph')>0&&heroDark('seraph')<=.7,'dark edge on the pale Seraph stage, never a black cut-out');
for(const id of ['void','champion','knight','sovereign','vharaxis','colossus'])ok(heroDark(id)===0,'dark edge off: '+id);
for(const id of ['knight','sovereign','colossus'])ok(heroDark(id)===0&&heroRim(id)>0,'dark stage keeps only the light rim: '+id);
ok(sh.uniforms.uDarkK===STAGE_DARK&&/outgoingLight\*=1\.-uDarkK/.test(sh.fragmentShader),'the dark edge is in the shader and reads the shared value');
let threw=false;try{m.onBeforeCompile({uniforms:{},fragmentShader:'x'})}catch(e){threw=true}
ok(threw,'a shader without the hook point is an error, not a silent no-op');
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
