// The index must match the code: a shared module that nobody can find gets written a second time.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { page, build, NEEDS } from './index.mjs';
// line counts and users move with every game push; what a module is and exports may not go stale
const core = (t) => t.replace(/\r/g, '').split('\n').filter((l) => /^\| `/.test(l)).map((l) => l.split('|').slice(1, 4).join('|'));
test('core/INDEX.md is up to date (run: node core/tools/index.mjs)', () => assert.deepEqual(core(fs.readFileSync(new URL('../INDEX.md', import.meta.url), 'utf8')), core(page())));
const { rows, mods } = build();
test('every module named in "I need" exists', () => { for (const [n, t] of NEEDS) for (const m of t.split(', ')) assert.ok(mods.includes(m), `${m} (${n})`); });
test('every shared module says in its first comment what it does', () => assert.deepEqual(Object.values(rows).flat().filter((r) => r.what.length < 15).map((r) => r.m), []));
