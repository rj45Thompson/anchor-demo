// A solo keyboard player is mid-song; a friend scans the code. The solo player's own road must keep clearing their gems.
import { ready, run, until, $, click, mode, check, done, errors, playKeys, phone, key } from "./env.mjs";
import { STYLE, QUAD_FLOATS } from "../../js/scene.js";
const app = await ready();
mode("Join the band"); click("maction"); await until(() => app.running, 5000);
const sfx = []; const a = app.audio.sfx, r = app.audio.react; let reacts = 0; app.audio.react = (...x) => { reacts++; return r(...x); };
// gems the shipped scene builder drew that this player has already caught (0.5 units past the line = 33 ms after it)
const drawnGems = () => { let n = 0; for (let i = 0; i < app.scene.quads.count; i++) { const q = app.scene.quads.at(i); if (q[13] === STYLE.gem && q[2] > 0.5) n++; } return n; };
const watch = async (secs) => { let ghosts = 0, held = 0; const s = app.play.seats.get(99), to = app.audio.now() + secs, was = reacts, c0 = s.bestCombo, h0 = s.hits.perfect + s.hits.great + s.hits.good;
  while (app.audio.now() < to) { await playKeys(app, app.audio.now() + 0.05); ghosts = Math.max(ghosts, drawnGems()); } return { caught: s.hits.perfect + s.hits.great + s.hits.good - h0, sounds: reacts - was, ghosts }; };
await playKeys(app, 6);
const before = await watch(6);
check("CONTROL alone: every catch sounds and clears", before.caught > 5 && before.sounds === before.caught && before.ghosts === 0, JSON.stringify(before));
phone.join(1); await run(700);
console.log("     TV says:", JSON.stringify($("latejoin").textContent));
const after = await watch(6);
check("after a friend scans in mid-song: caught gems still vanish at the line", after.ghosts === 0, `${after.ghosts} caught gems still drawn past the line`);
check("after a friend scans in mid-song: catches still sound", after.sounds === after.caught, `${after.caught} caught, ${after.sounds} sounded`);
if (errors.length) console.log("errors", errors.length, errors[0].stack.slice(0, 300)); done();
