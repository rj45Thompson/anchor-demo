//   node jukebox/tests/results.test.mjs
import { suite } from "./harness.mjs";
import { headline } from "../js/results.js";

const t = suite("results");
const row = (name, score) => ({ name, score });
t.deep("alone", headline([row("You", 900)]), { title: "How that went", sub: "" });
t.deep("nobody", headline([]), { title: "How that went", sub: "" });
t.deep("a winner, with the margin", headline([row("Player 2", 5400), row("Player 1", 3150)]), { title: "Player 2 wins!", sub: "by 2,250 points" });
t.deep("a tie", headline([row("Player 1", 4000), row("Player 2", 4000)]), { title: "It's a tie!", sub: "4,000 each. Settle it." });
t.deep("nobody scored", headline([row("Player 1", 0), row("Player 2", 0)]), { title: "It's a tie!", sub: "Nobody scored. Again?" });
t.eq("three players: the top one wins", headline([row("Player 3", 10), row("Player 1", 5), row("Player 2", 1)]).title, "Player 3 wins!");
t.done();
