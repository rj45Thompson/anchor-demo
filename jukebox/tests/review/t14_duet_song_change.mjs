// Duet: Start singing, and while the recording is still downloading pick another song from the list.
import { ready, run, until, $, click, mode, music, net, check, done, errors } from "./env.mjs";
net.delay = (u) => (/duet\/audio\/.*ogg/.test(u) ? 2500 : 0);
const app = await ready(); mode("Duet mode"); click("maction"); await run(300); const d = (id) => $("duet").querySelector(`[data-id=${id}]`);
const pick = async (re) => { d("song").selectedIndex = [...d("song").options].findIndex((o) => re.test(o.textContent)); d("song").dispatchEvent(new Event("change")); await run(100); };
await pick(/Susanna/); click(d("start")); await run(1000); if (process.argv[2] !== "control") await pick(/Saints/); await run(6000);
const s = app.duet.state(); const want = /Saints/.test(s.title) ? "saints" : "susanna"; check("the music is the song whose words are on screen", !s.playing || music().some((m) => m.includes(want)), `words: ${s.title}, playing ${s.playing}, music [${music()}]`);
// "B goes back" in every menu (USE_CASES C6)
if (errors.length) console.log("page error", errors[0].stack.slice(0, 200)); done();
