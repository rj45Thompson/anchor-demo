// The name sign over a band member is the framed plate of the other buttons, not a round pill.
import fs from "node:fs"; import assert from "node:assert/strict";
const css = fs.readFileSync(new URL("../style.css", import.meta.url), "utf8");
const rule = css.split("\n").join(" ").match(/#tags \.tag \{[^}]*\}/)[0];
assert.ok(!/999px/.test(rule), "no pill radius: " + rule);
assert.match(rule, /border-radius:\s*0/);
assert.match(rule, /border-image:\s*url\(ui\/btn\.png\)/);
assert.ok(fs.existsSync(new URL("../ui/btn.png", import.meta.url)));
const app = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
assert.ok(!/label\.style\.color = "#050816"/.test(app), "dark text would vanish on the dark plate");
console.log("tag_plate ok");
