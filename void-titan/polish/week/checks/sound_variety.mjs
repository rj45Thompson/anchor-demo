import {existsSync} from 'node:fs';
// "It's very repeating" (RJ): measures what the game's sound actually repeats. Headless, no browser, no audio device.
//   node sound_variety.mjs            run the checks (exit 1 while the sound repeats too much)
//   node sound_variety.mjs --report   also print the per-sound table
// Seeded CPU fights (all 6 bosses, 5 heroes each) are played; every fx event goes through the same rules view.js uses and into the REAL sfx.js graph
// on a fake AudioContext. A TAKE is what you would hear: the recordings started by one play, with the filters on the way. Playback rate is left out on
// purpose (a little pitch jitter is not a new sound), and so is the hero's or boss's colour filter (it is the same all fight).
const DT=1/60;
const stream=seed=>()=>{seed=(seed+0x6D2B79F5)|0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
// the sim and the sound code each get their own random stream, so a change to the sound leaves the fights exactly as they were
const simRand=stream(12345),soundRand=stream(999),heard=fn=>{Math.random=soundRand;try{return fn()}finally{Math.random=simRand}};Math.random=simRand;
let simMs=1000;performance.now=()=>simMs;

// ---- a fake AudioContext that remembers what was started ----
let started=[],nid=0;
const param=()=>({value:0,setValueAtTime(v){this.value=v},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
const node=(kind)=>({kind,id:++nid,out:[],connect(d){this.out.push(d);return d},disconnect(){},gain:param(),frequency:param(),Q:param(),playbackRate:Object.assign(param(),{value:1}),
 threshold:param(),ratio:param(),attack:param(),release:param(),pan:param(),type:'',fftSize:2048,getFloatTimeDomainData(){},buffer:null,loop:false,
 start(at){if(this.kind==='src'||this.kind==='osc')started.push({node:this,at})},stop(){}});
function fakeCtx(){return {get currentTime(){return simMs/1000},state:'running',sampleRate:44100,destination:node('dest'),resume(){},
 createGain:()=>node('gain'),createOscillator:()=>node('osc'),createBiquadFilter:()=>node('filter'),createBufferSource:()=>node('src'),createStereoPanner:()=>node('pan'),
 createDynamicsCompressor:()=>node('comp'),createAnalyser:()=>node('an'),
 createBuffer:(c,n,sr)=>{const d=new Float32Array(n);return {id:'buf'+(++nid),duration:n/sr,length:n,sampleRate:sr,getChannelData:()=>d,copyToChannel(a){d.set(a)}}},
 decodeAudioData(d,res){res({url:d.url,id:d.url,duration:.6,length:26460,sampleRate:44100,getChannelData:()=>new Float32Array(26460)})}}}
globalThis.window={AudioContext:function(){}};
globalThis.fetch=async u=>({ok:true,arrayBuffer:async()=>({url:u.split('/').pop()})});

const game=new URL('../../../',import.meta.url);
const imp=f=>import(new URL(f,game));
const {createSfx,BANK}=await imp('sfx.js');
const {ROSTER,BOSSES,newState,addHero,pickBoss,step,cpuInput}=await imp('sim.js');
const {VOICE,voiceKey}=await imp('voices.js');
const {createSoundtrack}=await imp('soundtrack.js');

const ac=fakeCtx(),sfx=createSfx('./sfx/',{ctx:ac});sfx.unlock();
await Promise.all(Object.keys(BANK).filter(k=>!BANK[k].from).map(k=>sfx.load(k)));
await new Promise(r=>setTimeout(r,20));

const takeSig=()=>started.map(({node:s})=>{let sig=s.buffer?s.buffer.id:'osc',n=s.out[0],hop=0;while(n&&hop++<4&&(n.kind==='filter'||n.kind==='gain')){if(n.kind==='filter'&&!n.char)sig+='~'+n.type+Math.round(n.frequency.value)+'/'+Math.round(n.gain.value);n=n.out[0]}return sig}).sort().join('+');
const plays={},log=[];
function play(key,o={}){started=[];heard(()=>sfx.play(key,o));if(!started.length)return;const sig=takeSig(),p=plays[key]||(plays[key]={n:0,takes:new Set(),files:new Set(),repeats:0,last:null,times:[]});
 p.n++;p.takes.add(sig);for(const {node:s} of started)if(s.buffer)p.files.add(s.buffer.id);if(p.last===sig)p.repeats++;p.last=sig;p.times.push(simMs);log.push(simMs)}

// ---- the fights ----
const snd=createSoundtrack({sfx:{play:(k,o)=>play(k,o)},music:{held:true,under(){}},rumble:{play(){},all(){}},VOICE,ROSTER,voiceKey,BANK,pausedEl:()=>false,beat:{frame(){}},turned:()=>false});
let fightSecs=0,hi=0;
for(let f=0;f<BOSSES.length;f++){const id=BOSSES[f].id,S=newState();for(let k=0;k<5;k++)addHero(S,{ch:hi++%ROSTER.length,cpu:k>1});
 if(BOSSES[f].mega)S.done=BOSSES.filter(b=>!b.mega).map(b=>b.id);
 if(!pickBoss(S,id))throw new Error('could not start '+id);const mine=S.heroes.slice(0,2).map(h=>h.id),last={};let endT=0,combo=0,comboT=0;
 for(let i=0;i<120/DT&&endT<3;i++){const inp={};for(const h of S.heroes)inp[h.id]=cpuInput(S,h,DT);step(S,DT,inp);simMs+=DT*1000;fightSecs+=DT;if(S.phase!=='play')endT+=DT;
  for(const [k,...a] of S.fx){
   if(k==='s'){const n=a[0];if(!last[n]||simMs-last[n]>40){last[n]=simMs;const h=S.heroes.find(o=>o.id===a[1]);play(n,{who:h&&ROSTER[h.ch].n,boss:S.bossId})}}
   else if(k==='vo'){const h=S.heroes.find(o=>o.id===a[0]);if(!h)continue;const v=VOICE[ROSTER[h.ch].n],key=voiceKey(v.g,a[1]);if(BANK[key])play(key,{rate:v.p,who:ROSTER[h.ch].n})}
   else if(k==='cp'&&mine.includes(a[0])){if(simMs-comboT>700)combo=0;comboT=simMs;for(let c=0;c<Math.min(3,a[1].length);c++)play('coin',{rate:Math.pow(2,Math.min(14,combo++)/12)})}}
  heard(()=>snd.frame({ph:S.phase,h:S.heroes,b:{id:S.bossId,state:S.boss.state,phase:S.boss.phase}},mine));S.fx.length=0}
 simMs+=5000}

// ---- judge ----
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
const min=fightSecs/60,rows=Object.entries(plays).sort((a,b)=>b[1].n-a[1].n);
const total=rows.reduce((s,r)=>s+r[1].n,0),files=new Set(rows.flatMap(r=>[...r[1].files])),takes=rows.reduce((s,r)=>s+r[1].takes.size,0),repeats=rows.reduce((s,r)=>s+r[1].repeats,0);
const RARE=new Set(['victory','defeat','join','ui_unlock','revive']);
if(process.argv.includes('--report')){console.log('key                  plays  /min  takes files backToBack');for(const [k,p] of rows)console.log(k.padEnd(20),String(p.n).padStart(5),(p.n/min).toFixed(1).padStart(6),String(p.takes.size).padStart(5),String(p.files.size).padStart(5),String(p.repeats).padStart(6))}
console.log(`fights: ${fightSecs.toFixed(0)} s, ${total} sounds (${(total/fightSecs).toFixed(1)}/s), ${rows.length} keys, ${files.size} distinct recordings, ${takes} distinct takes, ${repeats} back-to-back repeats`);
let peak=0;for(let i=0,j=0;i<log.length;i++){while(log[i]-log[j]>1000)j++;peak=Math.max(peak,i-j+1)}
console.log(`busiest second: ${peak} sounds`);
// 1. enough takes: a sound heard 6+ times a minute needs 6, every other in-fight sound 3 (rare stingers excepted)
const few=rows.filter(([k,p])=>!RARE.has(k)&&p.takes.size<Math.min(p.n,p.n/min>=6?6:3));
ok(!few.length,few.length+' sounds have too few takes: '+few.slice(0,12).map(([k,p])=>`${k} ${p.takes.size} (x${p.n})`).join(', '));
// 2. never the same take twice in a row
const rep=rows.filter(([k,p])=>!RARE.has(k)&&p.repeats);
ok(!rep.length,rep.length+' sounds repeat a take back to back: '+rep.slice(0,10).map(([k,p])=>k+' x'+p.repeats).join(', '));
// 3. no pile-up: one key at most 8 starts in any second, and at most 26 sounds in any second
const piles=rows.map(([k,p])=>{let m=0;for(let i=0,j=0;i<p.times.length;i++){while(p.times[i]-p.times[j]>1000)j++;m=Math.max(m,i-j+1)}return [k,m]}).filter(r=>r[1]>8);
ok(!piles.length,'piles up: '+piles.map(r=>r.join(' x')+' in 1 s').join(', '));
ok(peak<=26,'busiest second has '+peak+' sounds (limit 26)');

// 4. the places that are not a fight have their own sounds
const NEED=['coin_flip','coin_land','reel_tick','reel_stop','card_deal','chip','casino_win','casino_lose','ui_back','ui_buy','ui_sell','town_step','station'];
const missing=NEED.filter(k=>!BANK[k]);
ok(!missing.length,'no sound of its own for: '+missing.join(', '));
for(const k of NEED.filter(k=>BANK[k])){started=[];const seen=new Set();let back=0,prev=null;for(let i=0;i<24;i++){simMs+=400;started=[];sfx.play(k);const s=takeSig();if(s){seen.add(s);if(s===prev)back++;prev=s}}
 ok(seen.size>=3&&!back,k+': '+seen.size+' takes, '+back+' back to back')}

// 5. recorded audio only (RJ 12-14: no generated sound): every name plays a recording on disk
const fake=Object.keys(BANK).filter(k=>BANK[k].syn||!existsSync(new URL(`sfx/${BANK[k].from||k}_1.ogg`,game)));
ok(!fake.length,'no recording behind: '+fake.join(', '));
// 6. real recordings where a stand-in was (RJ 12-14): a town and an arena ambience, and coins, cards, chips and footsteps of their own
const own=(k,n)=>ok(BANK[k]&&!BANK[k].from&&BANK[k].n>=n,k+': needs '+n+'+ recordings of its own');
own('coin',4);own('card_deal',6);own('chip',6);own('step',6);
ok(['coin_flip','coin_land'].every(k=>BANK[k]?.from==='coin'),'the coin toss does not sound like a coin');
ok(BANK.town_step?.from==='step','town_step is not a footstep recording');
for(const k of['amb_town','amb_arena'])ok(BANK[k]?.loop&&BANK[k].loopSec>=20&&existsSync(new URL(`sfx/${k}_1.ogg`,game))&&existsSync(new URL(`sfx/${k}_1.mp3`,game)),k+': no recorded ambience loop of 20 s or more');
if(existsSync(new URL('ambience.js',game))){const {createAmbience,ambienceFor}=await imp('ambience.js');
 ok(ambienceFor('lobby')==='amb_town'&&ambienceFor('local','play')==='amb_arena'&&ambienceFor('guest','play')==='amb_arena'&&ambienceFor('menu')===null&&ambienceFor('local','select')===null,'ambience is heard in the wrong places');
 const on=new Set(),amb=createAmbience({sfx:{loop:k=>({set(){on.add(k)},stop(){on.delete(k)}})}});
 amb.frame('amb_town');amb.frame('amb_arena');ok(on.size===1&&on.has('amb_arena'),'two ambiences at once');amb.frame(null);ok(!on.size,'the ambience does not stop')}
else ok(false,'no ambience.js');
console.log('note: the boss music is unchanged (synthesized, comes round every 12 bars); it waits for recorded tracks');
console.log(fails?`FAIL sound variety: ${fails}`:'PASS sound variety');process.exit(fails?1:0);
