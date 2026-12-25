// Duet: Start singing; while the song is still loading (or the microphone question is up) press Restart, then Start again.
import { ready, run, until, $, click, mode, music, mic, net, check, done, errors } from "./env.mjs";
net.delay = (u) => (/duet\/audio\/.*ogg/.test(u) ? 2500 : 0);
const app = await ready(); mode("Duet mode"); click("maction"); await run(300); const d = (id) => $("duet").querySelector(`[data-id=${id}]`);
d("song").selectedIndex = [...d("song").options].findIndex((o) => /Susanna/.test(o.textContent)); d("song").dispatchEvent(new Event("change")); await run(100);
click(d("start")); await run(1000); const mid = { start: d("start").disabled }; if (process.argv[2] !== "control") { click(d("restart")); await run(400); console.log("     after Restart, Start is enabled:", !d("start").disabled); click(d("start")); }
await run(6000); const live = () => mic.streams.filter((s) => s.getTracks()[0].readyState === "live").length;
check("one copy of the song is playing", music().length === 1, `${music().length}: ${music()}`);
check("a single microphone is judged once", app.duet.state().mics === 1, `${app.duet.state().mics} microphones counted`);
click(d("stop")); await run(500); check("Stop stops the music", music().length === 0, `still playing [${music()}]`);
click(d("back")); await run(1000); check("back at the menu it is quiet", music().length === 0 && live() === 0, `screen ${document.body.dataset.screen}, still playing [${music()}], live microphones ${live()}`);
if (errors.length) console.log("page error", errors[0].stack.slice(0, 200)); done();
