// versus-ghost: the respawn perch is a shaped stone with a team ring, and the respawn pulse never paints a hero flat white.
import {readFileSync} from 'fs';
import {heroLook, INV_PULSE} from '../../../herolook.js';
const view = readFileSync(new URL('../../../view.js', import.meta.url), 'utf8'), bad = [];
if (/vsPads\.push\(m\)|CylinderGeometry\(1,1,\.12/.test(view)) bad.push('the respawn pad is still a flat glowing disc');
const look = heroLook({inv: 2, bf: {}}, 1 / 16); if (INV_PULSE > .1 || look.transparent) bad.push('the respawn pulse whitens or hides the hero');
console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'ok   stone perch, solid hero'); process.exit(bad.length ? 1 : 0);
