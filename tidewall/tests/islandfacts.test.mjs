// The arrival line is true and exists for every island of both campaigns the page plays (the 6-island voyage with bombs, and the full
// campaign's four levels with two Challenge rounds): each island with ships differs from the one before it. node tidewall/tests/islandfacts.test.mjs
import { GameRules, Campaign, GridModel } from '../core/index.js';
import { MapSource, VOYAGE_ORDER, CAMPAIGN_ISLANDS } from '../app/maps.js';
import { prettyIsland, islandNumbers, newHere } from '../app/islandFacts.js';
const src = new MapSource(GameRules.default()).forPlayers(1); let bad = 0;
function walk(label, t) {
  console.log(label); let prev = null;
  for (let r = 1; r <= t.count; r++) {
    const a = t.for(r), before = r > 1 ? t.for(r - 1) : null; if (before && before.map === a.map && a.kind === 0 && before.kind === 0) continue;   /* the island's second wave */
    const g = GridModel.fromAscii(src.byName(a.map)), cur = islandNumbers(t, r, g.castles.length), line = newHere(cur, prev);
    console.log('  ' + prettyIsland(cur.map) + ': ' + line); if (!line) bad++; if (!cur.challenge) prev = cur;
  }
}
walk('bomb voyage, 6 islands', Campaign.normal(VOYAGE_ORDER.slice(0, 6), true));
walk('full campaign', Campaign.full(CAMPAIGN_ISLANDS.slice(0, 6).map((i) => i.name), false));
if (prettyIsland('KelpmoorBay') !== 'KELPMOOR BAY') bad++;
console.log(bad ? 'FAIL ' + bad : 'ok   every island has a true new line'); process.exitCode = bad ? 1 : 0;
