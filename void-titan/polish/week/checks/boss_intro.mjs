// boss-intro: what a boss says is short and plain: at most 7 words a line; the title story at most 12, a tip (it has to teach) at most 17.
import {readFileSync} from 'fs';
const s = JSON.parse(readFileSync(new URL('../../../story.json', import.meta.url), 'utf8')), bad = [], words = (t) => t.split(/\s+/).length;
for (const [id, b] of Object.entries(s.bosses)) for (const t of [...b.intro, b.phaseLine, b.defeatLine, b.winLine]) if (words(t) > 7) bad.push(id + ': ' + t);
for (const t of [...s.titleIntro, s.ui.titleSubtitle]) if (words(t) > 12) bad.push(t);
for (const t of s.loadingTips) if (words(t) > 17 || /Void is patient/.test(t)) bad.push(t);
console.log(bad.length ? `FAIL ${bad.length} long lines, e.g. ${bad.slice(0, 3).join(' | ')}` : 'ok   short and plain'); process.exit(bad.length ? 1 : 0);
