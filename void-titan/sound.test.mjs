// h-sound: the sound mix classes, the music, the jump / land efforts and the pad rumble, with fake audio and fake pads (no browser).
import {BANK,CLASSES,classOf,TRIM} from './sfx.js';
import {STAGES,createMusic} from './music.js';
import {createRumble,strength,duration} from './rumble.js';
import {createSoundtrack,intensityFor} from './soundtrack.js';
import {VOICE,voiceKey} from './voices.js';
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
{const played=[],sfx={play:(k,o)=>played.push(k)},musicLog=[],mus={held:null,active:false,stage:null,start(s,i){this.active=true;this.stage=s;musicLog.push(['start',s,i])},setIntensity(i){musicLog.push(['i',i])},stop(){this.active=false;musicLog.push(['stop'])}};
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
if(!fails)console.log('PASS sound: classes, music layers and stages, rumble rules, jump/land efforts');
