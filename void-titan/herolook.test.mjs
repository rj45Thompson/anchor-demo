// hero-washed-out: your hero is solid unless it is hiding.
import {heroLook,HIT_FLASH,INV_PULSE,HIDDEN_ALPHA} from './herolook.js';
let fail=0;
const ok=(name,cond)=>{if(cond)console.log('PASS',name);else{console.log('FAIL',name);fail++}};
const TIMES=Array.from({length:200},(_,i)=>i/97);
const all=h=>TIMES.map(t=>heroLook(h,t));
const solid=ls=>ls.every(l=>l.opacity===1&&!l.transparent);

const inv=all({inv:.9,hurtT:0});
ok('invulnerable after a hit stays solid',solid(inv));
ok('invulnerable after a hit still pulses',inv.some(l=>l.flash===INV_PULSE)&&inv.some(l=>l.flash===0));
const sup=all({inv:.3,hurtT:0,sup:{t:0}});
ok('during the own super: solid, no pulse',solid(sup)&&sup.every(l=>l.flash===0));
const hit=all({inv:.9,hurtT:.3});
ok('the hit flash still shows',solid(hit)&&hit.some(l=>l.flash===HIT_FLASH));
ok('stealth is see-through',all({bf:{stealth:2}}).every(l=>l.transparent&&l.opacity===HIDDEN_ALPHA));
ok('blink is see-through',all({bf:{blink:.2}}).every(l=>l.transparent&&l.opacity===HIDDEN_ALPHA));
ok('a downed hero does not pulse',all({inv:.5,down:true}).every(l=>l.flash===0));
console.log(fail?fail+' FAILED':'ALL PASS');
process.exit(fail?1:0);
