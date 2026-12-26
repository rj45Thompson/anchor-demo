// PLAY waits up to 8 s for the 3D stage. The player picks another song during that wait.
import { openGame, ready, run, until, $, click, mode, music, net, check, done, errors } from "./env.mjs";
net.delay = (u) => (/models\/credits/.test(u) ? 6000 : /rock4_0|megasong\.mp3/.test(u) ? 5000 : 0);   // the stage and the new song each take a few seconds
const app = await openGame(); await until(() => app.pads && app.backend && app.bundle, 30000); await run(400);
check("the stage is still loading, PLAY is on", !app.bandDone && !$("maction").disabled);
mode("Join the band"); click("maction"); await run(100);
check("CONTROL the button says it is waiting", $("maction").textContent === "Setting up the stage..." && $("maction").disabled, $("maction").textContent);
await run(600);
check("it still says so half a second later", $("maction").textContent === "Setting up the stage..." && $("maction").disabled, `button reads ${JSON.stringify($("maction").textContent)}, disabled ${$("maction").disabled}`);
if (process.argv[2] !== "control") { $("songsel").value = "megasong"; $("songsel").dispatchEvent(new Event("change")); }
await run(15000);
check("a song is playing, or the menu is back", app.running || !$("join").hidden, `running ${app.running}, screen ${doc()}, music [${music()}]`);
function doc() { return document.body.dataset.screen; }
const b = $("quit"); b.click(); b.click(); await run(300); console.log("     Stop pressed twice -> screen", doc(), "running", app.running);
$("pausebtn").click(); await run(300); console.log("     Pause pressed -> pause menu shown", !$("pause").hidden);
if (errors.length) console.log("     page error:", errors[0].message); done();
