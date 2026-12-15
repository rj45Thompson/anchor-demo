# Community Game Builder: suggestions, forks and mods

**2026-12-14 (RJ):** the game is now called Community Game Builder. The screen at the Workshop is BUILD WITH US: a SUGGEST box,
YOUR SUGGESTIONS and FORK THE GAME (UC-MOD4, UC-MOD5 below). The five built-in example mods and the MOD CHAT are no longer on the
screen (`mod_examples.js` stays for the tests and `lobby.js modOfDay`; the relay's `/make` route still exists but nothing calls it).
Saved mods, `?mod=` links and shared mods still play (UC-MOD2, UC-MOD3).

Players make mods by describing them in a text chat. Claude writes the mod, the game checks it, and it plays at once: solo, or in a
room where everyone who joins plays the same mod. Mods are first class. The MODS screen lists the built-in examples, the player's
own mods and the ones other players shared. Any mod can be shared as a link (`?mod=<id>`), and anyone who opens the link can play it.

A mod is plain JSON and never holds code. Every value is a number inside a range, a name from a closed list (hero, boss, attack,
ability) or a short text that is only displayed. A mod changes things the game already has. It cannot add art or moves.

## Use cases

### UC-MOD1: a player makes a mod by chatting
Actor: a player on the game page. Goal: play a game variant they describe in their own words.
1. On the title screen the player opens COMMUNITY BUILDER, then MOD CHAT. The chat panel opens. `mods_ui.js`
2. The player types, for example, "make a low-gravity boss rush with double minions". The page sends that text to the mod relay,
   never to Anthropic directly. `ModRelay.make`
3. The relay checks the page's origin, the request's size and the caps. A request over a cap gets a sentence that names the cap.
   `mods-relay/src/rules.js readMake, decide`
4. The relay sends Claude the request, the mod schema and the catalogue of heroes, abilities, bosses and attacks. Claude replies with
   one mod. `rules.buildSystem, firstTurn`
5. The relay checks the mod with the game's own `validateMod`. If the mod fails, Claude gets one more try with the exact reasons. If
   the second try also fails, the player sees every reason. `rules.readModReply, repairTurn`
6. The page checks the mod again and shows a summary of what changes, with PLAY SOLO, PLAY IN A ROOM and SAVE buttons. Typing more
   changes the same mod. `validateMod, summarizeMod`
7. PLAY starts the fight with the mod applied. The page and the room server both run the same mod. `applyMod`

Alternates: the page has no relay address, or the relay has no key: "the mod builder is not switched on yet" (built-in and saved
mods still play). Claude declines; Anthropic is down; the credit has run out (Anthropic's own words are shown). The mod still fails
after the repair try: it is refused with its reasons and never patched.

### UC-MOD2: a player shares a mod
1. The player selects one of their mods (or a built-in one) and presses SHARE. The relay checks the mod and stores it under an
   8-character id. The page copies the link `?mod=<id>`. `POST /share`
2. The SHARED BY PLAYERS list shows the 30 newest mods, with a "showing 30 of N" note when there are more. `GET /mods`

### UC-MOD3: a player plays a shared mod
1. The player opens a `?mod=<id>` link, or picks a mod under SHARED BY PLAYERS. The page fetches the mod, checks it and shows it.
   If the mod is missing or fails this version's checks, the page says so.
2. PLAY SOLO, or PLAY IN A ROOM: the room server checks the mod again, applies it before anyone joins and passes it to every player
   who joins. A public (Quick Play) room never runs a mod.

### UC-MOD4: a player suggests a change
Actor: a player on the game page. Goal: get their idea into the game and hear when it is live.
1. The player opens BUILD WITH US (the Workshop in the hub, or the BUILD WITH US button). The SUGGEST box opens with 4 example ideas.
2. The player writes an idea in plain words (an example fills the box), adds a name for the credits if they like, and presses SEND.
3. The relay checks the text (`suggest.js readSuggest`): 8-500 characters, no links, no code or markup characters, no control
   characters; a name of at most 24 plain characters. Caps: 1 a minute and 3 a day per player, 200 a day for the site.
4. The relay stores it with a ticket number. With a Claude key, the cheaper model screens it (`TRIAGE_MODEL`, no tools, the text
   inside `<suggestion>` tags as data, a strict JSON reply; anything else counts as keep). Junk is marked `dropped` and goes nowhere.
   With no key, every suggestion that passed step 3 is kept (RJ 2026-12-14).
5. A kept suggestion is posted in RJ's private Discord channel #review (the BossRipperPro server), with no pings, the text in a code block, and
   APPROVE / DECLINE / LIVE links signed with `ADMIN_KEY`. A link opens a page with one button; only the button changes anything.
6. The player sees "THANKS! TICKET #N" and the ticket under YOUR SUGGESTIONS (kept in this browser).
7. The team builds it. RJ presses LIVE: the ticket is marked live and a post goes in the public #deployments channel.
8. The next time the player loads the game or opens the screen, a banner says "Your suggestion #N is LIVE in the game!" (once).

Building an approved idea is still done by RJ or a Claude Code session. Nothing builds or ships a suggestion by itself.

### UC-MOD5: a player forks the game
1. The player picks FORK THE GAME. The screen says what a fork is, gives the three steps (fork on GitHub, turn on Pages, the address
   of their copy) and says that online rooms and the suggestion box belong to the main game.
2. FORK ON GITHUB opens `https://github.com/rj45Thompson/anchor-demo/fork`.

## What a mod can change (the schema is `SCHEMA` in `mods.js`)

| Section | Fields |
|---|---|
| `rules` | gravity, heroDamage, bossDamage, bossHp, bossSpeed, heroHp, heroSpeed, cooldowns, manaRegen, gold (multipliers); timeLimit (s), startLevel, startGold, bossRush, cpuAllies |
| `heroes[]` | `hero` (which one), name, tip, hp/damage/heal/speed multipliers, `abilities[]`: per button `slot` 0-2, `from` any hero's ability (`"Frost.1"`), name, cd |
| `bosses[]` | `boss` (which body), name, tip, stars, hp/speed multipliers, `attacks` (any boss's attacks), `supers`, laser colour, `platforms` (own stage) |
| `minions` | `count` (wave multiplier, 0 = none), grunt and shield stats |
| `text` | intro (the line under the boss's name), win, lose |

`validateMod` refuses unknown fields (including `__proto__`), values outside their range, names the game does not have, markup
characters in text, and mods larger than 16,000 characters. It reports every reason it finds. It never clamps a value or drops a
field.

## Files

- `mods.js`: the schema, `validateMod`, `summarizeMod`, `compileMod`, `applyMod`. Used by the page, the room server and the relay.
- `sim.js`: reads `S.mod` (gravity, damage, health, speed, cooldowns, mana, gold, time limit, boss rush, minions, platforms,
  hero kits, boss definitions). With no mod loaded it behaves exactly as before.
- `mod_examples.js`: the 5 built-in mods. `mods_ui.js`: the MODS screen and the MOD CHAT. `view.js`: draws a mod's stage.
- `server/worker.js`: the room runs a creator's mod (`hello.mod`) and passes it to joiners (`welcome.mod`).
- `mods-relay/`: the Cloudflare Worker that holds the Claude key and the shared mods (one Durable Object, SQLite).

## Tests

    node void-titan/mods.test.mjs                 # the format, every rule measured against the normal game, 108 boss x attack mixes, the examples played
    node void-titan/server/room_mods.test.mjs     # the room server checks, applies and hands on the mod
    node void-titan/sim.test.mjs                  # (and the other *.test.mjs) the normal game is unchanged
    cd void-titan/mods-relay && npm install
    node --test test/rules.test.mjs               # every relay rule, no network
    node test/e2e.mjs                             # the real worker under wrangler dev against a stand-in Claude API (14 checks)
    node test/mods_lab.mjs                        # the game + relay + stand-in, for a browser: http://127.0.0.1:8840/?relay=http://127.0.0.1:8831
    node --test test/suggest.test.mjs             # the SUGGEST rules: the text checks, the screen's reply, the signed links, the Discord posts
    py test/suggest_walk.py                       # with the lab running: BUILD WITH US in headless Chromium (suggest, ticket, live banner, fork)

The stand-in plays Claude for the tests. No test calls Anthropic, and no test needs a key.

## Switching it on (RJ)

The relay is written and tested locally. It has not been deployed and no key has been created. To switch it on:

1. `cd void-titan/mods-relay` then `npm install`.
2. `npx wrangler whoami` should show the Cloudflare account the other relays use (`tami-play.workers.dev`). If it does not, run
   `npx wrangler login`.
3. `npx wrangler deploy`. This creates the Worker `brp-mods-relay` and its Durable Object. Note the URL it prints, for example
   `https://brp-mods-relay.tami-play.workers.dev`.
4. `npx wrangler secret put ANTHROPIC_API_KEY` and paste the key when asked. It must be a **Secret**: a plain dashboard variable was
   dropped by deploys on the House of Cars relay.
5. `npx wrangler secret list` must show `ANTHROPIC_API_KEY`. Check this again before every later deploy.
6. Open `<url>/health`. It should answer `{"ok":true,"ready":true,"model":"claude-opus-5-5"}`.
7. In `void-titan/index.html`, set `<meta name="mods-relay" content="<url>">`.
8. Redeploy the room server so rooms can run mods: `cd void-titan/server` then `npx wrangler deploy`. Until this is done, PLAY IN A
   ROOM refuses with "this game server does not run mods yet". It is not played as the normal game under the mod's name.
9. Merge the `mods` branch and publish the page.

The allowed page origins are in `wrangler.jsonc` `ALLOWED_ORIGINS` (the live site plus local :8840). Add any other address the game
is served from.

### Spend
- Model: `claude-opus-5-5` (the `MODEL` var), effort `medium`, server-side refusal fallbacks on (`fallbacks: "default"`).
  Changing the model is RJ's call.
- Caps, per player per UTC day (a player is a salted hash of their IP; the IP is not stored): 3 mods a minute and 20 a day. The
  whole site is capped at 300 mods a day. Sharing is capped separately (3 a minute, 20 a day per player, 500 a day for the site).
  Change these in `wrangler.jsonc` and redeploy.
- One mod costs one Claude call, or two when the first mod fails the checks. The system prompt is 16,063 characters and is cached.
  The real cost per mod has not been measured yet. Each call logs its token counts (`in`, `cache_read`, `cache_write`, `out`), so
  `npx wrangler tail brp-mods-relay` shows them from the first real call.

### Switching on the suggestion box (RJ)
1. (Done 2026-12-14 in the BossRipperPro server.) Make a private #review channel. In #review and in #deployments: Edit Channel > Integrations > Webhooks > New Webhook
   > Copy Webhook URL.
2. In `void-titan/mods-relay`: `npx wrangler secret put REVIEW_WEBHOOK` (the #review URL), `npx wrangler secret put DEPLOY_WEBHOOK`
   (the #deployments URL), `npx wrangler secret put ADMIN_KEY` (any long random text; it signs the review links).
3. `npx wrangler deploy`, then `<url>/health` should say `"review":true,"deploy":true`.
4. The Claude key (`ANTHROPIC_API_KEY`) is optional here: without it every suggestion comes to #review unscreened.

## Open decisions (RJ)
- **The game's name.** Decided 2026-12-14: Community Game Builder (title card, tab, menus, story.json). Code comments still say BossRipperPro.
- **Shared mods are not moderated.** Their text is limited to plain characters and shown escaped, but a player can still write a rude
  name. There is no takedown route yet.
- **The hero select screen shows each hero's normal name and kit.** A mod's renamed heroes appear in the fight, the HUD and the
  buttons, and in the MODS screen summary.
- **Boss captions** come from `story.json` and are not changed by a mod. Only the rise line (`text.intro`) and the win and lose
  lines are.

## The updates loop (RJ 2026-12-14: "Notify discord of updates on a loop")
Every 30 minutes the relay's cron trigger reads the newest `void-titan/` commits on GitHub and posts the real changes to Discord
#deployments (DEPLOY_WEBHOOK) as one "New in Community Game Builder" message with the play link. `loop:` bookkeeping, merges and
commits under 5 minutes old (Pages may not have them yet) are left out; the first run only remembers where to start.
Switched by the `UPDATES_POST` var in wrangler.jsonc ("on" / "off") and a deploy. Code: `mods-relay/src/updates.js`;
tests: `node --test test/updates.test.mjs`; try it locally with `npx wrangler dev --test-scheduled` and `/__scheduled`.
