// Win rates over 200 games, for a game folder given as argv[2] (the live main, or the stack); LOOK=1 runs the page's purchase-look hold around the sim.
// node minebot/checks/winrate-200.mjs <folder with game.js> [LOOK=1]
import { pathToFileURL } from 'node:url';
const dir = process.argv[2], G = await import(pathToFileURL(dir + '/game.js').href);
const LK = process.env.LOOK ? await import(pathToFileURL(dir + '/look.js').href) : null;
const { createWorld, step, STARTER } = G;
const SENSIBLE = [{c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'enemy_close', a: 'SHOOT'}, {c: 'can_build', a: 'BUILD'}, {c: 'always', a: 'MINE'}];
const FULL = [{c: 'enemy_close', a: 'SHOOT'}, {c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_improve', a: 'IMPROVE'}, {c: 'always', a: 'MINE'}];
function play(rules, seed) {
  const w = createWorld(seed), L = LK ? LK.createLook() : null; let holds = 0;
  for (let i = 0; i < 20 * 60 * 8 && !w.over; i++) {
    if (L && L.holding()) { L.tick(0.05); holds++; } else step(w, rules, 0.05);
    if (L) L.check(w, true);
    if (w.saving === null && G.openImprovements && w.wave >= 3) { const o = G.openImprovements(w); if (o.length && rules === FULL) w.saving = o[0]; }
  }
  return { won: w.over === 'won', wave: w.wave, money: Math.floor(w.money), holds };
}
for (const [name, rules] of [['starter alone', STARTER], ['sensible, no upgrade', SENSIBLE], ['taught everything', FULL]]) {
  let won = 0, wave = 0, money = 0, holds = 0; const N = 200;
  for (let s = 1; s <= N; s++) { const r = play(rules.map((x) => ({...x})), s); won += r.won; wave += r.wave; money += r.money; holds += r.holds; }
  console.log(`${name.padEnd(22)} won ${String(won).padStart(3)}/${N}  mean wave ${(wave / N).toFixed(2)}  mean money ${Math.round(money / N)}${LK ? `  held ${(holds / 20 / N).toFixed(1)} s/game` : ''}`);
}
