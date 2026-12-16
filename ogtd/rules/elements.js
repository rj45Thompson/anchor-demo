// Elements and the damage/armour table (DMG-02). Pure data.
export const ELS = ['fire', 'water', 'nature', 'earth', 'light', 'dark'];
export const EL_NAME = { composite: 'Plain', fire: 'Ember', water: 'Tide', nature: 'Bloom', earth: 'Stone', light: 'Dawn', dark: 'Dusk' };
// Ring: each element does double to the next and half to the previous.
export const RING = ['light', 'dark', 'water', 'fire', 'nature', 'earth'];
export function multiplier(att, armor) {
  if (att === 'composite') return 1;
  if (armor === 'composite') return 0.9;
  const a = RING.indexOf(att), b = RING.indexOf(armor);
  if (b === (a + 1) % 6) return 2;
  if (b === (a + 5) % 6) return 0.5;
  return 1;
}
