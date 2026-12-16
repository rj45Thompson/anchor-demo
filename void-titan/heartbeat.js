// low-hp-heartbeat: danger in the ears. While your own living hero is under LOW_HP a two-part heartbeat plays on the music bus,
// quicker and louder toward 0 HP. View only: the sim and the room server never see it.
import {sfx} from './sfx.js';

export const LOW_HP=.3;
// 0 = safe, 1 = at 0 HP, for the lowest living hero of yours. The red edge (main.js) and the heartbeat both read this one number.
export function lowHpLevel(s,mine){let f=1;for(const h of s.h){if(!mine.includes(h.id)||h.down)continue;f=Math.min(f,h.hp/h.maxHp)}return Math.max(0,Math.min(1,(LOW_HP-f)/LOW_HP))}
export const beatPeriod=k=>.86-.38*k;   // seconds between beats: 70 a minute at the threshold, 125 near death
export const beatGain=k=>.7+.3*k;

// heartbeat-no-synth: the beat is a recording (sfx/heart_1, one lub-dub); nothing is generated in code.
// out() -> {ctx, dest, muted(), beat()} (sfx.musicOut(); beat() is the decoded recording, null until it has loaded), asked for only once a hero is low. There is no timer: each frame schedules the
// next beat when it is near, so a view that stops drawing stops beating.
export function createHeartbeat(out){
 let o=null,bus=null,next=0,beats=0;
 function thud(t,buf){
  const s=o.ctx.createBufferSource();s.buffer=buf;s.connect(bus);s.start(t)}
 function stop(){if(!bus)return;const old=bus;bus=null;old.gain.setTargetAtTime(0,o.ctx.currentTime,.02);setTimeout(()=>old.disconnect(),250)}
 function frame(k){
  if(!(k>0)){stop();return}
  o=o||out();if(!o)return;
  if(o.muted()){stop();return}
  const t=o.ctx.currentTime;
  if(!bus){bus=o.ctx.createGain();bus.connect(o.dest);next=t+.02}
  bus.gain.setTargetAtTime(beatGain(k),t,.05);
  const buf=o.beat();if(buf&&t>=next-.1){const at=Math.max(next,t+.005);thud(at,buf);next=at+beatPeriod(k);beats++}}
 // graph(): what is wired right now; null when nothing is (full health, muted, no fight)
 return {frame,stop,graph:()=>bus?{node:'heartbeat',beats}:null}}

export const heart=createHeartbeat(()=>sfx.musicOut());
