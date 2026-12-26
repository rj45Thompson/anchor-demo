import {goreSfxGain,getGore} from './goremeter.js';
import {takesOf,heroChar,bossChar,createLimiter,createBag,loudness,levelMatch} from './takes.js';
import {VOICE} from './voices.js';
// Sampled sound effects for Stickman Boss Fight (UC-SBF11 steps 3-4).
// The sounds are cuts from the Sonniss #GameAudioGDC 2019 bundle, built by polish/tools/sfx_build.py;
// sfx/SOURCES.md says which source file each one came from.
//
// BANK is the sound map: every sound name the sim (fx 's' events), view.js and main.js play.
//   n    how many recordings exist on disk (sfx/<name>_1 .. _n). What is actually heard is a TAKE (takes.js): a recording with a pitch, a filter
//        and sometimes a second recording layered under it, picked from a shuffle bag: never the same twice in a row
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
 // coins (RJ 12-14): recorded coins; coins3d.js raises the pickup a semitone per quick pickup
 coin:{n:4,v:.35,p:0,j:.01},
 levelup:{from:'ui_unlock',rate:1.15,v:.6,p:1},drop:{from:'jump',rate:.72,v:.35,p:0},combo:{from:'ui_confirm',rate:1.35,v:.55,p:0},
 // the casino, the shops, the town: places that had one click (or nothing) for everything. Cards and chips have recordings of their own (Kenney);
 // the rest are recordings already in the bank at another pitch (the coin toss is the coins, the win a marimba run); takes.js varies them further
 coin_flip:{from:'coin',rate:1.25,v:.45,p:1},coin_land:{from:'coin',rate:.8,v:.55,p:1},reel_tick:{from:'ui_click',rate:.8,v:.35,p:0,j:.06},reel_stop:{from:'hit_phys',rate:1.1,v:.45,p:1},
 card_deal:{n:6,v:.9,p:1},chip:{n:6,v:.85,p:1,j:.04},casino_win:{from:'revive',rate:1.2,v:.6,p:2,j:0},casino_lose:{from:'defeat',rate:1.2,v:.4,p:1,j:.02},
 ui_back:{from:'ui_click',rate:.72,v:.45,p:1,j:.03},ui_buy:{from:'ui_confirm',rate:1.6,v:.5,p:1,j:.02},ui_sell:{from:'ui_confirm',rate:.85,v:.45,p:1,j:.03},
 town_step:{n:4,v:.5,p:0,j:.08,mp3:1},npc_greet:{n:2,v:.45,p:1,j:.04,mp3:1},station:{from:'ui_click',rate:1.4,v:.45,p:1,j:0},
 blink:{from:'zap',rate:1.4,v:.5,p:1},star_spawn:{from:'bolt',rate:.7,v:.4,p:0},
 // voices-mf: hero voices (voices.js picks the gender and the hero's pitch). Male down = the hurt grunt deeper; female super = her attack shout lower and louder
 vo_m_attack:{n:1,v:.7,p:1,j:.03},vo_m_super:{n:1,v:.85,p:2,j:.02},vo_m_hurt:{n:1,v:.65,p:1,j:.04},vo_m_down:{from:'vo_m_hurt',rate:.8,v:.8,p:1},
 vo_f_attack:{n:1,v:.7,p:1,j:.03},vo_f_super:{from:'vo_f_attack',rate:.9,v:.8,p:2},vo_f_hurt:{n:1,v:.65,p:1,j:.04},vo_f_down:{n:1,v:.75,p:1,j:.02},vo_f_win:{n:1,v:.7,p:1,j:0},
 // voice-jump: short efforts on a jump and a hard landing (view.js detects them from the hero's state; quiet and frequent, so p:0)
 vo_m_jump:{n:1,v:.5,p:0,j:.05},vo_f_jump:{n:1,v:.5,p:0,j:.05},vo_m_land:{n:1,v:.5,p:0,j:.05},vo_f_land:{n:1,v:.5,p:0,j:.05},
 impact_heavy:{from:'slam',rate:1.25,v:.65,p:2},slash_heavy:{from:'slash',rate:.78,v:.9,p:1},shot_heavy:{from:'shot',rate:.8,v:.7,p:1},
 jump:{n:3,v:.45,p:0},land:{n:2,v:.5,p:0},step:{n:6,v:.4,p:0,j:.08},
 hurt:{n:3,v:.7,p:1,j:.04},down:{n:1,v:.8,p:1},heart:{n:1,v:1,p:1},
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
 ui_click:{n:1,v:.4,p:1,j:0},ui_door:{n:2,v:.6,p:1,j:.04,mp3:1},ui_shop_bell:{n:2,v:.5,p:1,j:.04,mp3:1},ui_purchase:{n:3,v:.5,p:1,j:.04,mp3:1},ui_confirm:{n:1,v:.5,p:1,j:0},ui_unlock:{n:1,v:.7,p:2,j:0},
 victory:{n:1,v:.8,p:2,j:0},defeat:{n:1,v:.8,p:2,j:0},
 // ambience beds (RJ 12-14), recorded loops that ambience.js holds: the village in the town and its hall, the cave in a fight. loopSec is the
 // length of the loop; the file has a little of its own start appended, so it loops cleanly in mp3 too (sfx_build.py LOOP_PAD)
 amb_town:{n:1,v:.3,p:0,loop:1,loopSec:28},amb_town_night:{n:1,v:.22,p:0,loop:1,loopSec:4.6,mp3:1},amb_arena:{n:1,v:.35,p:0,loop:1,loopSec:28}};

// sound-mix: every sound belongs to a CLASS, and every class has its own bus with a TRIM (a gain on top of the files' common -16 LUFS and each key's v).
// The mix is tuned per class here, not per file; polish/tools/sfx_mix.py measures each class's loudness and polish/SFX_MIX.md keeps the table.
// The targets are authored for this game (nobody has listened): voices sit above hits, specials above the boss, music and footsteps well below.
export const CLASSES=['voice','hit','special','boss','move','saw','ui','stinger','music','amb'];
const BOSS=new Set(['roar','slam','shockwave','charge','beam_charge','beam','laser','blackhole','meteor','meteor_hit','shard_rain','nova_charge','nova','thunder','big']);
const MOVE=new Set(['jump','land','step','drop','town_step']),UI=new Set(['npc_greet','join','levelup','combo','station','coin_flip','coin_land','reel_tick','reel_stop','card_deal','chip','casino_win','casino_lose']),HIT=new Set(['hurt','down','saw_gore']);
export function classOf(name){
 if(/^vo_._(jump|land)$/.test(name))return 'move';   // a jump breath is a movement sound: it sits with the jumps and steps
 if(name.startsWith('vo_'))return 'voice';
 if(name.startsWith('amb_'))return 'amb';
 if(name.startsWith('ui_')||UI.has(name))return 'ui';
 if(name==='victory'||name==='defeat')return 'stinger';
 if(name.startsWith('saw_')&&!HIT.has(name))return 'saw';
 if(MOVE.has(name))return 'move';
 if(BOSS.has(name))return 'boss';
 if(/^(punch|slash|shot|impact|hit_)/.test(name)||HIT.has(name))return 'hit';
 return 'special'}   // ab_*, zap, bolt, blink, shield, revive, shard, star_spawn: the heroes' own powers
// Measured 12-10 (polish/SFX_MIX.md). Per key, voices already sat above hits, but in a live 5-hero fight the hits (17 a second, overlapping) were 5.4 dB LOUDER
// than the voices and the boss was 0.3 LU above the specials, so: hits -4.4 dB, voices +2.9 dB, boss -4.4 dB, movement -6 dB, music well under everything.
export const TRIM={voice:1.4,hit:.6,special:1,boss:.6,move:.5,saw:1,ui:1,stinger:1,music:.2,amb:.5};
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
 const ext=pickExt(),bufs={},loading={},bad={},voices=[],warned={},takeCache={},limit=createLimiter(),next=createBag();
 function ctx(){
  if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C){console.error('sfx: this browser has no Web Audio');return null}
   ac=opts.ctx||new C();master=ac.createDynamicsCompressor();master.threshold.value=-10;master.ratio.value=4;master.attack.value=.003;master.release.value=.15;const outGain=ac.createGain();outGain.gain.value=.52;master.connect(outGain);outGain.connect(ac.destination);   // -5.6 dB after the compressor: the sound lane measured the fight at -22.4 dB median, -1.7 peak, against the target -28 with peaks under -3
   
   bigBus=ac.createGain();bigBus.connect(master);lowBus=ac.createGain();lowBus.connect(master);
   // sound-mix: the music has its own bus (class 'music') and a duck node it shares with no one; effects pull it down for a moment (duck())
   musicDuck=ac.createGain();musicDuck.connect(master);musicBus=ac.createGain();musicBus.gain.value=TRIM.music;musicBus.connect(musicDuck);musicBus.connect(meter('music'));an.master=ac.createAnalyser();an.master.fftSize=2048;master.connect(an.master)}
  if(ac.state==='suspended'&&!opts.ctx)ac.resume();return ac}
 // one analyser per class (fed by every voice of the class) and one gain node per class and bus: the class's TRIM lives there
 function meter(c){if(!an[c]){an[c]=ac.createAnalyser();an[c].fftSize=2048}return an[c]}
 function cbus(c,big){const k=c+(big?'+':'');if(!cb[k]){const g=ac.createGain();g.gain.value=TRIM[c];g.connect(big?bigBus:lowBus);g.connect(meter(c));cb[k]=g}return cb[k]}
 function url(name,i){return base+name+'_'+i+'.'+(BANK[name]&&BANK[name].mp3?'mp3':ext)}   // the town sounds come as mp3 only, which every browser plays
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
 const takes=name=>takeCache[name]||(takeCache[name]=takesOf(name,BANK));
 // how loud a recording is, and the level a sound's own recordings have on average: a take is evened out to that
 const loud=buf=>buf.loud??(buf.loud=loudness(buf.getChannelData(0),buf.sampleRate||44100)),level=key=>{const l=(bufs[key]||[]).map(loud).filter(Boolean);return l.length?Math.exp(l.reduce((a,x)=>a+Math.log(x),0)/l.length):0};
 // o.variant: the mix tool plays each take in turn. o.who (a hero's name): a sound that has a man's and a woman's takes gets the hero's
 function pick(name,o){const all=takes(name);if(o.variant!=null)return all[o.variant%all.length];   // one bag per name (two for a name with a man's and a woman's takes)
  const sex=all[0].sex&&o.who&&VOICE[o.who]&&VOICE[o.who].g,mine=sex?all.filter(t=>!t.sex||t.sex===sex):all;return next(name+(sex||''),mine.length?mine:all)}
 const filter=(spec,dest,char)=>{const f=ac.createBiquadFilter();f.type=spec[0];f.frequency.value=spec[1];f.gain.value=spec[2];if(char)f.char=1;f.connect(dest);return f};
 function duck(t=ac.currentTime,p=2){if(p>=2){const g=lowBus.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(DUCK,t+.02);g.linearRampToValueAtTime(1,t+.02+DUCK_BACK)}
  // the music steps back for every sound that matters (priority 1 a little, 2 a lot) and returns over MUSIC_BACK s
  const m=musicDuck.gain,to=p>=2?MUSIC_DUCK2:MUSIC_DUCK1;m.cancelScheduledValues(t);m.setValueAtTime(Math.min(m.value,1),t);m.linearRampToValueAtTime(Math.min(to,m.value),t+.03);m.linearRampToValueAtTime(1,t+.03+MUSIC_BACK)}
 function voiceSlot(p){
  const t=ac.currentTime;for(let i=voices.length-1;i>=0;i--)if(voices[i].end<=t)voices.splice(i,1);
  if(voices.length<MAX_VOICES)return true;
  // steal the oldest voice of the lowest priority, but never one that matters more than the new sound
  let w=-1;for(let i=0;i<voices.length;i++)if(voices[i].p<=p&&(w<0||voices[i].p<voices[w].p))w=i;
  if(w<0)return false;const v=voices.splice(w,1)[0];try{v.g.gain.setTargetAtTime(0,t,.01);v.s.stop(t+.05)}catch(e){}return true}
 function start(name,take,b,o){
  const buf=(bufs[take.k]||[])[take.i];if(!buf)return;
  const off=o.at!=null;   // an offline render schedules at a time and skips the live voice cap
  const t=ac.currentTime+(o.at||0),s=ac.createBufferSource(),g=ac.createGain(),j=b.j??.05,cls=o.cls||classOf(name);
  const hero=o.who&&heroChar(o.who,name),boss=o.boss&&bossChar(o.boss,cls,name),shift=(hero?hero.rate:1)*(boss?boss.rate:1)*(1+(Math.random()*2-1)*j);
  s.buffer=buf;s.playbackRate.value=(o.rate||1)*take.rate*shift;
  const ref=level(BANK[name].from||name);g.gain.value=(o.vol??1)*b.v*take.g*levelMatch(ref,loud(buf))*(.82+Math.random()*.18);
  let out=cbus(cls,b.p>=2);if(boss)out=filter(boss.f,out,1);if(hero)out=filter(hero.f,out,1);
  g.connect(out);s.connect(take.f?filter(take.f,g):g);if(b.p>=1)duck(t,b.p);
  // the layered recording under this take (takes.js LAYER)
  let s2=null;const l=take.layer,buf2=l&&(bufs[l.k]||[])[l.i];
  if(buf2){const g2=ac.createGain();g2.gain.value=l.v*levelMatch(ref,loud(buf2));g2.connect(g);s2=ac.createBufferSource();s2.buffer=buf2;s2.playbackRate.value=(o.rate||1)*l.rate*shift;s2.connect(g2);s2.start(t+l.delay)}
  const cd=CLASS_DUCK[cls];if(cd)for(const c in cd)for(const big of[false,true]){const g=cbus(c,big).gain,base=TRIM[c];g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(base*cd[c],t+.03);g.setValueAtTime(base*cd[c],t+Math.max(.03,buf.duration/s.playbackRate.value));g.linearRampToValueAtTime(base,t+Math.max(.03,buf.duration/s.playbackRate.value)+.3)}
  s.start(t);if(!off){const end=t+Math.max(buf.duration/s.playbackRate.value,s2?l.delay+buf2.duration/s2.playbackRate.value:0);voices.push({s,g,p:b.p,end})}}
 function play(name,o={}){
  const b=BANK[name];
  const gk=goreSfxGain(name,getGore());if(gk<=0)return;if(gk<1)o={...o,vol:(o.vol??1)*gk};   // the GORE meter (goremeter.js) scales the wet sounds
  if(!b){if(!warned[name]){warned[name]=1;console.error('sfx: no sound named "'+name+'" in BANK')}return}
  if(flag.muted||!unlocked||!ac||ac.state!=='running'&&ac.state!=='suspended')return;
  if(b.from){if(!BANK[b.from])throw new Error('sfx: '+name+' plays from unknown '+b.from);o={...o,rate:(o.rate||1)*b.rate,cls:classOf(name)}}
  if(o.at==null&&(!limit(name,b.p,ac.currentTime)||!voiceSlot(b.p)))return;   // takes.js: the same name cannot pile up. Both come before the pick, so a take that is not heard is not used up
  const take=pick(name,o);
  if(bufs[take.k]&&(!take.layer||bufs[take.layer.k])){start(name,take,b,o);return}
  // not decoded yet: play it if it lands within 120 ms, otherwise the moment has passed
  const asked=performance.now();Promise.all([load(take.k),take.layer&&load(take.layer.k)]).then(()=>{if(performance.now()-asked<120&&!flag.muted)start(name,take,b,o)})}
 // loop(name) -> {set(rate, vol), stop(fall s)}: a held sound outside the one-shot voice cap (the chainsaw keeps one set per hero).
 // set() each frame glides pitch and volume there (30 ms; an ambience, loopSec, fades in slowly); stop(fall) lets the pitch sink as it fades (a
 // gatling spin-down; an ambience keeps its pitch) over fall s. A saw goes to the big bus; an ambience stays on the low one, so big hits duck it.
 function loop(name){const b=BANK[name];if(!b||!b.loop)throw new Error('sfx: '+name+' is not a loop in BANK');let s=null,g=null;
  const end=(fall)=>{if(!s)return;const t=ac.currentTime;if(fall>0&&!b.loopSec)s.playbackRate.setTargetAtTime(Math.max(.2,s.playbackRate.value*.35),t,fall/3);
   g.gain.setTargetAtTime(0,t,Math.max(.02,fall/3));try{s.stop(t+Math.max(.1,fall)+.15)}catch(e){}s=null;g=null};
  return {set(rate,vol){if(flag.muted||!unlocked||!ac||ac.state!=='running'){end(0);return}
    const l=bufs[name];if(!l){load(name);return}if(!l.length)return;const t=ac.currentTime;
    if(!s){s=ac.createBufferSource();s.buffer=l[0];s.loop=true;if(b.loopSec){s.loopStart=.1;s.loopEnd=.1+b.loopSec}g=ac.createGain();g.gain.value=0;s.connect(g);g.connect(cbus(classOf(name),!b.loopSec));s.playbackRate.value=rate;s.start(t)}
    s.playbackRate.setTargetAtTime(rate,t,.03);g.gain.setTargetAtTime(vol*b.v*goreSfxGain(name,getGore()),t,b.loopSec?.5:.03)},
   stop(fall=0){end(fall)},get on(){return !!s}}}
 // levels(): the class meters as {class:{rms,peak}} in dBFS over the last 2048 samples (about 46 ms); graph(): what is wired (the proof the music node exists)
 const buf=new Float32Array(2048);
 function levels(){const o={};for(const c in an){an[c].getFloatTimeDomainData(buf);let sq=0,pk=0;for(let i=0;i<buf.length;i++){const a=Math.abs(buf[i]);sq+=a*a;if(a>pk)pk=a}
   o[c]={rms:10*Math.log10(sq/buf.length+1e-12),peak:20*Math.log10(pk+1e-6)}}return o}
 function graph(){return {ctx:!!ac,master:!!master,buses:['low','big','music'].filter((k,i)=>[lowBus,bigBus,musicBus][i]),classes:Object.keys(cb).sort(),meters:Object.keys(an).sort(),music:!!musicBus}}
 return {play,loop,ctx,unlock,load,takeCount:name=>takes(name).length,get ready(){return unlocked},useMuteFlag(a){flag=a},levels,graph,musicOut(){return ctx()&&{ctx:ac,dest:musicBus,muted:()=>flag.muted,beat:()=>(bufs.heart||[])[0]||null}},durOf(name){const b=BANK[name];return takes(name).reduce((m,t)=>{const x=(bufs[t.k]||[])[t.i],y=t.layer&&(bufs[t.layer.k]||[])[t.layer.i];return Math.max(m,x?x.duration/t.rate/(b.from?b.rate:1):0,y?t.layer.delay+y.duration/t.layer.rate:0)},0)},get ext(){return ext},get broken(){return Object.keys(bad)},get loaded(){return Object.keys(bufs).filter(k=>bufs[k].length===BANK[k].n)},get active(){return ac?voices.filter(v=>v.end>ac.currentTime).length:0},MAX_VOICES}}

export const sfx=createSfx();
export {createSfx};
