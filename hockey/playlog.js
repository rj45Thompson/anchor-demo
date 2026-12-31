// The play log: what happened in the last five games, in plain lines, kept on this device only. Nothing leaves it unless the player presses SEND MY GAME LOG
// (the phone's own share sheet; on a computer a text file and the clipboard). WARNING lines name what a player would call broken.
const KEY = 'hockey.playlog', KEEP = 5, MAX = 420;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export class PlayLog {
  constructor() { this.games = read(); this.g = null; this.d = 0; addEventListener('pagehide', () => this.save()); }
  save() { if (this.g && this.g.lines.length > 2 && !this.games.includes(this.g)) { this.games.push(this.g); while (this.games.length > KEEP) this.games.shift(); } try { localStorage.setItem(KEY, JSON.stringify(this.games)); } catch { /* no room */ } }
  /** a new match; head = one line about teams, level, input */
  begin(head) { if (this.g) this.save(); this.t = 0; this.g = { at: new Date().toISOString().slice(0, 16).replace('T', ' '), head, lines: [], n: {}, end: '' }; Object.assign(this, { sum: 0, own: [0, 0, 0], stuck: 0, away: 0, last: null, press: { a: 0, b: 0 }, was: {}, ms: 0, fr: 0, slow: 0, bt: 0 }); }
  add(s) { const g = this.g; if (!g) return; if (g.lines.length < MAX) g.lines.push(`${this.t.toFixed(1)} ${s}`); }
  count(k, n = 1) { if (this.g) this.g.n[k] = (this.g.n[k] || 0) + n; }
  frame(ms) { if (!this.g) return; this.fr++; this.ms += ms; if (ms > 25) this.slow++; if (ms > 90) this.add(`WARNING HITCH ${Math.round(ms)} ms`); }
  /** once per step of the match */
  step(m, inp, dt) {
    if (!this.g) return; this.t += dt; const q = m.seats[0], s = q && q.c >= 0 ? m.s[q.c] : null, i = inp[0] || {}, side = q ? q.team : 0, name = (n) => (n >= 0 ? (m.s[n].team === side ? 'us' : 'them') + '#' + (n & 3) + ['thin', 'mid', 'big'][m.s[n].type] : '-');
    for (const k of ['a', 'b']) { if (i[k] && !this.was[k]) { this.press[k]++; this.count('press ' + k); } this.was[k] = i[k]; }
    if (m.phase === 'play') { const o = m.p.own >= 0 ? (m.s[m.p.own].team === side ? 0 : 1) : 2; this.own[o]++;
      if (s && !m.battle && s.st === 'skate' && Math.hypot(i.x || 0, i.z || 0) > 0.5 && this.last && this.last.c === q.c) { if (Math.hypot(s.x - this.last.x, s.z - this.last.z) < 0.02) { this.stuck += dt; if (this.stuck > 0.6) { this.add(`WARNING STUCK ${name(q.c)} at ${s.x.toFixed(1)},${s.z.toFixed(1)}`); this.stuck = -5; } } else this.stuck = Math.min(this.stuck, 0); }
      if (s) { const d = Math.hypot(s.x - m.p.x, s.z - m.p.z); if (d > 12 && o !== 0) { this.away += dt; if (this.away > 3) { this.add(`WARNING FAR from the puck ${d.toFixed(0)} for 3 s, control ${name(q.c)}`); this.away = -6; } } else this.away = 0; this.last = { c: q.c, x: s.x, z: s.z }; } }
    if (m.battle) this.bt += dt; const P = () => `puck ${m.p.x.toFixed(1)},${m.p.z.toFixed(1)}`;
    for (const e of m.ev) {
      const w = name(e.i ?? -1); this.count(e.k);
      if (e.k === 'goal') this.add(`GOAL ${e.team === side ? 'US' : 'THEM'} ${m.score[side]}-${m.score[1 - side]} by ${w} period ${m.period} clock ${Math.ceil(m.clock)}`); else if (e.k === 'shot') this.add(`shot ${w} ${e.one ? 'ONE-TIMER' : e.slap ? 'slap' : 'wrist'} ${Math.round(e.power * 100)}% from ${P()}`); else if (e.k === 'save') this.add(`save by ${e.team === side ? 'our' : 'their'} keeper ${e.hold ? 'held' : 'rebound'}`);
      else if (e.k === 'post' || e.k === 'block') this.add(`${e.k} ${P()}`); else if (e.k === 'check' && e.big) this.add(`big hit ${w} on ${name(e.on)}`); else if (e.k === 'battle') { this.bt = 0; this.add(`tussle ${name(e.a)} with ${name(e.d)}`); } else if (e.k === 'won') this.add(`tussle over ${this.bt.toFixed(1)} s, ${w} wins`); else if (e.k === 'pass' && m.s[e.i].team === side) this.count('our pass');
      else if (e.k === 'brawl') this.add('PILE-UP'); else if (e.k === 'penalty') this.add(`PENALTY ${e.team === side ? 'us' : 'them'}`); else if (e.k === 'whistle') this.add(`whistle ${e.why}`); else if (e.k === 'faceoff') this.add(`face-off won by ${e.team === side ? 'us' : 'them'}`); else if (['horn', 'break', 'period', 'shootout', 'overtime', 'gather', 'swap'].includes(e.k)) this.add(e.k + (e.n ? ' ' + e.n : '')); else if (e.k === 'shotover') this.add(`penalty shot ${e.team === side ? 'us' : 'them'}: ${e.res}`); else if (e.k === 'over') this.finish(m, side);
    }
    if ((this.sum += dt) > 15 && m.phase === 'play') { this.sum = 0; const n = this.own[0] + this.own[1] + this.own[2] || 1; this.add(`15 s: puck us ${Math.round(this.own[0] / n * 100)}% them ${Math.round(this.own[1] / n * 100)}% loose ${Math.round(this.own[2] / n * 100)}%, pressed A ${this.press.a} B ${this.press.b}`); this.own = [0, 0, 0]; this.press = { a: 0, b: 0 }; }
  }
  finish(m, side = 0) { const g = this.g; if (!g) return; g.end = `${m.winner < 0 ? 'left early' : m.winner === side ? 'WON' : 'LOST'} ${m.score[side]}-${m.score[1 - side]}, shots ${m.shots[side]}-${m.shots[1 - side]}, saves ${m.saves[side]}-${m.saves[1 - side]}, checks ${m.checks[side]}-${m.checks[1 - side]}, ${Math.round(this.t)} s, ${(1000 * this.fr / Math.max(1, this.ms)).toFixed(0)} fps, slow frames ${this.slow}`; this.save(); }
  /** leaving a match that is not over */
  leave(m) { if (this.g && !this.g.end && m) this.finish(m); }
  text() { const all = this.games.includes(this.g) || !this.g ? this.games : [...this.games, this.g].slice(-KEEP); return 'CHUNKY PUCK GAME LOG\n' + [navigator.userAgent, `${innerWidth}x${innerHeight} @${devicePixelRatio}`].join(' | ') + '\n\n' + all.map((g, i) => `== game ${i + 1} of ${all.length}  ${g.at}\n${g.head}\n${g.end || 'not finished'}\n${Object.entries(g.n).map(([k, v]) => k + ' ' + v).join(', ')}\n${g.lines.join('\n')}`).join('\n\n') + '\n'; }
  /** resolves to a short word for the button */
  async send() {
    this.save(); const t = this.text(), file = new File([t], 'chunky-puck-log.txt', { type: 'text/plain' }), touch = matchMedia('(pointer:coarse)').matches;
    if (touch && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Chunky Puck game log' }); return 'SENT'; } catch (e) { if (e.name === 'AbortError') return ''; } }
    let copied = false; try { await navigator.clipboard.writeText(t); copied = true; } catch { /* no clipboard */ }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = 'chunky-puck-log.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return copied ? 'COPIED AND SAVED' : 'SAVED AS A FILE';
  }
}
