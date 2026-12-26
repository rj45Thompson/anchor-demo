// "Every menu works from a phone or gamepad" (USE_CASES C6). The Guitar / Sing / Sit out buttons beside each player.
import { ready, run, until, $, click, mode, check, done, errors, phone, doc } from "./env.mjs";
const app = await ready(); phone.join(1); phone.join(2); await run(700); mode("Band party"); await run(400);
const sing = () => [...$("seatlist").children][1].querySelectorAll("button")[1];
const tap = async (b) => { phone.set(1, b, true); await run(90); phone.set(1, b, false); await run(60); };
// a mouse press that lasts across a redraw: is it still the same button when it is let go?
let kept = 0; const N = 60; for (let i = 0; i < N; i++) { const down = sing(); await run(100 + (i % 7)); if (down.isConnected) kept++; await run(37); }
check("a 100 ms mouse click lands on the button it began on", kept === N, `${N - kept} of ${N} clicks lost: the button was replaced while held`);
const other = $("optbtn"); let ok = 0; for (let i = 0; i < 20; i++) { await run(130); if (other.isConnected && other === $("optbtn")) ok++; } check("CONTROL another menu button stays put", ok === 20);
// by phone: blue steps the ring to the next button, green presses it (js/padnav.js). One step every 0.4 s, an ordinary pace.
const name = (el) => (el.id || el.closest("li")?.querySelector(".who")?.textContent + " " + el.textContent);
const control = $("optbtn"); control.focus(); await run(500); let hits = 0; const count = () => hits++; control.addEventListener("click", count); await tap(0); await run(100); check("CONTROL the ring rests on Options for half a second, green presses it", hits === 1); if (document.body.classList.contains("optsopen")) control.click();
const seen = []; for (let i = 0; i < 40; i++) { await tap(2); seen.push(name(doc.activeElement)); await run(250); }
console.log("     40 steps, the ring went:", seen.slice(0, 26).join(" > "));
check("stepping with blue reaches player 2's Sing button", seen.includes("Player 2 Sing"));
if (errors.length) console.log("page error", errors[0].message); done();
