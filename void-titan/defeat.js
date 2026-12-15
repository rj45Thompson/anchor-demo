// aaa-defeat-tone: the one thing to try next, picked from what happened in the fight that was just lost (s = the fight snapshot).
import {TEAM_FULL} from './sim.js';

export function defeatTip(s) {
  if (s.mt >= TEAM_FULL) return 'Your TEAM meter was full. Press TEAM SURGE to reload every super.';
  if (s.b.hp / s.b.max <= 0.25) return 'So close. Save your super for the last quarter.';
  if (s.h.length === 1) return 'You fought alone. A friend beside you can get you back up.';
  if (!s.tm) return 'No team moves that time. Swing a heavy together for a DUO STRIKE.';
  return 'When an ally falls, stand beside them to get them back up.';
}
