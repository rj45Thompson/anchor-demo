// ?test=1: autoplay at a set hit rate, jump to 10 s before the end, state readable. `node t_testmode.mjs off` = the same page without ?test=1.
import { ready, run, until, $, click, mode, check, done, errors } from "./env.mjs";
const off = process.argv[2] === "off", four = process.argv[2] === "four";
const app = await ready(off ? undefined : { search: `?wizard=off&relay=http://127.0.0.1:9&test=1&hit=0.9&end=1${four ? "&players=4" : ""}` });
if (off) {
  click("maction"); await until(() => app.running, 8000); await run(6000);
  check("without ?test=1 there is no test mode", app.test === undefined && !app.testAuto);
  check("without ?test=1 nobody plays the song (the player is a human)", app.running && (app.play.seats.get(99)?.hits.perfect ?? 0) === 0, JSON.stringify(app.play.seats.get(99)?.hits));
  done();
}
check("test mode is on", !!app.test && app.test.hit === 0.9);
if (four) {
  await run(1000);
  mode("Band party"); await run(100); click("maction"); await until(() => app.running, 8000); await until(() => !app.running, 40000); await run(500);
  console.log("state", JSON.stringify(app.test.state()).slice(0, 260), "children", document.getElementById("scoreboard").children.length, "html", String(document.getElementById("scoreboard").innerHTML).slice(0, 120));
  const rows = [...document.getElementById("scoreboard").children].map((li) => li.textContent.replace(/\s+/g, " ").trim());
  check("four players played themselves to the results", app.test.state().resultsShown && rows.length === 4, JSON.stringify(rows));
  const scores = [...app.play.seats.values()].map((s) => s.score);
  check("their scores differ by their hit rates (best first)", scores[0] > scores[3], scores.join(" "));
  done();
}
click("maction"); await until(() => app.running, 8000);
await run(4000);
check("the player plays itself (hits are landing)", (app.play.seats.get(99)?.hits.perfect ?? 0) + (app.play.seats.get(99)?.hits.great ?? 0) > 0, JSON.stringify(app.play.seats.get(99)?.hits));
check("the song jumped to 10 s before its end", app.running && app.audio.now() > app.song.duration - 11, `${app.audio.now().toFixed(1)} of ${app.song.duration}`);
await until(() => !app.running, 30000); await run(500);
const st = app.test.state();
check("the song ended by itself and the results are on screen", st.screen === "results" && st.resultsShown, JSON.stringify({ screen: st.screen, shown: st.resultsShown }));
check("a real run: the played flag and a personal best are written", st.playedFlag === "1" && st.personalBests.length === 1, JSON.stringify(st.personalBests));
check("the state tells the arcade Close (null outside the arcade)", "arcadeCloseVisible" in st);
const hits = app.play.seats.get(99).hits, tot = hits.perfect + hits.great + hits.good + hits.miss;
check("the hit rate is about the one asked (0.9)", tot > 50 && (tot - hits.miss) / tot > 0.8 && (tot - hits.miss) / tot < 0.97, `${((tot - hits.miss) / tot).toFixed(2)} of ${tot}`);
if (errors.length) console.log("page error", errors[0].message); done();
