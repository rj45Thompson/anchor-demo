// The recorded ambience beds (RJ 12-14): a village in the town (the hub and everything opened in it, the hall too) and a dripping cave in a fight.
// main.js calls frame() every frame with where the player is; sfx.js holds the loop and honours mute.
export const ambienceFor=(role,phase)=>role==='lobby'?'amb_town':role!=='menu'&&phase==='play'?'amb_arena':null;

export function createAmbience({sfx}){
 const loops={};let now=null;
 return {frame(name,vol=1){
  if(now&&now!==name)loops[now].stop(1.5);
  now=name;if(name)(loops[name]||(loops[name]=sfx.loop(name))).set(1,vol)}}}
