// hero-washed-out: how solid a hero is drawn. Own code, view only; nothing here changes a fight.
// Only a hidden hero (stealth, blink) is see-through. After a hit the invulnerable time shows as a pale pulse on a solid body,
// and during the hero's own super there is no pulse at all. A see-through body also lets the god rays pour over it
// (atmos.js leaves transparent meshes out of the occlusion picture), which washed the hero pale.
// hero-white-ghost: the hit flash is a warm tint added over the hero's own shading. Flat white at .5 crossed the bloom
// threshold and turned the hero into a white cut-out (51-69 % of its flashing pixels near white, hero_flash_probe.py).
export const HIT_TINT=[.24,.035,.015],INV_PULSE=.06,HIDDEN_ALPHA=.3;
export const NO_FLASH=[0,0,0];
// an added tint alone does nothing on a white stick figure or a red-gold robe, so the hero's own colour is shaded too
export const HIT_SHADE=[1,.55,.48],NO_SHADE=[1,1,1];
export function heroLook(h,clock){
 const bf=h.bf||{};
 const hidden=bf.stealth>0||bf.blink>0;
 const hit=h.hurtT>0&&Math.floor(clock*30)%2===1;
 const pulse=h.inv>0&&!h.down&&!h.sup&&Math.floor(clock*16)%2===1;
 return {transparent:hidden,opacity:hidden?HIDDEN_ALPHA:1,flash:hit?HIT_TINT:pulse?[INV_PULSE,INV_PULSE,INV_PULSE]:NO_FLASH,shade:hit?HIT_SHADE:NO_SHADE};
}
