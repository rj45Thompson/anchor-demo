// coins-edge-on: a coin lying on the floor must read as a coin. Runs on its own: node coinsprite.test.mjs
import {FRAMES,REST_EVERY,REST_SPIN_FPS,restFrame,restScale,REST_SHRINK_AT,REST_SHRINK_T,REST_SMALL} from './coinsprite.js';
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL coinsprite:',m)}};
const DT=1/120,SECS=REST_EVERY*5,face=k=>Math.abs(Math.cos(k/FRAMES*Math.PI*2))>.99,wide=k=>Math.abs(Math.cos(k/FRAMES*Math.PI*2))>.8;
// every coin: a whole face most of the time, still turns over, and holds only on a face
for(let id=0;id<60;id++){let n=0,w=0;const seen=new Set();
 for(let t=0;t<SECS;t+=DT){const f=restFrame(t,id);n++;if(wide(f.k))w++;seen.add(f.k);if(f.held)ok(face(f.k),'held on a turned frame '+f.k)}
 ok(w/n>.8,'coin '+id+' shows a wide face only '+(100*w/n).toFixed(0)+' % of the time');ok(seen.size===FRAMES,'coin '+id+' never turns over fully ('+seen.size+' frames)')}
// a row of coins at one instant: at least 3 in 4 show a wide face (they do not all flip together)
let worst=1;for(let t=0;t<SECS;t+=DT){let w=0;for(let id=100;id<120;id++)if(wide(restFrame(t,id).k))w++;worst=Math.min(worst,w/20)}
ok(worst>=.7,'a row of 20 coins had only '+(100*worst).toFixed(0)+' % wide faces at one moment');
ok(REST_SPIN_FPS*REST_EVERY>FRAMES*2,'the flip leaves no time lying still');
// coins-line-the-walkway: full size while fresh, about half once it has lain a while, never growing back or vanishing
ok(restScale(0)===1&&restScale(REST_SHRINK_AT)===1,'a fresh coin is drawn full size');
ok(Math.abs(restScale(REST_SHRINK_AT+REST_SHRINK_T)-REST_SMALL)<1e-9&&restScale(9)===REST_SMALL&&REST_SMALL<=.6&&REST_SMALL>=.4,'a coin that has lain is about half size');
for(let t=0,last=1;t<10;t+=DT){const s=restScale(t);ok(s<=last+1e-12,'a lying coin grew back at '+t);last=s}
if(!fails)console.log('PASS coinsprite: resting coins lie face up and flip in turn (worst row moment '+(100*worst).toFixed(0)+' % wide)');
process.exitCode=fails?1:0;
