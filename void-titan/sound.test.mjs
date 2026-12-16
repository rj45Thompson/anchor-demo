// h-sound: the sound mix classes, the music, the jump / land efforts and the pad rumble, with fake audio and fake pads (no browser).
import {BANK,CLASSES,classOf,TRIM} from './sfx.js';
import {STAGES,createMusic} from './music.js';
import {createRumble,strength,duration} from './rumble.js';
import {createSoundtrack,intensityFor} from './soundtrack.js';
import {VOICE,voiceKey} from './voices.js';
import {createHeartbeat,lowHpLevel,beatPeriod} from './heartbeat.js';
import {ROSTER,BOSSES} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL sound:',m)}};

// sound-mix: every key has a class, every class has a trim, voices/heavies sit where the mix targets say
for(const k in BANK)ok(CLASSES.includes(classOf(k)),k+' has no class');
for(const c of CLASSES)ok(typeof TRIM[c]==='number'&&TRIM[c]>0,'class '+c+' has no trim');
ok(classOf('impact_heavy')==='hit'&&classOf('slam')==='boss'&&classOf('vo_m_hurt')==='voice'&&classOf('vo_f_jump')==='move','class examples');
ok(TRIM.boss<1&&TRIM.music<TRIM.boss,'the boss sits below the specials and the music below the boss');

// music: one stage per boss, procedural, layers by intensity
for(const b of BOSSES)ok(STAGES[b.id],'no music stage for boss '+b.id);
ok(new Set(Object.values(STAGES).map(s=>s.root+s.mode+s.bpm)).size===Object.keys(STAGES).length,'two stages share key, mode and tempo');
ok(intensityFor({state:'intro',phase:1})<intensityFor({phase:1})&&intensityFor({phase:1})<intensityFor({phase:2})&&intensityFor({phase:3})===1,'intensity rises with the boss phase and is 1 in the last');
// a fake context counts the oscillators each layer schedules at low and full intensity
function fakeCtx(){let n=0;const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}});
 const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),start(){n++},stop(){},buffer:null,type:'',Q:param()});
 return {currentTime:0,sampleRate:44100,createGain:node,createOscillator:node,createBiquadFilter:node,createBufferSource:node,createBuffer:()=>({getChannelData:()=>new Float32Array(44100)}),get started(){return n}}}
for(const I of [.1,1]){const c=fakeCtx(),m=createMusic({ctx:c,dest:{},muted:()=>false},{manual:true});m.start('colossus',I,0);m.schedule(8);ok(c.started>0,'no notes at intensity '+I);ok(m.graph().layers.length===7,'music layers');
 (I===.1?(globalThis.lo=c.started):(globalThis.hi=c.started))}
ok(globalThis.hi>globalThis.lo*2,'full intensity is not busier than low ('+globalThis.hi+' vs '+globalThis.lo+' notes)');
{const c=fakeCtx(),m=createMusic({ctx:c,dest:{},muted:()=>true},{manual:true});m.start('knight',1,0);m.schedule(4,true);ok(c.started===0,'a muted bed still makes notes')}

// rumble: no pad = nothing; a pad gets dual-rumble, harder for a longer hold; closer than 90 ms and weaker is dropped
{const none=createRumble({pads:()=>[]});ok(none.play(0,.1,'x')===false&&none.all(.1,'x')===0&&none.log.length===0,'no pad must do nothing');
 const noAct=createRumble({pads:()=>[{vibrationActuator:null}]});ok(noAct.all(.1,'x')===0,'a pad with no actuator must do nothing');
 const calls=[];let t=0;const pad={vibrationActuator:{playEffect:(k,p)=>{calls.push([k,p]);return Promise.resolve()}}};
 const r=createRumble({pads:()=>[pad,undefined],now:()=>t});
 ok(strength(.12)>strength(.06)&&duration(.12)>duration(.06)&&strength(.12)<=.9,'strength and duration follow the hold');
 ok(r.all(.06,'impact')===1&&calls[0][0]==='dual-rumble'&&calls[0][1].strongMagnitude===+strength(.06).toFixed(3),'a heavy impact pulses the pad');
 t=30;ok(r.play(0,.06,'impact')===false,'a same-strength pulse 30 ms later is dropped');
 t=40;ok(r.play(0,.12,'hurt')===true&&r.log.length===2&&r.log[1].why==='hurt','a stronger pulse goes through');
 const red=createRumble({pads:()=>[pad],reduce:()=>true,now:()=>1000});red.play(0,.12,'x');ok(calls[calls.length-1][1].strongMagnitude<strength(.12),'reduced motion halves it')}

// soundtrack: jump / land efforts from the hero's state, own-hero hurt rumble, music from the boss
{const played=[],sfx={play:(k,o)=>played.push(k)},musicLog=[],mus={held:null,active:false,stage:null,under(){},start(s,i){this.active=true;this.stage=s;musicLog.push(['start',s,i])},setIntensity(i){musicLog.push(['i',i])},stop(){this.active=false;musicLog.push(['stop'])}};
 const pulses=[],rum={play:(i,h,w)=>pulses.push([i,w]),all:()=>0};
 const ch=ROSTER.findIndex(r=>VOICE[r.n].g==='f'),chm=ROSTER.findIndex(r=>VOICE[r.n].g==='m');
 const st=createSoundtrack({sfx,music:mus,rumble:rum,VOICE,ROSTER,voiceKey,BANK});
 const hero=(o)=>({id:1,ch,x:0,hp:100,maxHp:100,ground:true,jumps:0,down:false,...o}),S=(h,b)=>({ph:'play',h:[h],b:{id:'champion',state:'fight',phase:1,...b}});
 st.frame(S(hero({})),[1]);ok(mus.active&&mus.stage==='champion','the boss stage starts');
 const seed=Math.random;Math.random=()=>0;
 st.frame(S(hero({jumps:1,ground:false})),[1]);ok(played.includes('vo_f_jump'),'a jump has no effort: '+played);
 // a landing after less than 0.55 s in the air is quiet; after a real fall it is heard
 st.frame(S(hero({jumps:1,ground:true})),[1]);ok(!played.includes('vo_f_land'),'a hop landed loudly');
 st.frame(S(hero({jumps:1,ground:false})),[1]);const t0=performance.now();while(performance.now()-t0<600);st.frame(S(hero({jumps:1,ground:true})),[1]);ok(played.includes('vo_f_land'),'a long fall has no landing effort');
 st.frame(S(hero({hp:70})),[1]);ok(pulses.length===2&&pulses.every(p=>p[1]==='hurt'),'own hero hurt must rumble both pads of a one-player game: '+JSON.stringify(pulses));
 pulses.length=0;st.frame(S(hero({hp:40})),[2]);ok(pulses.length===0,'a hero that is not yours must not rumble your pad');
 Math.random=seed;
 st.frame(S(hero({}),{phase:3}),[1]);ok(musicLog.some(m=>m[0]==='i'&&m[1]===1),'the last phase did not set full intensity');
 st.frame({ph:'select',h:[],b:null},[1]);ok(!mus.active,'the bed keeps playing outside a fight')}
// low-hp-heartbeat: the level, the node that exists only while a hero of yours is low, and when the soundtrack asks for it
{const S=(hp,o={})=>({ph:'play',h:[{id:1,ch:0,hp,maxHp:100,ground:true,jumps:0,down:false,...o}],b:{id:'champion',state:'fight',phase:1}});
 ok(lowHpLevel(S(100),[1])===0&&lowHpLevel(S(30),[1])===0&&Math.abs(lowHpLevel(S(15),[1])-.5)<1e-9,'level: 0 down to 30 %, .5 at 15 %');
 ok(lowHpLevel(S(5,{down:true}),[1])===0&&lowHpLevel(S(5),[2])===0,'a downed hero and another player\'s hero are silent');
 ok(beatPeriod(1)<beatPeriod(.1),'the heart must beat faster near death');
 let started=0,muted=false;const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}});
 const node=()=>({connect(){},disconnect(){},gain:param(),start(){},stop(){}}),rec={},srcs=[];
 const ctx={currentTime:0,createGain:node,createBufferSource:()=>{const n={connect(){},start(){started++},buffer:null};srcs.push(n);return n}};let asked=0,loaded=false;
 const hb=createHeartbeat(()=>{asked++;return {ctx,dest:{},muted:()=>muted,beat:()=>loaded?rec:null}});
 const run=(k,secs)=>{const a=started;for(let t=0;t<secs;t+=1/60){ctx.currentTime+=1/60;hb.frame(k)}return started-a};   // one recording a beat
 hb.frame(0);ok(!hb.graph()&&!asked,'at full health there is no node and no audio is asked for');
 ok(run(1,2)===0,'until the recording has loaded nothing plays');loaded=true;hb.stop();
 const slow=run(.1,10),fast=run(1,10);ok(hb.graph()&&hb.graph().node==='heartbeat','under 30 % the node is in the graph');
 ok(slow>=11&&slow<=13&&fast>=20&&fast<=22,'beats in 10 s: '+slow+' just under 30 %, '+fast+' near 0');
 ok(srcs.length&&srcs.every(x=>x.buffer===rec),'every beat plays the recording');
 // heartbeat-no-synth: no generated sound in this file
 ok(!/createOscillator|createBuffer\(|createPeriodicWave/.test((await import('fs')).readFileSync(new URL('./heartbeat.js',import.meta.url),'utf8')),'heartbeat.js must not synthesize its sound');
 hb.frame(0);ok(!hb.graph(),'healed: the node is gone');
 hb.frame(1);muted=true;const m=run(1,3);ok(!hb.graph()&&m===0,'muted: nothing plays');
 const got=[],under=[],mus={held:null,active:false,stage:null,start(){},setIntensity(){},stop(){},under:v=>under.push(v)};
 let paused=false,sideways=false;
 const st=createSoundtrack({sfx:{play(){}},music:mus,rumble:{play(){},all(){}},VOICE,ROSTER,voiceKey,BANK,pausedEl:()=>paused,turned:()=>sideways,beat:{frame:k=>got.push(k)}});
 const last=(s)=>{st.frame(s,[1]);return [got.at(-1),under.at(-1)]};
 let r=last(S(15));ok(r[0]===.5&&r[1]<1,'low: beat and a quieter bed, got '+r);
 r=last(S(80));ok(r[0]===0&&r[1]===1,'healed: silent and the bed back, got '+r);
 paused=true;ok(last(S(15))[0]===0,'the pause menu must silence it');paused=false;
 sideways=true;ok(last(S(15))[0]===0,'the TURN SIDEWAYS card must silence it');sideways=false;
 ok(last({...S(15),b:{id:'champion',state:'dying',phase:3}})[0]===0,'no heartbeat over the kill');
 ok(last({ph:'select',h:[],b:null})[0]===0,'no heartbeat outside a fight')}
if(!fails)console.log('PASS sound: classes, music layers and stages, rumble rules, jump/land efforts');
