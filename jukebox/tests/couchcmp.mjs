// The couch run on the old build (ROOT=OLD) and the new one in the same turn: prints both counts of TV frames over 50 ms from the first
// note on and the longest, and fails when the new build is worse than the old one by more than 20 %. (The couch's own checks run in the
// new build's run; its exit code counts too.)   node jukebox/tests/couchcmp.mjs <old-checkout-root> [seconds]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const here = dirname(fileURLToPath(import.meta.url)), old = process.argv[2], secs = process.argv[3] || "30";
if (!old) { console.error("usage: node couchcmp.mjs <old-checkout-root> [seconds]"); process.exit(2); }
const go = (label, root) => {
  const r = spawnSync(process.execPath, [join(here, "couch.browser.mjs"), secs], { env: { ...process.env, ...(root ? { ROOT: root } : {}) }, encoding: "utf8", maxBuffer: 1 << 26 });
  const out = (r.stdout || "") + (r.stderr || ""), m = /COUCHSTAT over50=(\d+) max=(\d+) fps=([\d.]+)/.exec(out);
  console.log(`--- couch ${label}: ${m ? `${m[1]} frames over 50 ms from the first note, longest ${m[2]} ms, fps ${m[3]}` : "no COUCHSTAT line"}; ${out.split("\n").filter((l) => /^couch: \d+ checks/.test(l)).join("") || "no summary"}`);
  if (label === "NEW") console.log(out.split("\n").filter((l) => /^FAIL/.test(l)).join("\n"));
  return { over: m ? +m[1] : NaN, max: m ? +m[2] : NaN, code: r.status };
};
const o = go("OLD main", old), n = go("NEW", null);
const worse = (a, b) => !(a <= b * 1.2);
const bad = [];
if (!(n.over >= 0) || !(o.over >= 0)) bad.push("no stat line");
if (worse(n.over, o.over)) bad.push(`frames over 50 ms: ${n.over} vs ${o.over} (more than 20 % worse)`);
if (worse(n.max, o.max)) bad.push(`longest frame: ${n.max} vs ${o.max} ms (more than 20 % worse)`);
console.log(bad.length ? `FAIL couch compare: ${bad.join("; ")}` : `ok   couch compare: new ${n.over} / ${n.max} ms, old ${o.over} / ${o.max} ms`);
process.exit(bad.length || n.code ? 1 : 0);
