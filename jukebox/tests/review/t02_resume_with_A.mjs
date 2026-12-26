// The pause screen says "Press Start or A on any controller ... to go on". A is the green fret. Does resuming with it cost the streak?
import { ready, run, until, $, click, mode, check, done, errors, playKeys, phone, clock } from "./env.mjs";
const app = await ready({ level: "easy" });
phone.join(1); await run(700);
mode("Band party"); click("maction"); await until(() => app.running, 5000);
const seat = () => app.play.seats.get(1), BTN = [0, 1, 3, 2, 5];
// the phone player plays the chart on their phone until song time `to`
async function playPhone(to) { const up = []; const hit = new Set(seat().settled); while (app.audio.now() < to) { const t = app.audio.now(); for (const u of [...up]) if (t >= u.at) { phone.set(1, u.b, false); up.splice(up.indexOf(u), 1); }
  for (const g of app.gems) { if (g.t > t + 0.02) break; if (hit.has(g.id) || g.t < t - 0.05) continue; hit.add(g.id); phone.set(1, BTN[g.lane], true); up.push({ b: BTN[g.lane], at: t + 0.06 }); } await run(1000 / 60); } for (const u of up) phone.set(1, u.b, false); await run(20); }
const quiet = () => { const t = app.audio.now(); return !app.gems.some((g) => g.t > t - 0.16 && g.t < t + 0.62); };
const tap = async (b, ms = 90) => { phone.set(1, b, true); await run(ms); phone.set(1, b, false); await run(60); };
await playPhone(14); while (!quiet()) await playPhone(app.audio.now() + 0.05);
// control: Start pauses, Start resumes
let c = seat().combo, m = seat().overpresses; await tap(9); check("Start pauses", app.paused); await run(1500); await tap(9); await run(30);
check("CONTROL resume with Start keeps the streak", !app.paused && seat().combo >= c && seat().overpresses === m, `streak ${c} -> ${seat().combo}`);
await playPhone(app.audio.now() + 3); while (!quiet()) await playPhone(app.audio.now() + 0.05);
c = seat().combo; m = seat().overpresses; await tap(9); console.log("     pause screen:", JSON.stringify($("pausewho").textContent)); await run(1500);
await tap(0); if (app.paused) await tap(0); await run(30);
check("resume with A keeps the streak", !app.paused && seat().combo >= c, `paused ${app.paused}, streak ${c} -> ${seat().combo}, wrong presses ${m} -> ${seat().overpresses}`);
if (errors.length) console.log("errors", errors.length, errors[0].stack.slice(0, 300)); done();
