// hero-washed-out: how solid a hero is drawn. Own code, view only; nothing here changes a fight.
// Only a hidden hero (stealth, blink) is see-through. After a hit the invulnerable time shows as a pale pulse on a solid body,
// and during the hero's own super there is no pulse at all. A see-through body also lets the god rays pour over it
// (atmos.js leaves transparent meshes out of the occlusion picture), which washed the hero pale.
export const HIT_FLASH=.5,INV_PULSE=.06,HIDDEN_ALPHA=.3;
export function heroLook(h,clock){
 const bf=h.bf||{};
 const hidden=bf.stealth>0||bf.blink>0;
 const hit=h.hurtT>0&&Math.floor(clock*30)%2===1;
 const pulse=h.inv>0&&!h.down&&!h.sup&&Math.floor(clock*16)%2===1;
 return {transparent:hidden,opacity:hidden?HIDDEN_ALPHA:1,flash:hit?HIT_FLASH:pulse?INV_PULSE:0};
}
