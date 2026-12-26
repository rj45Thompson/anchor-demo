// CPU rivals: an optional menu choice shared by the camera games (Ring Roll, Whomp Hollow, Rim Riot, Grab Night). Off by default, remembered per device.
const K = 'cam-cpu-rivals', TXT = ['CPU RIVALS: OFF', 'CPU RIVALS: 1', 'CPU RIVALS: 2', 'CPU RIVALS: 3'];
export const rivals = () => Math.max(0, Math.min(3, +localStorage.getItem(K) || 0));
/** how many lanes to play with: the humans plus the chosen rivals, four at most */
export const lanesFor = (humans) => Math.min(4, humans + rivals());
export const nameOf = (i, humans) => (i >= humans ? `CPU ${i - humans + 1}` : humans === 1 ? 'YOU' : `P${i + 1}`);   // alone against CPUs there is only one YOU
/** a bell-ish random number, about -1..1: bots are off by a human amount */
export const wobble = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
export function rivalButton(anchor) {
  const b = document.createElement('button'); b.className = 'btn alt'; b.id = 'rival'; b.style.fontSize = 'clamp(14px,3.8vw,19px)'; b.style.minWidth = '0';
  const show = () => { b.textContent = TXT[rivals()]; }; show();
  b.onclick = () => { localStorage.setItem(K, String((rivals() + 1) % 4)); show(); };
  anchor.insertAdjacentElement('afterend', b); return b;
}
// the after-round heading for two or more lanes: a shared top score is a tie, not a win for the first lane
export function winner(sc, humans) { const b = Math.max(...sc); return sc.filter((x) => x === b).length > 1 ? 'A TIE' : humans === 1 && sc[0] === b ? 'YOU WIN' : `${nameOf(sc.indexOf(b), humans).replace(/^P/, 'PLAYER ')} WINS`; }
