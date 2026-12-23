// drag_only.js - ?drag=only: the drag strip and nothing else (dragrace/index.html, for a full-screen iframe in another game).
// No lot, no sales chat, no dealership screens; app.js opens straight on the strip. Without the flag nothing changes.
// the cars this mode puts on the strip: the models whose paint is clean and whose wheels turn (dragstory/USE_CASES.md DS-R2)
export const CLEAN_CARS = ['tripo_muscle', 'tripo_hotrod', 'tripo_muscle_red', 'tripo_hotrod_teal'];   // 12-23: the two generic cars that carry no make (Tuner Import and Supercar are out until new cars exist)
export const DEFAULT_CAR = CLEAN_CARS[0];             // AUTHORED; ?car=<key> picks another
// the story's five rivals (?vs=<id>, dragstory/): names, lines and reaction times are AUTHORED; the ladder gets harder (DS-R4)
const lines = (stage, ahead, passed, win, lose) => ({ stage: [stage], ahead: [ahead], passed: [passed], win: [win], lose: [lose],
  red: ['Too early.'], stall: ['More revs next time.'] });
export const STORY_RIVALS = {
  marge: { name: 'Marge', car: CLEAN_CARS[0], reaction: 0.70, lines: lines('Watch the tree, not me.', 'Toodle-oo!', 'Oh my.', 'Manners get you home.', 'Well done, dear.') },
  dez: { name: 'Dez', car: CLEAN_CARS[0], reaction: 0.50, lines: lines('Same car. No excuses.', 'See ya!', 'No way.', 'Told you.', 'Rematch.') },
  lou: { name: 'Big Lou', car: CLEAN_CARS[1], reaction: 0.45, lines: lines('Gently with the gas, kid.', 'Coming through!', 'Hey!', 'Ha!', 'Lucky.') },
  nigel: { name: 'Nigel', car: CLEAN_CARS[1], reaction: 0.75, lines: lines('Do try to keep up.', 'Cheerio!', 'I say!', 'Splendid.', 'Most irritating.') },
  vee: { name: 'Vee', car: CLEAN_CARS[1], reaction: 0.40, lines: lines('I do not miss shifts.', 'Not yet.', 'There it is.', 'Again.', 'He left like that.') },
};
export function dragOnly(search) {
  const q = new URLSearchParams(search);
  const vs = q.get('vs');
  if (vs !== null && !Object.hasOwn(STORY_RIVALS, vs)) throw new Error('drag_only.js: no story rival "' + vs + '"');
  return { on: q.get('drag') === 'only', car: q.get('car') || DEFAULT_CAR, vs, story: q.get('story') === '1' };
}
// a car the strip cannot run (unknown key, no sim, no 3D model) falls back to the default
export const pickCar = (want, ok) => (ok(want) ? want : DEFAULT_CAR);
