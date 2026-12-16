// The results screen's headline. With two or more players it says who won, by how much, or that it was a tie.
// Pure (tests/results.test.mjs); rows are scoring.js summary(): sorted best first.
export function headline(rows) {
  if (!rows || rows.length < 2) return { title: "How that went", sub: "" };
  const [first, second] = rows;
  if (first.score === second.score) {
    return { title: "It's a tie!", sub: first.score === 0 ? "Nobody scored. Again?" : `${first.score.toLocaleString("en-US")} each. Settle it.` };
  }
  return { title: `${first.name} wins!`, sub: `by ${(first.score - second.score).toLocaleString("en-US")} points` };
}
