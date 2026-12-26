// One player is set to Sing. "Start the band" opens the browser's microphone question; the phones press the button again while it is up.
import { ready, run, until, $, click, mode, music, mic, check, done, errors, phone } from "./env.mjs";
const presses = process.argv[2] === "control" ? 1 : 2;
const app = await ready();
phone.join(1); phone.join(2); await run(700); mode("Band party"); await run(50);
[...$("seatlist").children][1].querySelectorAll("button")[1].click();                      // Player 2: Sing
check("player 2 sings, player 1 plays", app.roles.get(2) === "vocals" && app.roles.get(1) === "guitar");
let allow; const asked = new Promise((r) => { allow = r; }); mic.answer = () => asked;          // the question waits for somebody
click("maction"); await run(700); if (presses > 1) click("maction"); await run(1500);
console.log(`     pressed Start ${presses}x, the game asked for the microphone ${mic.asked}x, button disabled: ${$("maction").disabled}`);
allow(); await until(() => app.running, 5000); await run(5000);
check("one song is playing", music().length === 1, `${music().length} copies: ${music()}`);
$("quit").click(); $("quit").click(); await run(1000);
check("after Stop nothing is playing", music().length === 0, `screen ${document.body.dataset.screen}, still playing: [${music()}]`);
if (errors.length) console.log("page error", errors[0].message); done();
