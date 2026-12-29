// the end screen's buttons live in their own list: the shop hint (first visit) has a .mlist of its own inside #endS, which comes first in the page.
// A live run (12-29) lost #bAgain/#bLeave on the second end screen: "Cannot set properties of null" at menus.js endScreen, then an end screen with no buttons.
import fs from 'node:fs';
const m = fs.readFileSync(new URL('./menus.js', import.meta.url), 'utf8'), main = fs.readFileSync(new URL('./main.js', import.meta.url), 'utf8');
const bad = [];
if (/\$\('#end \.mlist'\)/.test(m)) bad.push("menus.js picks '#end .mlist' (the shop hint's list is first in the page)");
if (!/const list = \$\('#bLeave'\)\.parentNode/.test(m)) bad.push('menus.js does not take the list from #bLeave.parentNode');
if (!/className='shophint'/.test(main) || !/ml\.className='mlist'/.test(main)) bad.push('main.js: the shop hint no longer has its own .mlist; update this test');
export const fails = bad.length ? 1 : 0;
console.log(bad.length ? 'FAIL endlist: ' + bad.join('; ') : 'PASS endlist: the end buttons stay in their own list, the first-visit shop hint cannot swallow them');
