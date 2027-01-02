// The arena scoreboard: a lamp board that comes down on its cables when play has stopped (goal, end of a period, fresh ice, first face-off) and is gone before the puck drops.
// Everything is drawn here, lamp by lamp. It only reads the match.
import { TEAMS, css } from './teams.js';
const W = 240, H = 112, DIG = ['01110100011001110101110011000101110', '00100011000010000100001000010001110', '01110100010000100010001000100011111', '11111000100010000010000011000101110', '00010001100101010010111110001000010', '11111100001111000001000011000101110', '00110010001000011110100011000101110', '11111000010001000100010000100001000', '01110100011000101110100011000101110', '01110100011000101111000010001001100'];
const AMBER = '#ffb52e', RED = '#ff4a38', OFF = '#2b2233', GREEN = '#7be05a';
// little pictures, one letter a lamp
const CAR = ['..gggggg....', '..gwwwwg....', '.ggwwwwggggg', 'ggggggggggga', 'gggggggggggg', '.kkk....kkk.', '.kwk....kwk.', '.kkk....kkk.'], NET = ['rrrrrrrr', 'r.w.w.w.', 'rw.w.w.w', 'r.w.w.w.', 'rw.w.w.w', 'r.w.w.w.', 'rw.w.w.w', 'r.w.w.w.', 'rw.w.w.w', 'r.w.w.w.'];
const INK = { g: '#4fb0ff', w: '#f6f4ea', a: AMBER, k: '#8a90b8', r: RED };
export class Board {
  constructor(c) { this.c = c; c.width = W; c.height = H; this.g = c.getContext('2d'); this.on = ''; this.t = 0; this.size(); addEventListener('resize', () => this.size()); }
  size() { const d = Math.max(1, Math.round((window.devicePixelRatio || 1) * 2) / 2), w = innerWidth, h = innerHeight, k = Math.max(1, Math.floor(Math.min((w * 0.94) / W, (h * (h > w ? 0.3 : 0.44)) / H) * d) / d); this.c.style.width = W * k + 'px'; this.c.style.height = H * k + 'px'; }
  /** which face the match wants right now, '' = pulled up */
  static wants(m, film) { const P = m.phase; if (m.so || film) return ''; if (P === 'goal') return m.t > 1.35 ? 'goal' : ''; if (P === 'horn') return 'horn'; if (P === 'break') return 'break'; if (P === 'setup' && !m.fo.drop && m.t < 0.95) return m.why === 'goal' ? 'goal' : m.why === 'period' ? 'period' : m.why === 'start' ? 'start' : ''; return ''; }
  /** every picture; names: [left, right] numbers of the teams, skip: which button ends the break */
  draw(m, names, dt, film, skip) {
    const want = Board.wants(m, film); if (want !== this.on) { const was = this.on; this.on = want; if (want) { this.t = was ? this.t : 0; this.k = 0; } this.c.classList.toggle('on', !!want); } if (!want) return; this.t += dt; this.k += dt; const f = Math.floor(this.t * 12); if (f === this.f && this.was === want) return; this.f = f; this.was = want; this.paint(m, names, want, skip, f);
  }
  lamps(x, y, ch, col, s = 2) { const g = this.g, d = DIG[ch]; for (let i = 0; i < 35; i++) { g.fillStyle = d && d[i] === '1' ? col : OFF; g.fillRect(x + (i % 5) * (s + 1), y + Math.floor(i / 5) * (s + 1), s, s); } }
  word(s, x, y, col, big = 1) { const g = this.g; g.font = 16 * big + 'px "Pixel Operator"'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(s, Math.round(x), y); }
  pic(rows, x, y, s) { const g = this.g; rows.forEach((r, j) => [...r].forEach((q, i) => { if (q !== '.') { g.fillStyle = INK[q]; g.fillRect(x + i * s, y + j * s, s, s); } })); }
  paint(m, names, want, skip, f) {
    const g = this.g, party = want === 'goal', L = TEAMS[names[0]], R = TEAMS[names[1]]; g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H);
    g.fillStyle = '#11142a'; g.fillRect(2, 0, W - 4, H); g.fillRect(0, 2, W, H - 4); g.fillStyle = '#39406e'; g.fillRect(2, 2, W - 4, H - 4); g.fillStyle = '#565f98'; g.fillRect(2, 2, W - 4, 2); g.fillStyle = '#0c0e1c'; g.fillRect(9, 9, W - 18, H - 18);
    for (let i = 0, n = 0; i < W - 8; i += 9) for (const y of [5, H - 7]) { n = (i / 9 + (y > 9 ? 2 : 0) + (party ? f : f >> 3)) % 3; g.fillStyle = n ? '#7a5a2c' : AMBER; g.fillRect(i + 5, y, 2, 2); } for (let i = 9; i < H - 12; i += 9) for (const x of [5, W - 7]) { g.fillStyle = (i / 9 + (party ? f : f >> 3)) % 3 ? '#7a5a2c' : AMBER; g.fillRect(x, i + 2, 2, 2); }
    for (const [t, x, T] of [[0, 14, L], [1, 166, R]]) {                         // a side: colors, name, two big digits
      const hot = party && m.goalBy === t && f % 4 < 2, v = Math.min(99, m.score[t]); g.fillStyle = css(T.main); g.fillRect(x, 13, 60, 15); g.fillStyle = css(T.trim); g.fillRect(x, 26, 60, 2); this.word(T.short, x + 30, 25, '#ffffff'); if (v > 9) { this.lamps(x + 14, 33, Math.floor(v / 10), hot ? '#fff3bd' : RED); this.lamps(x + 32, 33, v % 10, hot ? '#fff3bd' : RED); } else this.lamps(x + 20, 32, v, hot ? '#fff3bd' : RED, 3);
    }
    const s = m.sudden ? 0 : Math.ceil(Math.max(0, m.clock)), mm = Math.floor(s / 60), ss = s % 60; this.word(m.sudden ? 'OVERTIME' : 'PERIOD', 120, 25, '#9fb4e8'); if (mm > 9) this.lamps(82, 33, Math.floor(mm / 10), AMBER); this.lamps(98, 33, mm % 10, AMBER); g.fillStyle = AMBER; g.fillRect(115, 39, 2, 2); g.fillRect(115, 47, 2, 2); this.lamps(120, 33, Math.floor(ss / 10), AMBER); this.lamps(137, 33, ss % 10, AMBER);
    for (let i = 0; i < 3; i++) { g.fillStyle = i < m.period ? GREEN : OFF; g.fillRect(104 + i * 13, 57, 7, 3); }
    g.fillStyle = '#171a33'; g.fillRect(13, 64, W - 26, 35); g.save(); g.beginPath(); g.rect(13, 64, W - 26, 35); g.clip(); const k = this.k;
    if (want === 'goal') { const T = m.goalBy ? R : L; if (k < 0.6) { this.pic(NET, 196, 67, 3); const x = 20 + Math.min(1, k / 0.45) * 176; g.fillStyle = '#f6f4ea'; for (let i = 1; i < 5; i++) g.fillRect(x - i * 11, 84, 7 - i, 2); g.fillStyle = '#c9cfe6'; g.fillRect(x, 80, 12, 6); g.fillStyle = '#7f86ab'; g.fillRect(x, 86, 12, 2); } else { if (f % 4 < 3) this.word('GOAL!', 120, 94, AMBER, 2); g.fillStyle = css(T.main); g.fillRect(16, 67, 26, 29); g.fillRect(198, 67, 26, 29); g.fillStyle = css(T.trim); for (const x of [16, 198]) for (let i = 0; i < 4; i++) g.fillRect(x + ((i + f) % 4) * 7, 67, 3, 29); } }
    else if (want === 'break') { const x = ((k * 34) % 300) - 40; g.fillStyle = '#26305a'; g.fillRect(13, 94, W - 26, 5); g.fillStyle = '#bfe6ff'; g.fillRect(13, 94, Math.max(0, x - 13), 5); this.pic(CAR, x, 78, 2); if (k % 4 < 2) this.word('FRESH ICE', 120, 77, AMBER); else this.word(skip, 120, 77, '#ffffff'); }
    else if (want === 'start') { this.word(L.name, 120, 77, '#ffffff'); this.word(R.name, 120, 96, '#ffffff'); }
    else { const big = want === 'horn' && m.period > 2 ? 'TIME!' : ''; if (big) this.word(big, 120, 94, AMBER, 2); else this.word(want === 'horn' ? 'END OF PERIOD ' + m.period : 'PERIOD ' + m.period, 120, 78, AMBER); if (!big) this.word(`SHOTS ${m.shots[0]} - ${m.shots[1]}`, 120, 95, '#9fb4e8'); }
    g.restore();
  }
}
