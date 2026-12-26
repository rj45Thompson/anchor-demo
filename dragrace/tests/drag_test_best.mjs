// The slip's "off your best" line and the "Your quarter mile, every car" board after a TRY IT test drive with parts the player does not own.
import {stage, drive, line, env, LS, Garage, doc} from './drag_page.mjs';
const pb = () => (/class="pb[^"]*">([^<]*)/.exec(doc.querySelector('#dslip').innerHTML) || [])[1];
const best = () => +LS['hoc.drag.best.tripo_muscle'];
let s = drive(stage());
const own1 = s.quarter_s;
line(best() === own1, `control, own stock car: ${own1.toFixed(3)} s, "${pb()}", kept best ${best().toFixed(3)}`);
s = drive(stage(undefined, {test: true, upg: {...Garage.emptyUpg(), engine: 1, turbo: 1}}));
line(best() === own1, `TRY IT on the turbo (not bought, cash $${env.GAR.save.cash}): ${s.quarter_s.toFixed(3)} s, "${pb()}", kept best now ${best().toFixed(3)}`);
s = drive(stage(), {late: .1});
line(s.quarter_s < own1 && /NEW BEST/.test(pb()), `back in the own car, a quicker run than before, ${s.quarter_s.toFixed(3)} s: "${pb()}"`);
line(LS['hoc.drag.best.tripo_hotrod'] === undefined, 'control, a car never driven has no best');
process.exit(process.exitCode || 0);
