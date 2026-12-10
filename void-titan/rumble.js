// Gamepad rumble (h-sound rumble): a pulse on the pad when a heavy impact lands and a harder one when YOUR hero is hurt.
// The strength comes from the same hold value as the hit-stop (cinema.js: the sim's fx 'k' event [amount, hold]; holds of 0.06 s and up are the
// heavy ones, 0.12 s is the longest): hold 0.06 -> a third of the motor, 0.12 -> all of it. Gamepad API only: pad.vibrationActuator.playEffect('dual-rumble').
// No pad, or a pad whose browser has no vibrationActuator, does nothing at all (no error, no log): play() returns false.
// Every pulse that went out is kept in .log (the pad test reads it). Nobody has felt this: a real pad was not available to the author.
export const HOLD_HEAVY=.06,HOLD_MAX=.12;
export const strength=hold=>Math.min(1,Math.max(.15,(hold-.03)/(HOLD_MAX-.03)))*.9;
export const duration=hold=>Math.round(80+Math.min(hold,HOLD_MAX)*1500);   // 0.06 s -> 170 ms, 0.12 s -> 260 ms

export function createRumble({pads=()=>(typeof navigator!=='undefined'&&navigator.getGamepads?navigator.getGamepads():[]),reduce=()=>false,now=()=>performance.now()}={}){
 const log=[],last={};let enabled=true,failed=false;
 // play(padIndex, hold, why): one pulse on that pad. Pulses closer than 90 ms to the previous one on the same pad are dropped unless stronger.
 function play(i,hold,why){
  if(!enabled)return false;const g=pads()[i];if(!g)return false;const a=g.vibrationActuator;if(!a||typeof a.playEffect!=='function')return false;
  const s=strength(hold)*(reduce()?.5:1),t=now(),p=last[i];if(p&&t-p.t<90&&s<=p.s)return false;
  const d=duration(hold);last[i]={t,s};
  const r=a.playEffect('dual-rumble',{startDelay:0,duration:d,weakMagnitude:+(s*.55).toFixed(3),strongMagnitude:+s.toFixed(3)});
  if(r&&r.catch)r.catch(e=>{if(!failed){failed=true;console.error('rumble: the pad refused a pulse',e&&e.message||e)}});
  log.push({pad:i,hold,why,ms:d,strong:+s.toFixed(3),at:t});if(log.length>200)log.shift();return true}
 function all(hold,why){let n=0;const g=pads();for(let i=0;i<g.length;i++)if(g[i]&&play(i,hold,why))n++;return n}
 return {play,all,log,set enabled(v){enabled=!!v},get enabled(){return enabled}}}
