// Which toast a closed ring earns (render/framing.js loopToast): the three cases. Same castle id the HOLES chip counts (the event slot's home castle).
import { loopToast } from '../render/framing.js';
let bad = 0; const eq = (got, want, why) => { if (got !== want) { bad++; console.log('FAIL', why, '-> got', got, 'wanted', want); } else console.log('ok  ', why); };
eq(loopToast(7, 7, false), 'home', 'a person closes their own home ring: "Castle secured!"');
eq(loopToast(9, 7, false), 'second', 'a person closes another ring of their own: "Second castle secured!"');
eq(loopToast(7, 7, true), null, 'a computer player closes its ring: no toast');
eq(loopToast(9, 7, true), null, 'a computer player closes a second ring: no toast');
process.exit(bad ? 1 : 0);
