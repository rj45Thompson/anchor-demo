/* updates.js - the "what's new" loop (RJ 2026-12-14: "Notify discord of updates on a loop").
 *
 * Every 30 minutes (wrangler.jsonc triggers.crons) the relay reads the game folder's newest commits on GitHub and posts the
 * real changes to Discord #deployments (the DEPLOY_WEBHOOK secret), one message per run, nothing when nothing changed.
 * The work loop's own bookkeeping ("loop: ...") and merges are not changes a player sees, so they are left out.
 * Off until UPDATES_POST is "on": RJ sees the exact post before anything goes out.
 * Pure functions here, no network: node --test test/updates.test.mjs
 */
export const REPO = 'rj45Thompson/anchor-demo';
export const PATH = 'void-titan';
export const PLAY = 'https://rj45thompson.github.io/anchor-demo/void-titan/';
export const SETTLE_MS = 5 * 60 * 1000;   // a commit younger than this may not be on GitHub Pages yet: wait for the next run
export const SHOW = 8;                    // lines in one post; the rest are counted

export const commitsUrl = () => 'https://api.github.com/repos/' + REPO + '/commits?sha=main&path=' + PATH + '&per_page=30';

/* a commit's subject, as a player reads it: "slug: sentence" -> "Sentence" */
export function lineOf(message) {
  let s = String(message || '').split('\n')[0].trim();
  const m = s.match(/^[a-z0-9][a-z0-9-]{1,40}:\s+(.+)$/);
  if (m) s = m[1];
  s = s.replace(/[@`*_~|<>\\]/g, '').replace(/\s+/g, ' ').trim();
  if (s.length > 140) s = s.slice(0, 137).trimEnd() + '...';
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}

export function isPlayerChange(message) {
  const s = String(message || '').split('\n')[0].trim();
  return !!s && !/^loop:/i.test(s) && !/^merge\b/i.test(s) && !/^wip\b/i.test(s);
}

/* commits: GitHub's list, newest first. last: the sha posted up to, or '' on the very first run.
   -> {head, post: [lines, oldest first], more} ; head is what to remember (null = remember nothing this run) */
export function pick(commits, last, now) {
  const settled = (commits || []).filter((c) => c && c.sha && now - Date.parse(c.commit && c.commit.committer && c.commit.committer.date) >= SETTLE_MS);
  if (!settled.length) return {head: null, post: [], more: 0};
  const head = settled[0].sha;
  if (!last) return {head, post: [], more: 0};   // first run: start from here, never dump the history
  const i = settled.findIndex((c) => c.sha === last);
  const fresh = (i < 0 ? settled : settled.slice(0, i)).filter((c) => isPlayerChange(c.commit.message)).reverse();
  const lines = [...new Set(fresh.map((c) => lineOf(c.commit.message)).filter(Boolean))];
  return {head, post: lines.slice(-SHOW), more: Math.max(0, lines.length - SHOW)};
}

export function message(lines, more) {
  const body = lines.map((l) => '- ' + l).join('\n') + (more ? '\n- and ' + more + ' more' : '');
  return {
    username: 'Community Game Builder',
    content: ('**New in Community Game Builder**\n' + body + '\nPlay it: <' + PLAY + '>').slice(0, 1990),
    allowed_mentions: {parse: []},
  };
}
