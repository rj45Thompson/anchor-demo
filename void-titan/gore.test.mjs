// UC-SBF23: the GORE meter's scaling curves, the stored record, the sound gains and the windshield wiper's sweep (no browser; the GPU twin is measured by polish/tools/shot_gore_meter.py).
import {DEFAULT_GORE,LENS_FROM,lensLevel,lerp3,goreFromRecord,goreSfxGain,GORE_SFX,wipeAngle,inWipe,clearWiped,WIPE_S,isFull,clamp01} from './goremeter.js';
import {BANK} from './sfx.js';
import {getGore,getGoreSaved,setGore,setFinale,isFinale,finaleRule,FINALE_GORE} from './goremeter.js';
import {save} from './save.js';
import {newState,addHero,step,pickBoss,snapshot,ROSTER} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL gore:',m)}};
const near=(a,b,e=1e-9)=>Math.abs(a-b)<=e;

// the curve goes through the three old settings and is continuous and rising between them
for(const [o,n,e] of [[0,.07,.11],[0,.5,1],[1,1,1.25],[.14,.14,.17],[0,55,110]]){
 ok(near(lerp3(0,o,n,e),o)&&near(lerp3(.5,o,n,e),n)&&near(lerp3(1,o,n,e),e),'lerp3 passes through Off, Normal, Extra for '+[o,n,e]);
 let prev=-Infinity,mono=true;for(let L=0;L<=1.0001;L+=.01){const v=lerp3(L,o,n,e);if(v<prev-1e-12)mono=false;prev=v}ok(mono,'lerp3 never falls as the meter rises for '+[o,n,e])}
ok(lerp3(-3,0,.5,1)===0&&lerp3(9,0,.5,1)===1,'lerp3 clamps the level');
// max = exactly what Extra was (RJ: nothing reduced at max); the half way point is Normal
ok(lerp3(1,0,.07,.11)===.11&&lerp3(.5,0,.5,1)===.5&&lerp3(1,1,1,1.25)===1.25,'at max the amounts are the old Extra numbers');
// the record: default max, a new {gore}, an old {blood}, a bad one refuses loudly
ok(goreFromRecord({})===DEFAULT_GORE&&goreFromRecord(null)===DEFAULT_GORE&&goreFromRecord({sound:false})===DEFAULT_GORE,'nothing stored = the clear-view default');
// UC-SBF23b: the default keeps the screen clear (no lens blood), and the lens still reaches the old Extra at 1
ok(DEFAULT_GORE<1&&lensLevel(DEFAULT_GORE)>0&&lensLevel(DEFAULT_GORE)<.5,'the default shows light screen blood, well under the old Extra');
ok(lensLevel(1)===1&&lensLevel(0)===0&&lensLevel(.7)>0&&lensLevel(.7)<1,'the lens ramps from LENS_FROM to the old Extra at 1');
ok(goreFromRecord({gore:.3})===.3&&goreFromRecord({gore:7})===1&&goreFromRecord({gore:-1})===0,'a stored level is read and clamped');
ok(goreFromRecord({blood:'off'})===0&&goreFromRecord({blood:'normal'})===.5&&goreFromRecord({blood:'extra'})===1,'an old Blood setting maps to a level');
ok(goreFromRecord({gore:.2,blood:'extra'})===.2,'{gore} beats an old {blood}');
let threw=false;try{goreFromRecord({blood:'lots'})}catch(e){threw=true}ok(threw,'an unknown stored blood value is an error, not a guess');
ok(isFull(1)&&!isFull(.99)&&clamp01(2)===1,'full means 1');
// the sound gain: only the gore sounds scale; at max every key is untouched; at 0 the gore ones are silent
for(const k of GORE_SFX)ok(BANK[k],'GORE_SFX names a real sound: '+k);
let untouched=true,silent=true,half=true,others=true;
for(const k in BANK){if(goreSfxGain(k,1)!==1)untouched=false;const g=GORE_SFX.has(k);if(g&&goreSfxGain(k,0)!==0)silent=false;if(g&&!near(goreSfxGain(k,.5),.5))half=false;if(!g&&(goreSfxGain(k,0)!==1||goreSfxGain(k,.4)!==1))others=false}
ok(untouched,'at max no sound changes');ok(silent,'at 0 every gore sound is silent');ok(half,'at half a gore sound is half');ok(others,'a non-gore sound ignores the meter');

// UC-SBF24 1: the finale boost. On at the boss's dying, off after; the saved level is never written; level 0 stays 0 (blood off is respected)
{const saved0=JSON.stringify(save.data.settings);
 for(const L of [.2,DEFAULT_GORE,.9]){setGore(L);const rec=JSON.stringify(save.data.settings);
  ok(near(getGore(),L)&&!isFinale(),'before the finale the level is the Options level '+L);
  setFinale(true);ok(getGore()===FINALE_GORE&&FINALE_GORE===1,'in the finale gore is FULL at Options '+L);ok(near(getGoreSaved(),L)&&JSON.stringify(save.data.settings)===rec,'the saved level is untouched by the finale');
  setFinale(false);ok(near(getGore(),L),'after the finale the level returns to the Options level '+L)}
 setGore(0);setFinale(true);ok(getGore()===0,'Options 0: the finale boost leaves blood off');setFinale(false);ok(getGore()===0,'Options 0 stays 0 afterwards');
 // a level changed during the finale is kept for after it
 setGore(.5);setFinale(true);setGore(.3);ok(getGore()===1&&near(getGoreSaved(),.3),'a change in the finale is kept');setFinale(false);ok(near(getGore(),.3),'and applies after it');
 // the finale also lifts the gore sounds and the lens: they read getGore()
 setGore(.5);setFinale(true);ok(goreSfxGain('saw_gore',getGore())===1&&lensLevel(getGore())===1,'in the finale the gore sounds and the lens are at full');setFinale(false);ok(goreSfxGain('saw_gore',getGore())===.5,'after it they are back');
 setGore(DEFAULT_GORE);void saved0}
// the rule rides the sim's snapshot: dying + play = on; before the kill, after it (results) and team versus = off
{const S=newState({pace:1});addHero(S,{ch:0});pickBoss(S,'champion');const b=S.boss;Object.assign(b,{state:'idle',st:0,next:999,supT:999});
 const hs=S.heroes;hs[0].inv=999;hs[0].hp=hs[0].maxHp=99999;
 ok(!finaleRule(snapshot(S)),'a live boss: no finale');
 b.hp=0;b.state='dying';b.st=0;ok(finaleRule(snapshot(S)),'dying: the finale is on');
 let t=0;const I={};I[hs[0].id]={pc:{...hs[0].pc}};let on=0;while(S.phase==='play'&&t++<60*10){step(S,1/60,I);if(finaleRule(snapshot(S)))on++}
 console.log('  dying sequence: '+(on/60).toFixed(2)+' s sim');ok(S.phase==='end'&&S.win===true&&!finaleRule(snapshot(S)),'at the results the finale is off');ok(on>60*3&&on<60*8,'it lasted the dying sequence ('+(on/60).toFixed(1)+' s of sim time)');
 ok(!finaleRule({ph:'play',vs:{},b:{state:'dying'}})&&!finaleRule(null)&&!finaleRule({ph:'select',b:{state:'dying'}}),'no finale in versus, with no state, or on the select screen')}

// the wiper: left to right in WIPE_S, eased
ok(near(wipeAngle(0),Math.PI)&&near(wipeAngle(WIPE_S),0)&&near(wipeAngle(WIPE_S*9),0),'the blade starts pointing left and ends pointing right');
{let prev=Infinity,mono=true;for(let t=0;t<=WIPE_S;t+=.005){const a=wipeAngle(t);if(a>prev+1e-12)mono=false;prev=a}ok(mono,'the blade only moves one way')}
ok(WIPE_S>=.35&&WIPE_S<=.5,'a sweep takes about .4 s');
// a buffer full of blood: run the sweep at 60 fps like the game does; every cell is cleared exactly once, in left-to-right order
for(const asp of [16/9,2,390/844]){
 const W=64,H=Math.max(8,Math.round(W/asp)),buf=new Float32Array(W*H).fill(1),when=new Float32Array(W*H).fill(-1);
 let a0=Math.PI,total=0,t=0;
 for(let f=1;t<WIPE_S;f++){t=Math.min(WIPE_S,f/60);const a1=wipeAngle(t);const before=buf.slice();const n=clearWiped(buf,W,H,asp,a0,a1);total+=n;for(let i=0;i<buf.length;i++)if(before[i]&&!buf[i])when[i]=t;a0=a1}
 clearWiped(buf,W,H,asp,a0,0);   // the last sliver, as goreui.js does at the end
 ok(buf.every(v=>v===0),'after a full sweep no blood is left (aspect '+asp.toFixed(2)+')');
 const col=x=>{let s=0;for(let y=0;y<H;y++)s+=when[y*W+x];return s/H};
 ok(col(2)<col(W>>1)&&col(W>>1)<col(W-3),'the left edge clears before the middle before the right edge (aspect '+asp.toFixed(2)+')')}
// half way: the left part is clean, the right part still bloody, and nothing under the blade survived
{const W=64,H=36,asp=16/9,buf=new Float32Array(W*H).fill(1),a=wipeAngle(WIPE_S*.5);clearWiped(buf,W,H,asp,Math.PI,a);
 let left=0,right=0,rn=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(x<W*.25)left+=buf[y*W+x];if(x>W*.75){right+=buf[y*W+x];rn++}}
 ok(left===0&&right===rn,'half way the left quarter is clear and the right quarter is untouched');
 ok(inWipe(.1,.5,asp,Math.PI,a)&&!inWipe(.9,.5,asp,Math.PI,a),'inWipe agrees')}
// only blood is "cleared": an empty cell stays zero and is not counted
{const buf=new Float32Array(16*9);buf[5]=1;ok(clearWiped(buf,16,9,16/9,Math.PI,0)===1,'clearWiped counts only cells that had blood')}
if(!fails)console.log('PASS gore: the meter curves, the record, the sound gains and the wiper sweep');
