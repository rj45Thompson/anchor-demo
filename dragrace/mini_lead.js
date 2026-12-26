// mini_lead.js - the winning strip's lead tracker (dragcars/app.js miniTick): who is ahead (1 you, -1 the rival, 0 level within `hyst` metres) and,
// when the lead changes hands, who the new leader is, so that car can jump. Pure: node (dragrace.test.mjs) and the page run the same function.
export const HYST_M = 0.5;
/** step(prev, mine, rival): prev is the lead before (0, 1 or -1); mine and rival are the metres each car has run. Returns { lead, jump }: jump is 'me' or 'rv' when the lead
 *  passes from one car to the other (never for the first lead after a level start, never while within the hysteresis), else null */
export function leadStep(prev, mine, rival, hyst = HYST_M) {
  const d = mine - rival, now = d > hyst ? 1 : d < -hyst ? -1 : 0;
  if (now === 0 || now === prev) return { lead: prev, jump: null };
  return { lead: now, jump: prev !== 0 ? (now > 0 ? 'me' : 'rv') : null };
}
