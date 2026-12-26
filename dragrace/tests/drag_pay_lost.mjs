// A won race on a computer, gas on Space (the game's own card: "hold W, the up arrow or Space"). After the line the player lets go and presses once more before the slip is up.
import {stage, drive, line, env, key, keyUp, frame, Garage, LS, doc, clock} from './drag_page.mjs';
const save = () => { const s = JSON.parse(LS[Garage.SAVE_KEY] || 'null') || Garage.newSave(); return `cash $${s.cash}, races ${s.races}, wins ${s.wins}, streak ${s.streak}`; };
function race(press) {
  env.starts.length = 0;
  const r = stage(undefined, {}, 1.75);                 // 1.75 s: the first-win rival (0.65 + FIRST_WIN_EASE 1.1)
  drive(r, {until: () => r.run.done});
  const lineAt = clock(), banner = doc.querySelector('#dfinv').textContent;
  if (press) {
    for (let i = 0; i < 18; i++) frame(60);
    key(press, press === 'Space' ? ' ' : 'Enter'); keyUp(press);
  }
  for (let i = 0; i < 600 && !r.over && !env.starts.length; i++) frame(60);
  return {banner, sec: ((clock() - lineAt) / 1000).toFixed(1), slip: r.over, reruns: env.starts.length, after: save()};
}
console.log('     before: ' + save());
const a = race(null);
line(/wins 1/.test(a.after), `control, hands off after the line: "${a.banner}", slip after ${a.sec} s, ${a.after}`);
for (const k of ['Space', 'Enter']) {
  const was = save(), b = race(k);
  line(b.after !== was, `${k} pressed 0.3 s after the line: "${b.banner}", new race started: ${!!b.reruns}, slip shown: ${b.slip}, ${b.after}`);
}
process.exit(process.exitCode || 0);
