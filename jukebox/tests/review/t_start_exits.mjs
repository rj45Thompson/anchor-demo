// The start button must come back however a start ends (JUKEBOX-2 follow-up): microphone refused, player leaves (Back) while the
// question is up, and then starting again works.
import { ready, run, until, $, click, mode, music, mic, check, done, errors, phone } from "./env.mjs";
const app = await ready();
phone.join(1); phone.join(2); await run(700); mode("Band party"); await run(50);
[...$("seatlist").children][1].querySelectorAll("button")[1].click();                 // Player 2 sings
// 1. refused
mic.answer = async () => { throw new Error("NotAllowedError"); };
click("maction"); await run(1500);
check("refused: the start button is not left grey", !$("maction").disabled && app.booting === 0, `disabled ${$("maction").disabled}, booting ${app.booting}`);
click("quit"); click("quit"); await run(500); if (!$("back").closest("[hidden]")) $("back").click(); await run(500);
// 2. Back while the question is up
let allow; const asked = new Promise((r) => { allow = r; }); mic.answer = () => asked;
[...$("seatlist").children][1].querySelectorAll("button")[1].click(); await run(100);
click("maction"); await run(700);
check("question up: start is locked", app.booting !== 0);
$("back").click(); await run(400);
check("Back: the flag is released and the button is back", app.booting === 0 && !$("maction").disabled, `booting ${app.booting}, disabled ${$("maction").disabled}`);
allow(); await run(2500);
check("the abandoned start plays nothing", !app.running && music().length === 0, `running ${app.running}, music [${music()}]`);
// 3. starting again works
mic.answer = async () => {};
click("maction"); await until(() => app.running, 8000);
check("a new start works afterwards", app.running && music().length === 1, `running ${app.running}, copies ${music().length}`);
if (errors.length) console.log("page error", errors[0].message); done();
