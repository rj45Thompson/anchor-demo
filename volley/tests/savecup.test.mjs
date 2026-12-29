// With site storage blocked or full, saveCup must not throw (it ended the frame loop on a cup win and skipped the menu step).
import fs from "node:fs"; import assert from "node:assert/strict";
const src = fs.readFileSync(new URL("../main.js", import.meta.url), "utf8");
const line = src.split("\n").find((l) => l.startsWith("function saveCup"));
assert.ok(line, "saveCup is there");
const make = (ls) => new Function("localStorage", `let cup = null; ${line}; return { saveCup, get cup() { return cup; } };`)(ls);
const blocked = { setItem() { throw new DOMException("full", "QuotaExceededError"); }, removeItem() { throw new Error("blocked"); } };
const a = make(blocked);
a.saveCup({ team: 2, round: 1 });
assert.deepEqual(a.cup, { team: 2, round: 1 }, "kept in memory");
a.saveCup(null); assert.equal(a.cup, null);
const mem = {}; const b = make({ setItem: (k, v) => (mem[k] = v), removeItem: (k) => delete mem[k] });
b.saveCup({ team: 1, round: 0 }); assert.equal(mem["slam.cup"], '{"team":1,"round":0}'); b.saveCup(null); assert.equal(mem["slam.cup"], undefined);
console.log("savecup ok");
