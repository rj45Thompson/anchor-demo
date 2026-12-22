// node gameui/relay-url.test.mjs
// Fails if a tracked game file other than gameui/relay-url.js spells out the PhonePad relay hostname.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHONEPAD_RELAY } from './relay-url.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log('FAIL ' + msg); } else console.log('ok   ' + msg); };

const host = new URL(PHONEPAD_RELAY).hostname;
check(/^https:\/\/phonepad-relay\.[a-z0-9-]+\.workers\.dev$/.test(PHONEPAD_RELAY), 'PHONEPAD_RELAY is the https origin of the relay, no trailing slash');
const SKIP = new Set(['gameui/relay-url.js', 'gameui/relay-url.test.mjs']);
const SKIP_DIRS = ['houseofcars/'];   // sells a separate product page; owns its own script tags
const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 1 << 28 }).toString().split('\0')
  .filter((f) => f && !SKIP.has(f) && !SKIP_DIRS.some((d) => f.startsWith(d)) && !/\.(png|jpe?g|webp|gif|gz|ogg|mp3|m4a|opus|wav|glb|ttf|otf|woff2?|bin|pdf|zip)$/i.test(f));
const offenders = [];
for (const f of files) { let t; try { t = readFileSync(resolve(root, f), 'latin1'); } catch { continue; } if (t.includes(host)) offenders.push(f); }
check(offenders.length === 0, 'no tracked file but gameui/relay-url.js spells out ' + host + (offenders.length ? ' (found in: ' + offenders.slice(0, 10).join(', ') + ')' : ''));
process.exit(bad ? 1 : 0);
