// hero-washed-out: your hero is solid unless it is hiding.
import {heroLook,HIT_TINT,HIT_SHADE,INV_PULSE,HIDDEN_ALPHA} from './herolook.js';
let fail=0;
const ok=(name,cond)=>{if(cond)console.log('PASS',name);else{console.log('FAIL',name);fail++}};
const TIMES=Array.from({length:200},(_,i)=>i/97);
const all=h=>TIMES.map(t=>heroLook(h,t));
const solid=ls=>ls.every(l=>l.opacity===1&&!l.transparent);

const inv=all({inv:.9,hurtT:0});
ok('invulnerable after a hit stays solid',solid(inv));
const off=l=>l.flash.every(v=>v===0);
ok('invulnerable after a hit still pulses',inv.some(l=>l.flash.every(v=>v===INV_PULSE))&&inv.some(off));
const sup=all({inv:.3,hurtT:0,sup:{t:0}});
ok('during the own super: solid, no pulse',solid(sup)&&sup.every(off));
const hit=all({inv:.9,hurtT:.3});
ok('the hit flash still shows',solid(hit)&&hit.some(l=>l.flash===HIT_TINT));
// hero-white-ghost: a tint, never a white-out - red leads by far, and no channel is strong enough to bloom the body white
ok('the hit flash is a warm tint, not white',HIT_TINT[0]>=.15&&Math.max(...HIT_TINT)<=.3&&HIT_TINT[1]<=HIT_TINT[0]/3&&HIT_TINT[2]<=HIT_TINT[0]/3);
ok('every hero colour turns red on a hit, and only on a hit',hit.some(l=>l.shade===HIT_SHADE)&&HIT_SHADE[0]===1&&HIT_SHADE[1]<=.6&&HIT_SHADE[2]<=.6&&inv.every(l=>l.shade.every(v=>v===1)));
ok('stealth is see-through',all({bf:{stealth:2}}).every(l=>l.transparent&&l.opacity===HIDDEN_ALPHA));
ok('blink is see-through',all({bf:{blink:.2}}).every(l=>l.transparent&&l.opacity===HIDDEN_ALPHA));
ok('a downed hero does not pulse',all({inv:.5,down:true}).every(off));
console.log(fail?fail+' FAILED':'ALL PASS');
process.exit(fail?1:0);
