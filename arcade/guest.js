// arcade-guest: a first-time player walks into the hall at once as a guest, with a cute random name and a random hero (no form, nothing
// sent anywhere; the name is kept on this device only). A name is "Adjective Animal" and fits the profile's 14 letters (arcade.test.mjs
// checks that, and that nothing on these lists is rude).
export const GUEST_ADJ = ['Happy', 'Sunny', 'Fuzzy', 'Jolly', 'Brave', 'Lucky', 'Tiny', 'Zippy', 'Cozy', 'Bouncy', 'Silly', 'Snowy', 'Merry', 'Giddy', 'Swift', 'Minty'];
export const GUEST_ANIMAL = ['Otter', 'Panda', 'Bunny', 'Duck', 'Koala', 'Puppy', 'Kitten', 'Fox', 'Penguin', 'Owl', 'Llama', 'Hedgehog', 'Turtle', 'Seal', 'Moth', 'Frog'];
export const guestName = (rnd = Math.random) => {
  const pickOf = (l) => l[Math.floor(rnd() * l.length) % l.length];
  for (let i = 0; i < 20; i++) { const n = pickOf(GUEST_ADJ) + ' ' + pickOf(GUEST_ANIMAL); if (n.length <= 14) return n; }
  return 'Happy Otter';
};
// a name made by this file or the old random "Hunter123" a first visit used to get: a player who never made a profile
export const isGuestName = (n) => !n || /^Hunter\d{3}$/.test(n) || GUEST_ADJ.some((a) => GUEST_ANIMAL.some((m) => n === a + ' ' + m));
