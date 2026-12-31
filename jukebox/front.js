// G-jukebox-1: the front screen's song picker and the OPTIONS fold. Drives the existing controls (#songsel, #play flow) and changes none of the game.
const $ = (id) => document.getElementById(id);
const sel = $("songsel"), pick = $("pickbtn"), pack = $("songpick"), grid = $("songgrid");
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const LANES = ["#32d65a", "#ff4f5e", "#ffd23c", "#4f9bff", "#ff9a3c"];
function art(canvas, title) {   // code-made cover: five lane colours as a note highway, seeded by the title, so each song looks like itself
  const w = canvas.width = 420, h = canvas.height = 150, g = canvas.getContext("2d"); let r = hash(title);
  const rnd = () => (r = Math.imul(r ^ (r >>> 15), 2246822507) >>> 0, (r >>> 8) / 16777216);
  g.fillStyle = `hsl(${hash(title) % 360} 45% 9%)`; g.fillRect(0, 0, w, h);
  for (let l = 0; l < 5; l++) { const x = 40 + l * 85; g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(x - 28, 0, 56, h);
    for (let n = 0; n < 4; n++) { if (rnd() < .45) continue; const y = rnd() * (h - 30), len = 14 + rnd() * 40; g.fillStyle = LANES[l]; g.fillRect(x - 16, y, 32, 12); if (rnd() < .3) g.fillRect(x - 4, y + 12, 8, len); } }
  g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(0, h - 22, w, 3);
}
let asked = false;   // the list was opened before the songs were read
function build() {
  if (!sel.options.length) { const p = document.createElement("p"); p.className = "songwait"; p.setAttribute("role", "status"); p.textContent = $("songfail") ? "The songs did not download. Check your connection, then close this and press Try again." : "Loading the songs..."; grid.replaceChildren(p); return; }
  grid.replaceChildren(...[...sel.options].map((o) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "card"; b.dataset.id = o.value;
    const c = document.createElement("canvas"); art(c, o.text);
    const t = document.createElement("b"); t.textContent = o.text;
    b.append(c, t); b.onclick = () => { sel.value = o.value; sel.dispatchEvent(new Event("change")); close(); name(); };
    return b; }));
  mark();
}
function mark() { for (const c of grid.children) c.setAttribute("aria-current", c.dataset.id === sel.value ? "true" : "false"); }
function name() { const o = sel.selectedOptions[0]; if (o) $("pickname").textContent = o.text; mark(); }
function focusSong() { (grid.querySelector('[aria-current="true"]') || grid.querySelector("button") || $("songclose")).focus(); }
function open() { build(); asked = !sel.options.length; document.body.classList.add("songopen"); pack.hidden = false; focusSong(); }
function close() { document.body.classList.remove("songopen"); pack.hidden = true; pick.focus(); }
pick.onclick = open; $("songclose").onclick = close;
const ob = $("optbtn"); ob.onclick = () => { const on = document.body.classList.toggle("optsopen"); ob.setAttribute("aria-expanded", on); ob.textContent = on ? "Close" : "Options"; };
new MutationObserver(() => { name(); if (pack.hidden) return; build(); if (asked && sel.options.length) { asked = false; focusSong(); } }).observe(sel, { childList: true });   // opened early, the list was empty and stayed empty: it fills when the songs arrive
new MutationObserver(() => { if (!pack.hidden && !sel.options.length) build(); }).observe(document.body, { childList: true });   // the download failed (app.js puts #songfail on the page): say so here too
sel.addEventListener("change", name); name();
pack.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

// Options: the reactive accompaniment layers can be switched off (kept per browser)
{
  const b = document.getElementById("layersbtn");
  const on = () => { try { return localStorage.getItem("jb-layers") !== "off"; } catch { return true; } };
  const paint = () => { b.setAttribute("aria-pressed", String(on())); b.textContent = "Reactive music: " + (on() ? "on" : "off"); };
  if (b) { paint(); b.addEventListener("click", () => { const n = !on(); try { localStorage.setItem("jb-layers", n ? "on" : "off"); } catch { /* private mode */ } paint(); }); }
}

// Short screens show three mode plates; the others (Band party, Watch a demo) live in Options and start the same way
{
  const modes = $("modes"), pills = $("pills"), act = $("maction");
  const more = document.createElement("div"); more.className = "moreopts levels";
  const sync = () => {
    if (modes.children.length < 4) return;
    more.replaceChildren(...[...modes.children].slice(3).map((m, k) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = m.textContent;
      b.onclick = () => { m.click(); act.click(); ob.click(); };
      return b; }));
  };
  pills.prepend(more);
  new MutationObserver(sync).observe(modes, { childList: true }); sync();
}
