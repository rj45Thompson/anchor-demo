// drag_only.js - ?drag=only: the drag strip and nothing else (dragrace/index.html, for a full-screen iframe in another game).
// No lot, no sales chat, no dealership screens; app.js opens straight on the strip. Without the flag nothing changes.
export const DEFAULT_CAR = 'porsche_911_c4_2012';   // AUTHORED: the smallest of the cars' models to download; ?car=<key> picks another
export function dragOnly(search) {
  const q = new URLSearchParams(search);
  return { on: q.get('drag') === 'only', car: q.get('car') || DEFAULT_CAR };
}
// a car the strip cannot run (unknown key, no sim, no 3D model) falls back to the default
export const pickCar = (want, ok) => (ok(want) ? want : DEFAULT_CAR);
