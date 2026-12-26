// A touch screen (pointer: coarse): one tap on JOIN THE BAND starts the song even before the page is ready (the tap is remembered, the button says
// STARTING, never dead grey), and PLAY is the only green button (modes are neutral).
import { openGame, run, until, $, click, check, done, errors } from "./env.mjs";
globalThis.matchMedia = (q) => ({ matches: /coarse/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
const app = await openGame();
await until(() => app.pads && app.bandDone && app.backend && app.bundle, 30000); await run(400);
const bundle = app.bundle; app.bundle = null;           // the song is not decoded yet
const modes = () => [...$("modes").children];
check("the mode buttons exist at once", modes().length >= 4, String(modes().length));
check("the page is not ready (no song decoded)", !app.bundle);
check("the page is in touch-first mode", document.body.classList.contains("touchfirst"));
modes()[0].click();
await run(60);
check("the first tap is remembered: the button says STARTING and is not disabled", app.pendingMode === 0 && $("maction").textContent === "Starting" && !$("maction").disabled && $("maction").classList.contains("starting"), `${app.pendingMode} ${$("maction").textContent} ${$("maction").disabled}`);
await run(1500); check("still pending, not dead and not started", app.pendingMode === 0 && !app.running && !$("maction").disabled);
app.bundle = bundle;                                    // now it is ready
await until(() => app.running, 40000);
check("the song starts by itself when the page is ready, with no second tap", app.running, `running ${app.running}`);
if (errors.length) console.log("page error", errors[0].message); done();
