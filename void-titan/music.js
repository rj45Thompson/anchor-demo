// The music of each boss fight: one recording per boss, from jukebox/songs/music (all six CC0; authors and sources in that folder's credits.json and on
// this game's credits card). RJ 12-15: no synthesized music. The track is streamed by an <audio> element only once its fight starts, so it is no part of the first load.
// INTENSITY (0..1, set from the boss's phase by soundtrack.js) is the level and how open a low-pass is: an intro is quiet and muffled, the last phase full and clear.
// It plays into sfx.js's music bus (class 'music', its own TRIM), which every priority sound ducks, and it honours the same mute flag.
import {sfx} from './sfx.js';

const DIR=new URL('../jukebox/songs/music/',import.meta.url);
export const STAGES={
 champion:{file:'01_-_rock_city_ransom.mp3',title:'Rock City Ransom'},
 knight:{file:'03_-_hammer_of_the_berserker.mp3',title:'Hammer of the Berserker'},
 seraph:{file:'steel_commander_0.mp3',title:'Steel Commander'},
 sovereign:{file:'02_-_poison_the_sultan_with_saltpeter.mp3',title:'Poison the Sultan with Saltpeter'},
 vharaxis:{file:'04_-_artificial_devil.mp3',title:'Artificial Devil'},
 colossus:{file:'megasong.mp3',title:'Megasong'}};
export const gainFor=i=>.3+.7*i, cutoffFor=i=>700*2**(4.5*i);

// out: {ctx, dest, muted()} or a function that returns it (called at the first start, so the AudioContext exists by then); manual: no timer, the caller runs tick()
export function createMusic(out,{manual=false,element=url=>new Audio(url)}={}){
 let o=null,ac=null,bed=null,bedLv=1,sess=null,timer=null,stage=null,inten=0;
 const get=()=>{if(!o){o=typeof out==='function'?out():out;if(!o)return false;ac=o.ctx}return true};
 function setLevels(t){sess.lv.gain.setTargetAtTime(gainFor(inten),t,.7);sess.lp.frequency.setTargetAtTime(cutoffFor(inten),t,.7)}
 // muted: the element is paused (nothing streams). A play() the browser refuses (no gesture yet) is asked again on a later tick.
 function tick(){const s=sess;if(!s)return;const m=o.muted();
  if(m){if(!s.el.paused)s.el.pause()}
  else if(s.el.paused&&!s.asking){s.asking=true;Promise.resolve(s.el.play()).catch(()=>{}).finally(()=>{s.asking=false;if(sess!==s||o.muted())s.el.pause()})}}
 function start(name,i=.4){
  if(!STAGES[name])throw new Error('music: no stage '+name);
  if(sess&&stage===name){setIntensity(i);return}
  if(sess)stop(.8);
  if(!get())return;stage=name;inten=i;
  if(!bed){bed=ac.createGain();bed.gain.value=bedLv;bed.connect(o.dest)}
  const el=element(new URL(STAGES[name].file,DIR).href);el.loop=true;
  const src=ac.createMediaElementSource(el),lp=ac.createBiquadFilter(),lv=ac.createGain(),out=ac.createGain();
  lp.type='lowpass';lp.frequency.value=cutoffFor(i);lv.gain.value=gainFor(i);out.gain.value=0;
  src.connect(lp);lp.connect(lv);lv.connect(out);out.connect(bed);out.gain.setTargetAtTime(1,ac.currentTime,.4);
  sess={el,src,lp,lv,out,asking:false};
  tick();if(!manual)timer=setInterval(tick,250)}
 function setIntensity(i){i=Math.min(1,Math.max(0,i));if(i===inten)return;inten=i;if(sess)setLevels(ac.currentTime)}
 function stop(fade=1){if(!sess)return;const s=sess;sess=null;stage=null;clearInterval(timer);timer=null;s.out.gain.setTargetAtTime(0,ac.currentTime,fade/3);setTimeout(()=>{s.el.pause();s.el.removeAttribute?.('src');s.el.load?.();s.out.disconnect();s.src.disconnect()},fade*1000+400)}
 // under(v): the whole bed at v of its level (the low-HP heartbeat plays over it)
 function under(v){if(v===bedLv)return;bedLv=v;if(bed)bed.gain.setTargetAtTime(v,ac.currentTime,.25)}
 return {held:null,start,setIntensity,under,stop,tick,get active(){return !!sess},get stage(){return stage},get intensity(){return inten},
  graph(){return sess?{node:'music',stage,track:STAGES[stage].title,playing:!sess.el.paused}:null}}}

export const music=createMusic(()=>sfx.musicOut());
