// A music bed per stage (h-sound music). PROCEDURAL Web Audio: oscillators and noise played by a step sequencer; there are no recordings, so there is
// nothing to license. The scales, tempos, chord orders, timbres and note patterns below are authored for this game, not taken from any song.
//
// One stage per boss. Each has its own key, scale, tempo, chord order and lead timbre, so each fight sounds like its own place. Layers join as the
// INTENSITY (0..1) rises: pad always, then the bass and a lead line, then a drum kit, then a fast arpeggio; the tempo also rises up to 12 %.
// view.js sets the intensity from the boss's phase (the last phase is 1), so the last phase is the loudest, busiest and fastest part.
// The bed goes to sfx.js's music bus (class 'music', its own TRIM), which every priority sound ducks (sfx.js duck()), and it honours the same mute flag.
// Nobody has listened to it: polish/SFX_MIX.md has the measured loudness and the audio-graph proof.
import {sfx} from './sfx.js';

const SCALES={minor:[0,2,3,5,7,8,10],dorian:[0,2,3,5,7,9,10],phrygian:[0,1,3,5,7,8,10],harmonic:[0,2,3,5,7,8,11],lydian:[0,2,4,6,7,9,11]};
// root: MIDI note of the tonic; prog: the scale degree of each bar's chord root (4 bars, repeating); lead: the lead line's oscillator
export const STAGES={
 champion:{root:57,mode:'minor',bpm:112,prog:[0,5,2,6],lead:'sawtooth'},
 knight:{root:50,mode:'dorian',bpm:100,prog:[0,3,0,4],lead:'square'},
 seraph:{root:53,mode:'lydian',bpm:92,prog:[0,4,1,3],lead:'triangle'},
 sovereign:{root:52,mode:'phrygian',bpm:104,prog:[0,1,0,6],lead:'sawtooth'},
 vharaxis:{root:48,mode:'harmonic',bpm:124,prog:[0,5,3,4],lead:'square'},
 colossus:{root:43,mode:'minor',bpm:96,prog:[0,6,5,4],lead:'sawtooth'}};
// the level each layer reaches at full intensity (before the music bus TRIM) and where on the 0..1 intensity it fades in
const LAYERS={pad:{g:.2,from:0,to:.01},bass:{g:.34,from:.12,to:.35},lead:{g:.15,from:.28,to:.5},kick:{g:.4,from:.4,to:.55},hat:{g:.1,from:.4,to:.6},snare:{g:.2,from:.58,to:.75},arp:{g:.11,from:.66,to:.88}};
const BASS=[1,0,0,1,0,0,1,0,1,0,0,1,0,1,0,0];   // which 16th steps of a bar the bass plays
const mtof=m=>440*2**((m-69)/12);
const ramp=(i,a,b)=>Math.min(1,Math.max(0,(i-a)/Math.max(1e-6,b-a)));
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}

// out: {ctx, dest, muted()} or a function that returns it (called at the first start, so the AudioContext exists by then); manual: no timer, the caller runs schedule()
export function createMusic(out,{manual=false}={}){
 let o=null,ac=null,bed=null,bedLv=1,sess=null,timer=null,wasMuted=false,stage=null,inten=0,ti=0;
 const get=()=>{if(!o){o=typeof out==='function'?out():out;if(!o)return false;ac=o.ctx}return true};
 function noise(){const b=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),d=b.getChannelData(0),r=rng(7);for(let i=0;i<d.length;i++)d[i]=r()*2-1;return b}
 function tone(t,f,dur,type,gain,dest,{att=.01,rel=.12,lp=0}={}){
  const s=ac.createOscillator(),g=ac.createGain();s.type=type;s.frequency.value=f;let n=s;
  if(lp){const q=ac.createBiquadFilter();q.type='lowpass';q.frequency.value=lp;s.connect(q);n=q}
  n.connect(g);g.connect(dest);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+att);g.gain.setTargetAtTime(0,t+dur,rel/3);s.start(t);s.stop(t+dur+rel*2)}
 function hit(t,dur,kind,gain,dest){
  const s=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter();s.buffer=sess.noise;f.type=kind==='hat'?'highpass':'bandpass';f.frequency.value=kind==='hat'?7000:1800;
  s.connect(f);f.connect(g);g.connect(dest);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.start(t,Math.random()*.5);s.stop(t+dur+.02)}
 function kick(t,dest){const s=ac.createOscillator(),g=ac.createGain();s.frequency.setValueAtTime(130,t);s.frequency.exponentialRampToValueAtTime(42,t+.16);
  s.connect(g);g.connect(dest);g.gain.setValueAtTime(1,t);g.gain.exponentialRampToValueAtTime(.001,t+.22);s.start(t);s.stop(t+.25)}
 function setLayers(i,t){for(const k in LAYERS){const L=LAYERS[k];sess.lay[k].gain.setTargetAtTime(L.g*ramp(i,L.from,L.to),t,.7)}}
 // one 16th step: bar = 16 steps; the stage's prog says which scale degree the bar is built on
 function step(t,n,len){
  const S=sess.def,sc=SCALES[S.mode],deg=d=>S.root+sc[((d%7)+7)%7]+12*Math.floor(d/7),bar=Math.floor(n/16),st=n%16,d=S.prog[bar%S.prog.length],L=sess.lay,I=inten;
  const chord=[deg(d),deg(d+2),deg(d+4)];
  if(st===0)for(const m of chord)for(const dt of[-6,6])tone(t,mtof(m)*2**(dt/1200),len*16*.98,'triangle',.5,L.pad,{att:.5,rel:.6});
  if(BASS[st]&&I>.1)tone(t,mtof(deg(d)-24),len*1.6,'sawtooth',1,L.bass,{att:.005,rel:.1,lp:380+I*300});
  if(I>.25&&st%4===0){const r=sess.r();if(r<.7)tone(t,mtof(deg(d+[0,2,4,1,3,4][Math.floor(sess.r()*6)])+12),len*(r<.3?3.4:1.7),S.lead,1,L.lead,{att:.02,rel:.15,lp:2400})}
  if(I>.38&&st%4===0)kick(t,L.kick);
  if(I>.38&&st%2===0)hit(t,.04,'hat',1,L.hat);
  if(I>.56&&(st===4||st===12))hit(t,.13,'snare',1,L.snare);
  if(I>.62&&(I>.85||st%2===0))tone(t,mtof(chord[(n>>(I>.85?0:1))%3]+24),len*.9,'square',1,L.arp,{att:.003,rel:.05,lp:3200})}
 // schedule every step that starts before upTo (seconds on the context's clock); silent: keep the time moving but make no sound (muted)
 function schedule(upTo,silent=false){if(!sess)return;
  while(sess.next<upTo){ti+=(inten-ti)*.15;const len=60/(S_bpm()*(1+.12*ti))/4;if(!silent)step(sess.next,sess.n,len);sess.next+=len;sess.n++}}
 const S_bpm=()=>sess.def.bpm;
 function tick(){if(!sess)return;const m=o.muted();if(m!==wasMuted){wasMuted=m;sess.out.gain.setTargetAtTime(m?0:1,ac.currentTime,.05)}schedule(ac.currentTime+.3,m)}
 function start(name,i=.4,at=null){
  if(!STAGES[name])throw new Error('music: no stage '+name);
  if(sess&&stage===name){setIntensity(i);return}
  if(sess)stop(.8);
  if(!get())return;stage=name;inten=ti=i;
  const out=ac.createGain();out.gain.value=0;if(!bed){bed=ac.createGain();bed.gain.value=bedLv;bed.connect(o.dest)}out.connect(bed);out.gain.setTargetAtTime(o.muted()?0:1,at??ac.currentTime,.4);
  const lay={};for(const k in LAYERS){lay[k]=ac.createGain();lay[k].gain.value=0;lay[k].connect(out)}
  sess={def:STAGES[name],out,lay,n:0,next:(at??ac.currentTime)+.05,r:rng(name.split('').reduce((a,c)=>a*31+c.charCodeAt(0),7)),noise:noise()};
  wasMuted=o.muted();setLayers(i,at??ac.currentTime);
  if(!manual){tick();timer=setInterval(tick,60)}}
 function setIntensity(i){inten=Math.min(1,Math.max(0,i));if(sess)setLayers(inten,ac.currentTime)}
 function stop(fade=1){if(!sess)return;const s=sess;sess=null;stage=null;clearInterval(timer);timer=null;s.out.gain.setTargetAtTime(0,ac.currentTime,fade/3);setTimeout(()=>{try{s.out.disconnect()}catch(e){}},fade*1000+400)}
 // under(v): the whole bed at v of its level (the low-HP heartbeat plays over it)
 function under(v){if(v===bedLv)return;bedLv=v;if(bed)bed.gain.setTargetAtTime(v,ac.currentTime,.25)}
 return {held:null,start,setIntensity,under,stop,schedule,get active(){return !!sess},get stage(){return stage},get intensity(){return inten},
  graph(){return sess?{node:'music',stage,layers:Object.keys(sess.lay),playing:!wasMuted}:null}}}

export const music=createMusic(()=>sfx.musicOut());
