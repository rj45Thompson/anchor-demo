import {goreSfxGain,getGore} from './goremeter.js';
// Sampled sound effects for Stickman Boss Fight (UC-SBF11 steps 3-4).
// The sounds are cuts from the Sonniss #GameAudioGDC 2019 bundle, built by polish/tools/sfx_build.py;
// sfx/SOURCES.md says which source file each one came from.
//
// BANK is the sound map: every sound name the sim (fx 's' events), view.js and main.js play.
//   n    how many variants exist on disk (sfx/<name>_1 .. _n); they are played round-robin, never the same twice in a row
//   v    volume (0..1) on top of the files' common -16 LUFS loudness
//   p    priority: 0 quiet and frequent (steps, hits), 1 normal, 2 big (ducks every quieter sound for a moment)
//   j    pitch jitter (+-), default .05
// Files load after the first user input (the AudioContext can only start then). A file that fails to
// load or decode is logged with console.error and its sound stays silent: there is no synth stand-in.
export const BANK={
 punch:{n:4,v:.75,p:1},slash:{n:3,v:.7,p:1},shot:{n:4,v:.5,p:0},
 // lmh-attacks: the heavy swing reuses its light recording played 22 % lower and louder (from + rate: no new file) until impact-sf cuts its own
 punch_heavy:{from:'punch',rate:.78,v:.95,p:1},
 // impact-sf: the body thump layered under an element hit - a deep punch for medium, the slam's low end for heavy (from + rate, no new file)
 impact_med:{from:'punch',rate:.62,v:.7,p:1},
 // sfx-more (RJ 12-10 "need more sound effects"): moments that were silent, from recordings already in the bank at a new pitch
 // coins (12-10): the pickup ding is the menu confirm bell two octaves-ish up (rate 2.6); coins3d.js raises it a semitone per quick pickup
 coin:{from:'ui_confirm',rate:2.6,v:.3,p:0,j:.01},
 levelup:{from:'ui_unlock',rate:1.15,v:.6,p:1},drop:{from:'jump',rate:.72,v:.35,p:0},combo:{from:'ui_confirm',rate:1.35,v:.55,p:1},
 blink:{from:'zap',rate:1.4,v:.5,p:1},star_spawn:{from:'bolt',rate:.7,v:.4,p:0},
 // voices-mf: hero voices (voices.js picks the gender and the hero's pitch). Male down = the hurt grunt deeper; female super = her attack shout lower and louder
 vo_m_attack:{n:1,v:.7,p:1,j:.03},vo_m_super:{n:1,v:.85,p:2,j:.02},vo_m_hurt:{n:1,v:.65,p:1,j:.04},vo_m_down:{from:'vo_m_hurt',rate:.8,v:.8,p:1},
 vo_f_attack:{n:1,v:.7,p:1,j:.03},vo_f_super:{from:'vo_f_attack',rate:.9,v:.9,p:2},vo_f_hurt:{n:1,v:.65,p:1,j:.04},vo_f_down:{n:1,v:.75,p:1,j:.02},vo_f_win:{n:1,v:.7,p:1,j:0},
 // voice-jump: short efforts on a jump and a hard landing (view.js detects them from the hero's state; quiet and frequent, so p:0)
 vo_m_jump:{n:1,v:.5,p:0,j:.05},vo_f_jump:{n:1,v:.5,p:0,j:.05},vo_m_land:{n:1,v:.5,p:0,j:.05},vo_f_land:{n:1,v:.5,p:0,j:.05},
 impact_heavy:{from:'slam',rate:1.25,v:.65,p:2},slash_heavy:{from:'slash',rate:.78,v:.9,p:1},shot_heavy:{from:'shot',rate:.8,v:.7,p:1},
 jump:{n:3,v:.45,p:0},land:{n:2,v:.5,p:0},step:{n:3,v:.22,p:0,j:.08},
 hurt:{n:3,v:.7,p:1,j:.04},down:{n:1,v:.8,p:1},
 zap:{n:3,v:.6,p:1},thunder:{n:1,v:.9,p:2},big:{n:3,v:1,p:2},
 charge:{n:2,v:.6,p:1},beam_charge:{n:1,v:.7,p:1},beam:{n:1,v:.8,p:2},laser:{n:1,v:.55,p:1},bolt:{n:2,v:.4,p:0},
 slam:{n:3,v:.9,p:2},shockwave:{n:2,v:.75,p:1},
 shard:{n:2,v:.5,p:0},shard_rain:{n:1,v:.75,p:1},nova_charge:{n:1,v:.8,p:1},nova:{n:1,v:1,p:2},
 blackhole:{n:2,v:.85,p:2},meteor:{n:1,v:.75,p:1},meteor_hit:{n:2,v:.65,p:1},
 shield:{n:2,v:.6,p:1},revive:{n:1,v:.6,p:1,j:0},
 roar:{n:3,v:.95,p:2,j:.06},join:{n:1,v:.6,p:1,j:0},
 hit_phys:{n:4,v:.4,p:0},hit_fire:{n:1,v:.45,p:0},hit_ice:{n:2,v:.45,p:0},hit_shock:{n:2,v:.4,p:0},
 hit_light:{n:2,v:.4,p:0},hit_dark:{n:1,v:.45,p:0},hit_nature:{n:2,v:.45,p:0},hit_earth:{n:3,v:.45,p:0},
 hit_sound:{n:2,v:.4,p:0},hit_time:{n:2,v:.4,p:0},hit_cosmic:{n:2,v:.4,p:0},hit_acid:{n:3,v:.45,p:0},
 // UC-SBF12: one sound of its own per hero special (sim fx 'ab' -> 'ab_<Hero>_<slot>'); slot 2, the super, is a stinger
 ab_Storm_0:{n:1,v:.8,p:1,j:.03},ab_Storm_1:{n:1,v:.8,p:1,j:.03},ab_Storm_2:{n:1,v:.95,p:2,j:.015},
 ab_Blade_0:{n:1,v:.8,p:1,j:.03},ab_Blade_1:{n:1,v:.8,p:1,j:.03},ab_Blade_2:{n:1,v:.95,p:2,j:.015},
 ab_Frost_0:{n:1,v:.8,p:1,j:.03},ab_Frost_1:{n:1,v:.8,p:1,j:.03},ab_Frost_2:{n:1,v:.95,p:2,j:.015},
 ab_Ember_0:{n:1,v:.8,p:1,j:.03},ab_Ember_1:{n:1,v:.8,p:1,j:.03},ab_Ember_2:{n:1,v:.95,p:2,j:.015},
 ab_Aegis_0:{n:1,v:.8,p:1,j:.03},ab_Aegis_1:{n:1,v:.8,p:1,j:.03},ab_Aegis_2:{n:1,v:.95,p:2,j:.015},
 ab_Lumen_0:{n:1,v:.8,p:1,j:.03},ab_Lumen_1:{n:1,v:.8,p:1,j:.03},ab_Lumen_2:{n:1,v:.95,p:2,j:.015},
 ab_Volt_0:{n:1,v:.8,p:1,j:.03},ab_Volt_1:{n:1,v:.8,p:1,j:.03},ab_Volt_2:{n:1,v:.95,p:2,j:.015},
 ab_Titan_0:{n:1,v:.8,p:1,j:.03},ab_Titan_1:{n:1,v:.8,p:1,j:.03},ab_Titan_2:{n:1,v:.95,p:2,j:.015},
 ab_Shade_0:{n:1,v:.8,p:1,j:.03},ab_Shade_1:{n:1,v:.8,p:1,j:.03},ab_Shade_2:{n:1,v:.95,p:2,j:.015},
 ab_Hawk_0:{n:1,v:.8,p:1,j:.03},ab_Hawk_1:{n:1,v:.8,p:1,j:.03},ab_Hawk_2:{n:1,v:.95,p:2,j:.015},
 ab_Echo_0:{n:1,v:.8,p:1,j:.03},ab_Echo_1:{n:1,v:.8,p:1,j:.03},ab_Echo_2:{n:1,v:.95,p:2,j:.015},
 ab_Rivet_0:{n:1,v:.8,p:1,j:.03},ab_Rivet_1:{n:1,v:.8,p:1,j:.03},ab_Rivet_2:{n:1,v:.95,p:2,j:.015},
 ab_Zen_0:{n:1,v:.8,p:1,j:.03},ab_Zen_1:{n:1,v:.8,p:1,j:.03},ab_Zen_2:{n:1,v:.95,p:2,j:.015},
 ab_Thorn_0:{n:1,v:.8,p:1,j:.03},ab_Thorn_1:{n:1,v:.8,p:1,j:.03},ab_Thorn_2:{n:1,v:.95,p:2,j:.015},
 ab_Tempo_0:{n:1,v:.8,p:1,j:.03},ab_Tempo_1:{n:1,v:.8,p:1,j:.03},ab_Tempo_2:{n:1,v:.95,p:2,j:.015},
 ab_Star_0:{n:1,v:.8,p:1,j:.03},ab_Star_1:{n:1,v:.8,p:1,j:.03},ab_Star_2:{n:1,v:.95,p:2,j:.015},
 ab_Kage_0:{n:1,v:.8,p:1,j:.03},ab_Kage_1:{n:1,v:.8,p:1,j:.03},ab_Kage_2:{n:1,v:.95,p:2,j:.015},
 ab_Valor_0:{n:1,v:.8,p:1,j:.03},ab_Valor_1:{n:1,v:.8,p:1,j:.03},ab_Valor_2:{n:1,v:.95,p:2,j:.015},
 ab_Brew_0:{n:1,v:.8,p:1,j:.03},ab_Brew_1:{n:1,v:.8,p:1,j:.03},ab_Brew_2:{n:1,v:.95,p:2,j:.015},
 ab_Rage_0:{n:1,v:.8,p:1,j:.03},ab_Rage_1:{n:1,v:.8,p:1,j:.03},ab_Rage_2:{n:1,v:.95,p:2,j:.015},
 ab_Doodle_0:{n:1,v:.8,p:1,j:.03},ab_Doodle_1:{n:1,v:.8,p:1,j:.03},ab_Doodle_2:{n:1,v:.95,p:2,j:.015},
 ab_Sketch_0:{n:1,v:.8,p:1,j:.03},ab_Sketch_1:{n:1,v:.8,p:1,j:.03},ab_Sketch_2:{n:1,v:.95,p:2,j:.015},
 // chainsaw upgrade (RJ 12-10 "very loud cool wind up like a gatling"): the wind-up one-shot and a wet hit while it cuts (sim fx 's');
 // loop:1 keys are held LOOPS that view.js (chainsaw.js) runs with sfx.loop(): pitch and volume follow the rev every frame
 // the windshield wiper (goremeter.js): a swish (the slash recording pitched up) and a glassy squeak layer (the shard recording pitched up); no squeak recording exists
 wiper:{from:'slash',rate:1.9,v:.5,p:0,j:.04},wiper_sq:{from:'shard',rate:2.4,v:.22,p:0,j:.1},
 saw_start:{n:1,v:1,p:2,j:.02},saw_gore:{from:'hit_acid',rate:.8,v:.75,p:0},
 saw_run:{n:1,v:1,p:1,loop:1},saw_whine:{n:1,v:.6,p:1,loop:1},saw_cut:{n:1,v:.85,p:1,loop:1},
 ui_click:{n:1,v:.4,p:1,j:0},ui_confirm:{n:1,v:.5,p:1,j:0},ui_unlock:{n:1,v:.7,p:2,j:0},
 victory:{n:1,v:.8,p:2,j:0},defeat:{n:1,v:.8,p:2,j:0}};

// sound-mix: every sound belongs to a CLASS, and every class has its own bus with a TRIM (a gain on top of the files' common -16 LUFS and each key's v).
// The mix is tuned per class here, not per file; polish/tools/sfx_mix.py measures each class's loudness and polish/SFX_MIX.md keeps the table.
// The targets are authored for this game (nobody has listened): voices sit above hits, specials above the boss, music and footsteps well below.
export const CLASSES=['voice','hit','special','boss','move','saw','ui','stinger','music'];
const BOSS=new Set(['roar','slam','shockwave','charge','beam_charge','beam','laser','blackhole','meteor','meteor_hit','shard_rain','nova_charge','nova','thunder','big']);
const MOVE=new Set(['jump','land','step','drop']),UI=new Set(['join','levelup','combo']),HIT=new Set(['hurt','down','saw_gore']);
export function classOf(name){
 if(/^vo_._(jump|land)$/.test(name))return 'move';   // a jump breath is a movement sound: it sits with the jumps and steps
 if(name.startsWith('vo_'))return 'voice';
 if(name.startsWith('ui_')||UI.has(name))return 'ui';
 if(name==='victory'||name==='defeat')return 'stinger';
 if(name.startsWith('saw_')&&!HIT.has(name))return 'saw';
 if(MOVE.has(name))return 'move';
 if(BOSS.has(name))return 'boss';
 if(/^(punch|slash|shot|impact|hit_)/.test(name)||HIT.has(name))return 'hit';
 return 'special'}   // ab_*, zap, bolt, blink, shield, revive, shard, star_spawn: the heroes' own powers
// Measured 12-10 (polish/SFX_MIX.md). Per key, voices already sat above hits, but in a live 5-hero fight the hits (17 a second, overlapping) were 5.4 dB LOUDER
// than the voices and the boss was 0.3 LU above the specials, so: hits -4.4 dB, voices +2.9 dB, boss -4.4 dB, movement -6 dB, music well under everything.
export const TRIM={voice:1.4,hit:.6,special:1,boss:.6,move:.5,saw:1,ui:1,stinger:1,music:.2};
// a sound of the left class pulls the right classes down to this fraction while it plays (and for DUCK_BACK s after), so a voice is never buried by a pile of hits
export const CLASS_DUCK={voice:{hit:.6}};

const PHONE=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
const MAX_VOICES=PHONE?6:14;
const MUSIC_DUCK1=.7,MUSIC_DUCK2=.35,MUSIC_BACK=.9;   // music level under a priority 1 / priority 2 sound, and how long it takes to come back
const DUCK=.45,DUCK_BACK=.45;   // quieter sounds drop to 45 % under a big one and come back over .45 s

function pickExt(){
 // Safari's decodeAudioData does not reliably take Ogg Vorbis, so it gets the mp3 copies
 const a=typeof Audio==='function'?new Audio():null;
 return a&&a.canPlayType('audio/ogg; codecs="vorbis"')==='probably'&&!/^((?!chrome|android).)*safari/i.test(navigator.userAgent)?'ogg':'mp3'}

// opts.ctx: an OfflineAudioContext to build the same graph in (polish/tools/sfx_mix.py renders every key through the real graph; play(name,{at}) then schedules at that time)
function createSfx(base=new URL('./sfx/',import.meta.url).href,opts={}){
 let ac=null,master=null,lowBus=null,bigBus=null,musicBus=null,musicDuck=null,cb={},an={},flag={muted:false},unlocked=false;
 const ext=pickExt(),bufs={},loading={},bad={},rr={},voices=[],warned={};
 function ctx(){
  if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C){console.error('sfx: this browser has no Web Audio');return null}
   ac=opts.ctx||new C();master=ac.createDynamicsCompressor();master.threshold.value=-10;master.ratio.value=4;master.attack.value=.003;master.release.value=.15;master.connect(ac.destination);
   bigBus=ac.createGain();bigBus.connect(master);lowBus=ac.createGain();lowBus.connect(master);
   // sound-mix: the music has its own bus (class 'music') and a duck node it shares with no one; effects pull it down for a moment (duck())
   musicDuck=ac.createGain();musicDuck.connect(master);musicBus=ac.createGain();musicBus.gain.value=TRIM.music;musicBus.connect(musicDuck);musicBus.connect(meter('music'));an.master=ac.createAnalyser();an.master.fftSize=2048;master.connect(an.master)}
  if(ac.state==='suspended'&&!opts.ctx)ac.resume();return ac}
 // one analyser per class (fed by every voice of the class) and one gain node per class and bus: the class's TRIM lives there
 function meter(c){if(!an[c]){an[c]=ac.createAnalyser();an[c].fftSize=2048}return an[c]}
 function cbus(c,big){const k=c+(big?'+':'');if(!cb[k]){const g=ac.createGain();g.gain.value=TRIM[c];g.connect(big?bigBus:lowBus);g.connect(meter(c));cb[k]=g}return cb[k]}
 function url(name,i){return base+name+'_'+i+'.'+ext}
 function load(name){
  if(loading[name])return loading[name];const b=BANK[name];
  loading[name]=Promise.all(Array.from({length:b.n},(_,k)=>{const u=url(name,k+1);
   return fetch(u).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer()})
    .then(d=>new Promise((res,rej)=>ac.decodeAudioData(d,res,rej)))
    .catch(e=>{console.error('sfx: could not load '+u,e&&e.message||e);bad[name]=true;return null})}))
   .then(list=>{bufs[name]=list.filter(Boolean);return bufs[name]});
  return loading[name]}
 function unlock(){if(unlocked)return;if(!ctx())return;unlocked=true;for(const k in BANK)if(!BANK[k].from)load(k)}
 if(typeof addEventListener==='function')for(const ev of['pointerdown','keydown','touchend'])addEventListener(ev,unlock,{capture:true,passive:true});
 function nextIndex(name,n){if(n<2)return 0;let i=Math.floor(Math.random()*(n-1));if(i>=(rr[name]??-1))i++;rr[name]=i;return i}
 const pick=(name,n,o)=>o.variant!=null?o.variant%n:nextIndex(name,n);   // o.variant: the mix tool plays each recording in turn
 function duck(t=ac.currentTime,p=2){if(p>=2){const g=lowBus.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(DUCK,t+.02);g.linearRampToValueAtTime(1,t+.02+DUCK_BACK)}
  // the music steps back for every sound that matters (priority 1 a little, 2 a lot) and returns over MUSIC_BACK s
  const m=musicDuck.gain,to=p>=2?MUSIC_DUCK2:MUSIC_DUCK1;m.cancelScheduledValues(t);m.setValueAtTime(Math.min(m.value,1),t);m.linearRampToValueAtTime(Math.min(to,m.value),t+.03);m.linearRampToValueAtTime(1,t+.03+MUSIC_BACK)}
 function voiceSlot(p){
  const t=ac.currentTime;for(let i=voices.length-1;i>=0;i--)if(voices[i].end<=t)voices.splice(i,1);
  if(voices.length<MAX_VOICES)return true;
  // steal the oldest voice of the lowest priority, but never one that matters more than the new sound
  let w=-1;for(let i=0;i<voices.length;i++)if(voices[i].p<=p&&(w<0||voices[i].p<voices[w].p))w=i;
  if(w<0)return false;const v=voices.splice(w,1)[0];try{v.g.gain.setTargetAtTime(0,t,.01);v.s.stop(t+.05)}catch(e){}return true}
 function start(name,buf,b,o){
  const off=o.at!=null;   // an offline render schedules at a time and skips the live voice cap
  if(!off&&!voiceSlot(b.p))return;
  const t=ac.currentTime+(o.at||0),s=ac.createBufferSource(),g=ac.createGain(),j=b.j??.05;
  s.buffer=buf;s.playbackRate.value=(o.rate||1)*(1+(Math.random()*2-1)*j);
  g.gain.value=(o.vol??1)*b.v*(.9+Math.random()*.1);
  s.connect(g);g.connect(cbus(o.cls||classOf(name),b.p>=2));if(b.p>=1)duck(t,b.p);
  const cd=CLASS_DUCK[o.cls||classOf(name)];if(cd)for(const c in cd)for(const big of[false,true]){const g=cbus(c,big).gain,base=TRIM[c];g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(base*cd[c],t+.03);g.setValueAtTime(base*cd[c],t+Math.max(.03,buf.duration/s.playbackRate.value));g.linearRampToValueAtTime(base,t+Math.max(.03,buf.duration/s.playbackRate.value)+.3)}
  s.start(t);if(!off){const v={s,g,p:b.p,end:t+buf.duration/s.playbackRate.value};voices.push(v)}}
 function play(name,o={}){
  const b=BANK[name];
  const gk=goreSfxGain(name,getGore());if(gk<=0)return;if(gk<1)o={...o,vol:(o.vol??1)*gk};   // the GORE meter (goremeter.js) scales the wet sounds
  if(!b){if(!warned[name]){warned[name]=1;console.error('sfx: no sound named "'+name+'" in BANK')}return}
  if(flag.muted||!unlocked||!ac||ac.state!=='running'&&ac.state!=='suspended')return;
  if(b.from){o={...o,rate:(o.rate||1)*b.rate,cls:classOf(name)};const src=b.from,base=BANK[src];if(!base)throw new Error('sfx: '+name+' plays from unknown '+src);const l=bufs[src];
   if(l){if(l.length)start(src,l[pick(src,l.length,o)],b,o)}else load(src);return}
  const list=bufs[name];
  if(list){if(list.length)start(name,list[pick(name,list.length,o)],b,o);return}
  // not decoded yet: play it if it lands within 120 ms, otherwise the moment has passed
  const asked=performance.now();load(name).then(l=>{if(l.length&&performance.now()-asked<120&&!flag.muted)start(name,l[pick(name,l.length,o)],b,o)})}
 // loop(name) -> {set(rate, vol), stop(fall s)}: a held sound outside the one-shot voice cap (the chainsaw keeps one set per hero).
 // set() each frame glides pitch and volume there (30 ms); stop(fall) lets the pitch sink as it fades (a gatling spin-down) over fall s.
 function loop(name){const b=BANK[name];if(!b||!b.loop)throw new Error('sfx: '+name+' is not a loop in BANK');let s=null,g=null;
  const end=(fall)=>{if(!s)return;const t=ac.currentTime;if(fall>0)s.playbackRate.setTargetAtTime(Math.max(.2,s.playbackRate.value*.35),t,fall/3);
   g.gain.setTargetAtTime(0,t,Math.max(.02,fall/3));try{s.stop(t+Math.max(.1,fall)+.15)}catch(e){}s=null;g=null};
  return {set(rate,vol){if(flag.muted||!unlocked||!ac||ac.state!=='running'){end(0);return}
    const l=bufs[name];if(!l){load(name);return}if(!l.length)return;const t=ac.currentTime;
    if(!s){s=ac.createBufferSource();s.buffer=l[0];s.loop=true;g=ac.createGain();g.gain.value=0;s.connect(g);g.connect(cbus('saw',true));s.playbackRate.value=rate;s.start(t)}
    s.playbackRate.setTargetAtTime(rate,t,.03);g.gain.setTargetAtTime(vol*b.v*goreSfxGain(name,getGore()),t,.03)},
   stop(fall=0){end(fall)},get on(){return !!s}}}
 // levels(): the class meters as {class:{rms,peak}} in dBFS over the last 2048 samples (about 46 ms); graph(): what is wired (the proof the music node exists)
 const buf=new Float32Array(2048);
 function levels(){const o={};for(const c in an){an[c].getFloatTimeDomainData(buf);let sq=0,pk=0;for(let i=0;i<buf.length;i++){const a=Math.abs(buf[i]);sq+=a*a;if(a>pk)pk=a}
   o[c]={rms:10*Math.log10(sq/buf.length+1e-12),peak:20*Math.log10(pk+1e-6)}}return o}
 function graph(){return {ctx:!!ac,master:!!master,buses:['low','big','music'].filter((k,i)=>[lowBus,bigBus,musicBus][i]),classes:Object.keys(cb).sort(),meters:Object.keys(an).sort(),music:!!musicBus}}
 return {play,loop,ctx,unlock,load,useMuteFlag(a){flag=a},levels,graph,musicOut(){return ctx()&&{ctx:ac,dest:musicBus,muted:()=>flag.muted}},durOf(name){const b=BANK[name],src=b.from||name;return (bufs[src]||[]).reduce((m,x)=>Math.max(m,x.duration/(b.from?b.rate:1)),0)},get ext(){return ext},get broken(){return Object.keys(bad)},get loaded(){return Object.keys(bufs).filter(k=>bufs[k].length===BANK[k].n)},get active(){return ac?voices.filter(v=>v.end>ac.currentTime).length:0},MAX_VOICES}}

export const sfx=createSfx();
export {createSfx};
