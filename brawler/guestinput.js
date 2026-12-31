// What the friend's page sends, as the host's game reads it. A blow is in ONE message only, and the next message can arrive before
// the host has drawn a frame, so nothing pressed may be overwritten: held buttons and blows wait here until the game has seen them.
const HELD = ['punch', 'kick', 'block', 'jump', 'grab', 'special', 'cancel'];
export class GuestInput {
  constructor() { this.clear(); }
  clear() { this.now = {}; this.at = -1e9; this.tapped = new Set(); this.moves = []; this.gap = false; }
  take(d, t) {
    for (const a of HELD) if (d[a] && !this.now[a]) this.tapped.add(a);
    if (d.cancel) this.moves.length = 0;   // a chord takes back the blow of its first finger
    if (d.move && d.move !== this.now.move && this.moves.length < 4) this.moves.push(d.move);
    this.now = d; this.at = t;
  }
  // once per frame of the host's game
  read(t) {
    if (t - this.at > 1500) { this.tapped.clear(); this.moves.length = 0; return {}; }
    const inp = {...this.now}; delete inp.move;
    for (const a of this.tapped) inp[a] = true;
    this.tapped.clear();
    if (this.gap) this.gap = false;   // the rules see a press only after a frame without one
    else if (this.moves.length) { inp.move = this.moves.shift(); this.gap = true; }
    return inp;
  }
}
