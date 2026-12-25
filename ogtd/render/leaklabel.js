// "GRUNT GOT THROUGH!" over the castle: one line per name, counting ("... x2") when the same kind leaks again while the line is still up; different names stack on
// separate rows, so two labels never draw over each other. Pure (fx is the view's effects list), tested in tests/labels.test.mjs.
export function addLeakLabel(fx, name, now, base) {
  const live = fx.filter((f) => f.leakName && now - f.t < f.life);
  const same = live.find((f) => f.leakName === name);
  if (same) { same.n++; same.s = `${name} got through x${same.n}`; same.t = now; return same; }
  const rows = new Set(live.map((f) => f.row)); let row = 0; while (rows.has(row)) row++;
  const f = { k: 'text', ...base, leakName: name, n: 1, s: `${name} got through!`, t: now, life: 1800, row };
  fx.push(f); return f;
}
