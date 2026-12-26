// A start the player left must not disturb a newer one: Back during the microphone question, start again, the newer song runs,
// then the FIRST question resolves last. The song keeps running, one copy, the screen is the game.
import { ready, run, until, $, click, mode, music, mic, check, done, errors, phone } from "./env.mjs";
const app = await ready();
phone.join(1); phone.join(2); await run(700); mode("Band party"); await run(50);
[...$("seatlist").children][1].querySelectorAll("button")[1].click(); await run(100);   // Player 2 sings
let first; const firstAnswer = new Promise((r) => { first = r; });
mic.answer = () => firstAnswer;
click("maction"); await run(700);
$("back").click(); await run(300);
mic.answer = async () => {};                                  // the second question is answered at once
click("maction"); await until(() => app.running, 8000); await run(1500);
check("the newer song is running", app.running && music().length === 1, `running ${app.running}, copies ${music().length}`);
first(); await run(2500);                                      // the old question resolves last
check("the old start leaves the running song alone", app.running && music().length === 1, `running ${app.running}, copies ${music().length}`);
check("the screen is still the game", document.body.dataset.screen === "play", `screen ${document.body.dataset.screen}`);
if (errors.length) console.log("page error", errors[0].message); done();
