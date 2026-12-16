// Boards. Classic: a fixed lane on a grid of tower tiles. World units; one tower tile = TILE units.
export const TILE = 160;
export function classicBoard() {
  const cols = 10, rows = 17;
  const corners = [[1, 0], [1, 13], [4, 13], [4, 2], [7, 2], [7, 15]];
  const path = new Set();
  for (let i = 0; i + 1 < corners.length; i++) {
    let [x, y] = corners[i]; const [tx, ty] = corners[i + 1];
    path.add(x + ',' + y);
    while (x !== tx || y !== ty) { x += Math.sign(tx - x); y += Math.sign(ty - y); path.add(x + ',' + y); }
  }
  const points = corners.map(([c, r]) => [(c + 0.5) * TILE, (r + 0.5) * TILE]);
  const legs = []; let length = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i], [bx, by] = points[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    legs.push({ ax, ay, bx, by, len, at: length }); length += len;
  }
  const blocked = new Set(path);
  for (const k of ['6,16', '7,16', '8,16']) blocked.add(k); // the castle stands here
  return { kind: 'classic', cols, rows, tile: TILE, corners, path: [...path], blocked: [...blocked], legs, length, castle: [7, 16], portal: [1, 0] };
}
export function pointAt(board, d) {
  const L = board.legs;
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (d <= l.at + l.len || i === L.length - 1) {
      const k = Math.min(1, Math.max(0, (d - l.at) / l.len));
      return [l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k];
    }
  }
}
