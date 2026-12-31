// The first street says once what each of its three men asks for (core.js WAYS): block the Rat, grab the Enforcer, step aside for the Butcher.
// The words come when he is near and nobody else is, go away once the answer has worked, and come back after three failures. No drawing here; works on a guest's copy of the game too (it reads only kind, place, state and the events).
import {First} from '../core/first/first.js';
import {WAYS, AREAS, KINDS} from './core.js';
const TEXT = {
  block: ['He is quick. Hold the shield.', 'He is quick. Hold L to block.', 'block'],
  grab:  ['His guard is up. Tap the hand.', 'His guard is up. Press I to grab.', 'grab'],
  held:  ['Now hit: throw him.', 'Now hit: throw him.', null],
  dodge: ['You cannot block that. Step up or down.', 'You cannot block that. Step up or down.', 'stick'],
};
export class FirstHelp {
  constructor(store) { this.first = {}; for (const a of ['block', 'grab', 'dodge']) this.first[a] = new First({key: 'suds.' + a, ...(store !== undefined && {store}), wins: 1, misses: 3}); this.near = 0; }
  /** g: the game, me: this screen's hero, events: this step's. Gives {text: [touch, keys], pad} or null. */
  step(g, me, events, dt) {
    const men = me && !g.versus && AREAS[g.area]?.order ? g.fighters.filter((f) => f.team === 1 && f.state !== 'ko') : [], f = men.length === 1 && WAYS[men[0].kind] ? men[0] : null;
    if (!f || me.state === 'ko') { this.foe = null; this.swing = null; return null; }
    const way = WAYS[f.kind].answer, F = this.first[way]; F.tick(dt); this.foe = f;
    for (const e of events) {
      if (way === 'block' && (e.type === 'parry' && e.id === f.id || e.type === 'block' && e.id === me.id)) F.win();
      if (way === 'grab' && e.type === 'block' && e.id === f.id) F.miss();   // my blow died on his guard
      if (way !== 'grab' && e.type === 'hit' && e.id === me.id) { F.miss(); if (this.swing) this.swing.hit = true; }
    }
    if (way === 'grab' && me.held === f.id) this.had = true;
    if (way === 'grab' && this.had && me.held == null) { this.had = false; if (f.state === 'down') F.win(); }   // thrown, not just let go
    if (way === 'dodge') {   // I stood in his way, and was out of it when the blow came
      if (f.state === 'attack' && f.move === 'breaker') { if (!this.swing) this.swing = {near: false, hit: false}; if (Math.abs(f.x - me.x) < 2 && Math.abs(f.z - me.z) < 0.7) this.swing.near = true; if (f.t > 0.55) this.swing.out = Math.abs(f.z - me.z) > 0.7 || Math.abs(f.x - me.x) > 1.5 || me.y > 0.3; }
      else if (this.swing) { if (this.swing.near && this.swing.out && !this.swing.hit) F.win(); this.swing = null; }
    }
    const close = Math.abs(f.x - me.x) < 4.5 && !['down', 'getup'].includes(f.state); this.near = close ? 0.6 : Math.max(0, this.near - dt);
    if (this.near <= 0 || F.done && !F.trouble) return null;
    const t = TEXT[me.held === f.id ? 'held' : way]; return {text: t, pad: t[2], way, name: KINDS[f.kind].name};
  }
}
