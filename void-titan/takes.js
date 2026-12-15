// TAKES: the different ways one sound name can be heard. A take is a recording already in the bank (sfx/) plus a treatment
// (pitch and an EQ filter) and sometimes a second recording layered under it. All of it happens in Web Audio at play time: no new files, nothing
// to download. The recordings are the Sonniss #GameAudioGDC cuts in sfx/SOURCES.md; its licence lets a game edit and layer them.
// Also here: which hero / boss a sound belongs to changes its colour, and the limits that stop a sound piling up.
import {VOICE} from './voices.js';

// treatments: rate = pitch, f = [filter type, Hz, dB gain], g = volume that evens out what the filter adds or takes
const T=[
 {rate:1},
 {rate:.91,f:['lowshelf',220,4],g:.85},
 {rate:1.09,f:['highshelf',3000,4],g:.88},
 {rate:.95,f:['peaking',1300,5.5],g:.78},
 {rate:1.06,f:['peaking',450,-8],g:1.2},
 {rate:.86,f:['lowpass',4200,0],g:1.05},
 {rate:1.13,f:['highpass',300,0],g:1.08},
 {rate:.98,f:['peaking',2600,5.5],g:.8},
 {rate:1.03,f:['peaking',800,5],g:.8},
 {rate:.93,f:['highshelf',2400,-7],g:1.15}];
// voices keep to small changes: a grunt pitched far off stops being that hero
const VT=[{rate:1},{rate:.95,f:['peaking',700,4],g:.85},{rate:1.05,f:['highshelf',3000,4],g:.93},{rate:.97,f:['peaking',1800,4],g:.87},{rate:1.035,f:['peaking',450,-5],g:1.1}];

// other recordings in the bank that can stand in for a sound: [bank key, recording index]
const ALT={
 vo_m_attack:[['vo_m_land',0],['vo_m_jump',0]],vo_f_attack:[['vo_f_land',0],['vo_f_jump',0]],
 vo_m_super:[['vo_m_attack',0]],vo_f_super:[['vo_f_jump',0],['vo_f_land',0]],
 vo_m_hurt:[['hurt',0]],vo_f_hurt:[['hurt',1],['hurt',2]],
 vo_m_jump:[['vo_m_land',0]],vo_f_jump:[['vo_f_land',0]],vo_m_land:[['vo_m_jump',0]],vo_f_land:[['vo_f_jump',0]]};
// what can sit under or over a sound, 0-60 ms late and quieter: every second take gets one
const LAYER={
 coin:[['hit_light',1],['hit_light',0]],
 punch:[['hit_phys',2],['hit_phys',0],['hit_earth',1]],punch_heavy:[['hit_earth',0],['hit_phys',3],['land',1]],
 slash:[['jump',0],['jump',1],['hit_phys',3]],slash_heavy:[['hit_phys',3],['jump',2],['shard',1]],
 shot:[['jump',1],['jump',0]],shot_heavy:[['hit_phys',1],['jump',2]],
 hit_phys:[['punch',1],['punch',3],['land',0]],impact_med:[['hit_phys',0],['land',0]],impact_heavy:[['hit_earth',2],['punch',2]],
 down:[['land',0],['hit_earth',0],['hit_phys',2]],shield:[['hit_light',1],['hit_phys',3]],land:[['step',2],['step',0]],
 saw_gore:[['hit_phys',0],['slash',1]],big:[['slam',0],['hit_earth',2]],slam:[['hit_earth',0],['hit_earth',1]],
 hit_fire:[['hit_phys',2],['bolt',0]],hit_dark:[['hit_phys',0],['bolt',1]],thunder:[['zap',1],['zap',2]]};
// how many takes: the sounds heard all the time get the most
const MANY={punch:12,slash:12,shot:12,hit_phys:12,punch_heavy:10,slash_heavy:10,shot_heavy:10,impact_med:10,impact_heavy:10,
 coin:10,combo:8,chip:8,reel_tick:8,town_step:12,
 vo_m_attack:9,vo_f_attack:9,vo_m_super:8,vo_f_super:9,land:8,step:8,jump:8,slam:8,down:8,hurt:9,shield:8,zap:8,saw_gore:8,
 hit_fire:8,hit_ice:8,hit_shock:8,hit_light:8,hit_dark:8,hit_nature:8,hit_earth:8,hit_sound:8,hit_time:8,hit_cosmic:8,hit_acid:8,
 ui_click:6,ui_confirm:5,levelup:6,roar:8,big:8};
const ONCE=new Set(['victory','defeat']);   // the end stingers are heard once a fight: they stay as they were cut

// -> [{k: bank key that holds the recording, i, rate, f, g, layer:{k,i,rate,delay,v}|null, sex:'m'|'f'|null}]
export function takesOf(name,BANK){
 const b=BANK[name],src=b.from||name,n=BANK[src].n,voice=name.startsWith('vo_');
 if(b.loop||ONCE.has(name))return Array.from({length:n},(_,i)=>({k:src,i,rate:1,f:null,g:1,layer:null,sex:null}));
 const sources=Array.from({length:n},(_,i)=>[src,i]).concat(ALT[name]||[]),tr=voice||name.startsWith('ab_')?VT:T;   // a hero's special stays itself: small changes only, as for voices
 const want=Math.max(sources.length,MANY[name]||(name.startsWith('ab_')?3:4)),out=[];
 for(let t=0;t<want;t++){const [k,i]=sources[t%sources.length];
  // the first pass plays the recordings as they are; later passes move along the treatments, so no (recording, treatment) pair comes twice
  const round=Math.floor(t/sources.length),x=tr[(round+(round?t%sources.length:0))%tr.length];
  const layers=LAYER[name],l=layers&&t%2===1?layers[(t>>1)%layers.length]:null;
  // hurt_1 is a man's grunt, hurt_2 and hurt_3 are a woman's: a hero gets the ones that fit
  const sex=name==='hurt'?(i===0?'m':'f'):null;
  out.push({k,i,rate:x.rate,f:x.f||null,g:x.g||1,sex,layer:l?{k:l[0],i:l[1],rate:x.rate*(1+((t%3)-1)*.08),delay:.012*(t%4),v:.45}:null})}
 return out}

// ---- level matching ----
// how loud a recording is to the ear: the energy of its loudest 400 ms after the two K-weighting filters of BS.1770 (the measure the mix table
// uses; a shorter sound counts as quieter); 0 for silence. The takes of one sound are evened out to its own recordings with this
export function loudness(d,sr){
 const biquad=(f,Q,G)=>{const w=2*Math.PI*f/sr,c=Math.cos(w),al=Math.sin(w)/(2*Q),A=10**(G/40),sa=2*Math.sqrt(A)*al;
  const k=G?[A*((A+1)+(A-1)*c+sa),-2*A*((A-1)+(A+1)*c),A*((A+1)+(A-1)*c-sa),(A+1)-(A-1)*c+sa,2*((A-1)-(A+1)*c),(A+1)-(A-1)*c-sa]:[(1+c)/2,-(1+c),(1+c)/2,1+al,-2*c,1-al];
  let x1=0,x2=0,y1=0,y2=0;return x=>{const y=(k[0]*x+k[1]*x1+k[2]*x2-k[4]*y1-k[5]*y2)/k[3];x2=x1;x1=x;y2=y1;y1=y;return y}};
 const shelf=biquad(1682,.707,4),high=biquad(38,.5,0),w=Math.floor(sr*.4),ring=new Float64Array(w);let sq=0,best=0;
 for(let i=0;i<d.length;i++){const y=high(shelf(d[i])),e=y*y;sq+=e-ring[i%w];ring[i%w]=e;if(sq>best)best=sq}
 return Math.sqrt(best/w)}
export const levelMatch=(ref,own)=>ref>0&&own>0?Math.min(2,Math.max(.45,ref/own)):1;

// ---- whose sound it is ----
const HEROES=Object.keys(VOICE),WEAPON=/^(punch|slash|shot|impact_|hit_|jump|land|step)/,PEAKS=[550,850,1250,1800,2600,3600];
// each hero's weapon and body sounds have a pitch and a colour of their own
export function heroChar(who,name){const i=HEROES.indexOf(who);if(i<0||!WEAPON.test(name))return null;return {rate:1+((i*7)%11-5)*.011,f:['peaking',PEAKS[i%PEAKS.length],3.5]}}
const BOSS_CHAR={champion:{rate:1,f:['peaking',1000,3]},knight:{rate:.9,f:['peaking',2300,5]},seraph:{rate:1.15,f:['highshelf',2800,4]},
 sovereign:{rate:.95,f:['peaking',650,5]},vharaxis:{rate:1.07,f:['peaking',1600,5]},colossus:{rate:.82,f:['lowshelf',200,5]}};
// and each boss roars, slams and charges in its own voice
export function bossChar(boss,cls,name){return (cls==='boss'||name==='bolt'||name==='star_spawn'||name==='shard')&&BOSS_CHAR[boss]||null}

// ---- no pile-ups ----
// seconds that must pass before the same name starts again; anything not listed: .045
const GAP={punch:.09,slash:.09,shot:.08,hit_phys:.11,punch_heavy:.14,slash_heavy:.14,shot_heavy:.12,impact_med:.12,impact_heavy:.18,
 coin:.035,combo:.7,levelup:.6,vo_m_attack:.9,vo_f_attack:.9,vo_m_super:1,vo_f_super:1,land:.12,vo_m_land:.5,vo_f_land:.5,vo_m_jump:.5,vo_f_jump:.5,
 step:.16,town_step:.2,hit_light:.12,hit_shock:.12,hit_fire:.14,hit_ice:.14,hit_earth:.12,hit_nature:.12,zap:.14,slam:.2,big:.25,roar:.6,reel_tick:.05};
export const PER_SECOND=6;   // one name, at most this often in any second (coins and reel ticks: 8)
export const ALL_PER_SECOND=18,BIG_PER_SECOND=24;   // every sound together: small and middling ones stop at 18 in a second, the big ones (priority 2) at 24; the end stingers always play
export function createLimiter(){
 const byName={},all=[];
 return function pass(name,p,t){
  const L=byName[name]||(byName[name]=[]);while(L.length&&t-L[0]>=1)L.shift();while(all.length&&t-all[0]>=1)all.shift();
  if(L.length&&t-L[L.length-1]<(GAP[name]??.045))return false;
  if(L.length>=(name==='coin'||name==='reel_tick'?8:PER_SECOND))return false;
  if(all.length>=(p<2?ALL_PER_SECOND:BIG_PER_SECOND)&&!ONCE.has(name))return false;
  L.push(t);all.push(t);return true}}

// a shuffle bag: every take is heard before any comes back, and never the same one twice running
export function createBag(rand=Math.random){
 const bags={},last={};
 return function next(key,list){
  if(list.length<2)return list[0];let bag=bags[key];
  if(!bag||!bag.length){bag=bags[key]=list.slice();for(let i=bag.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}
   if(bag[bag.length-1]===last[key]){const x=bag.pop();bag.unshift(x)}}
  return last[key]=bag.pop()}}
