// Elements and the damage/armour table (DMG-02). Pure data.
export const ELS = ['fire', 'water', 'nature', 'earth', 'light', 'dark'];
export const EL_NAME = { composite: 'Plain', fire: 'Ember', water: 'Tide', nature: 'Bloom', earth: 'Stone', light: 'Dawn', dark: 'Dusk' };
// Ring. The GUIDED game (solo, opts.guide; the game that shows the weakness glow and the advice) uses the strong table: each element does TRIPLE to the next and a THIRD
// to the previous; against any other armour it does HALF; a plain tower always does full damage. Every other mode (co-op, versus, classic) keeps the old table:
// double, half, and 1 against any other armour. A foe with no element takes 0.9 from an element tower either way (an element tower does about 3x a plain tower's damage,
// so even at 0.5 it is never a trap: damage per gold 1273 against 1061 for the plain Watchtower).
export const RING = ['light', 'dark', 'water', 'fire', 'nature', 'earth'];
export const FX_MATCH = 3, FX_WEAK = 1 / 3, FX_OTHER = 0.5, FX_PLAIN_FOE = 0.9;
export const CANNON_BOOST = 1.25;          // the guided game: Drum Cannons do 25% more (their advice is "great against swarms and brutes")
export function multiplier(att, armor, guided = false) {
  if (att === 'composite') return 1;
  if (armor === 'composite') return FX_PLAIN_FOE;
  const a = RING.indexOf(att), b = RING.indexOf(armor);
  if (b === (a + 1) % 6) return guided ? FX_MATCH : 2;
  if (b === (a + 5) % 6) return guided ? FX_WEAK : 0.5;
  return guided ? FX_OTHER : 1;
}
// How a multiplier is told to the player: three states told apart by SHAPE as well as colour (up triangle, bar, down triangle) and by words.
export function fxState(m) { return m > 1 ? 'good' : m < FX_OTHER - 1e-9 ? 'weak' : m < 0.95 ? 'half' : 'plain'; }
export const FX_MARK = { good: '\u25B2', half: '\u25AC', weak: '\u25BC', plain: '' };
export const FX_TEXT = { good: 'Right element: triple damage', half: 'Wrong one: half damage', weak: 'Weak here: a third of the damage', plain: '' };
export function fxNum(m) { return m === 3 ? '\u00d73' : Math.abs(m - 1 / 3) < 1e-9 ? '\u00d7\u2153' : m === 0.5 ? '\u00d7\u00bd' : '\u00d7' + +m.toFixed(2); }
