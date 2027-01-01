import { execSync } from 'node:child_process';
const dir = process.argv[2] || import.meta.dirname + '/..', N = +process.argv[3] || 100, res = {}; let empty = 0, why = '';
for (const back of [0, 1]) { const first = {}; const seen = {};
  for (let n = 1; n <= N; n++) {
    let out = '', broke = false; try { out = execSync(`node ${import.meta.dirname}/story_hb.mjs ${dir} ${process.env.TEMP || '.'}/hb${back} ${n}`, {env: {...process.env, BACK: back ? '1' : ''}, encoding: 'utf8'}); } catch (e) { out = e.stdout || ''; broke = true; why ||= String(e.stderr || e.message).split('\n').find((l) => /Error/.test(l)) || e.message; }
    const got = {};
    for (const l of out.split('\n')) { const m = l.match(/^\s+(spin|yards|market|ledger|tower)\s+(cleared|lost)/); if (m && !got[m[1]]) { got[m[1]] = m[2]; } }
    if (broke || !Object.keys(got).length) empty++;
    for (const [a, r] of Object.entries(got)) { first[a] = first[a] || {c: 0, n: 0}; first[a].n++; if (r === 'cleared') first[a].c++; }
  }
  res[back ? 'steps back' : 'pushes'] = first;
}
for (const [k, v] of Object.entries(res)) console.log(k.padEnd(11), Object.entries(v).map(([a, x]) => `${a} ${x.c}/${x.n}`).join('  '));
console.log(empty ? `FAIL ${empty} of ${2 * N} runs broke off or played no street: ${why}` : `ok   all ${2 * N} runs played`); process.exit(empty ? 1 : 0);
