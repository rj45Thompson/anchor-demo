// Two phones play a song. Player 2 goes home (their phone is gone for 90 seconds, past the 30 s seat hold). Player 1 plays on.
import { ready, run, until, $, click, mode, check, done, errors, phone, fakeStage } from "./env.mjs";
const app = await ready(); app.stage = fakeStage();          // the split screen needs a 3D stage; three.js is not loadable here
phone.join(1); phone.join(2); await run(700); mode("Band party"); click("maction"); await until(() => app.running); await run(4000);
check("CONTROL two phones, two highways", JSON.stringify(app.split) === "[1,2]", JSON.stringify(app.split));
$("quit").click(); $("quit").click(); await run(1000); phone.leave(2); await run(90000);
$("back").click(); await run(1000);
const list = [...$("seatlist").children].map((li) => li.querySelector(".who")?.textContent);
check("the TV lists only who is here", list.length === 1, JSON.stringify(list));
click("maction"); await until(() => app.running); await run(4000);
check("the next song gives player 1 the whole screen", app.split === null, `highways for seats ${JSON.stringify(app.split)}`);
$("quit").click(); $("quit").click(); await run(1000);
console.log("     results:", JSON.stringify($("resulttitle").textContent), JSON.stringify([...$("scoreboard").children].map((l) => l.querySelector("b").textContent)));
if (errors.length) console.log("page error", errors[0].message); done();
