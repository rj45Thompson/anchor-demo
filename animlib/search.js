// One search for the page and the command line. rows: { name, words: [...], kind, ... }. The name counts most, then the words, then near words.
const SAME = {
  punch: ['punch', 'jab', 'cross', 'uppercut', 'hook', 'backfist'], hit: ['hit', 'hurt', 'reaction'], hurt: ['hurt', 'hit', 'wounded'], knockdown: ['fall', 'knocked', 'thrown', 'death'],
  ko: ['fall', 'death', 'knocked'], die: ['death', 'fall'], dead: ['death'], death: ['death', 'fall'], dodge: ['slip', 'duck', 'roll'], slip: ['dodge'], evade: ['dodge', 'slip', 'duck', 'roll'], parry: ['block'], guard: ['block', 'stance'],
  strafe: ['side'], sidestep: ['side'], backpedal: ['backwards', 'retreat'], jog: ['run'], sprint: ['run'], gun: ['pistol', 'rifle'], shoot: ['fire', 'gun'], slash: ['sword'], fall: ['knocked', 'thrown', 'death'],
  throw: ['pitch', 'overhand'], grab: ['pick', 'reach'], carry: ['box'], sneak: ['creep', 'crouch'], spin: ['spinning'], win: ['victory', 'cheer'], celebrate: ['victory', 'cheer'],
  magic: ['spell', 'cast'], stop: ['stand'], start: ['stand'], limp: ['drag', 'wounded'], talk: ['talking'], idle: ['stand', 'guard'],
};
const DROP = new Set(['a', 'an', 'the', 'to', 'of', 'and', 'with', 'move', 'animation', 'clip', 'anim', 'from']);
const stem = (w) => w.length > 4 ? w.replace(/(ing|es|s)$/, '') : w;
export function search(rows, text) {
  const asked = String(text || '').toLowerCase().replace(/get(ting|s)?[ -]?ups?\b/g, 'getup').replace(/knock(ed|s)?[ -]?(down|out)s?/g, 'knockdown').split(/[^a-z0-9]+/).filter((w) => w && !DROP.has(w));
  if (!asked.length) return rows.slice();
  const out = [];
  for (const r of rows) {
    const name = r.name.toLowerCase().split(/[^a-z0-9]+/), words = r.words;
    let s = 0, all = 0;
    for (const w of asked) {
      const q = stem(w), near = SAME[w] || SAME[q] || [], is = (n) => n === w || stem(n) === q, starts = (n) => q.length > 2 && n.startsWith(q);
      const hit = name.some(is) ? 6 : words.some(is) ? 4 : near.some((x) => name.includes(x)) ? 3 : near.some((x) => words.includes(x)) ? 2 : name.some(starts) || words.some(starts) ? 2 : 0;
      if (hit) all++;
      s += hit;
    }
    if (all < asked.length - (asked.length > 2 ? 1 : 0)) continue;
    if (r.cut) s += 1.5;
    if (r.ship === 'web') s += 0.5;
    out.push([s - Math.min(r.seconds || 3, 30) * 0.01, r]);
  }
  return out.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}
