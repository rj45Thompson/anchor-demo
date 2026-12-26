// The old start is still inside audio.start() (the sound takes its time to wake) when the player goes Back and starts again.
// When the old one finally ends it must not stop or hide the newer song.
import { ready, run, until, $, click, mode, music, check, done, errors, phone, opt, contexts } from "./env.mjs";
const app = await ready();
phone.join(1); await run(700); mode("Band party"); await run(50);
for (const c of contexts) c._to?.("suspended");                // the sound is asleep: audio.start waits for it to wake
opt.stateMs = 3000;
click("maction"); await run(800);
$("back").click(); await run(200);
opt.stateMs = 20;
click("maction"); await until(() => app.running, 8000); await run(1500);
check("the newer song is running", app.running && music().length >= 1, `running ${app.running}, copies ${music().length}`);
const before = music().length;
await run(5000);                                               // the old, slow start ends now
check("the old start leaves the running song alone", app.running && music().length === before && music().length === 1, `running ${app.running}, copies ${music().length}`);
check("the screen is still the game", document.body.dataset.screen === "play", `screen ${document.body.dataset.screen}`);
if (errors.length) console.log("page error", errors[0].message); done();
