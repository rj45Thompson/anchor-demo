// ui-frames: one clean style. No rule paints a frame or ornament image on a panel, card or button.
import {readFileSync} from 'fs';
const bad = [];
for (const f of ['theme.css', 'index.html', 'bets.css']) readFileSync(new URL('../../../' + f, import.meta.url), 'utf8').split('\n')
  .forEach((l, i) => { if (/url\(["']?ui\/(panel|card|card_hover|btn|btn_hover|btn_pressed|banner|divider)\.webp/.test(l)) bad.push(f + ':' + (i + 1)); });
console.log(bad.length ? 'FAIL painted frames still used at ' + bad.join(' ') : 'ok   no painted frames'); process.exit(bad.length ? 1 : 0);
