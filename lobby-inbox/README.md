# lobby-inbox

The arcade greeter's message box: one small Cloudflare Worker, one KV list.

- `POST /msg {text, name?, website?}` from the arcade page only (Origin check). The text is cleaned (rules.js), kept 30 days, and read later by a person.
- Nothing a visitor writes is run, posted or followed. No IP address or email is stored; the caps count a visitor by a hash with a salt that is thrown away after two days.
- Limits: 4 to 300 characters, 1 a minute and 5 a day per visitor, 100 a day for the whole site. Links, emails and phone numbers are refused. `website` is a honeypot.
- It is separate from the Community Game Builder relay (`void-titan/mods-relay`) on purpose: that one talks to Claude and Discord, this one does neither.

Test: `node lobby-inbox/test/inbox.test.mjs`. Deploy (the Cloudflare login on the PC): `wrangler deploy` in this folder.
Read the inbox: `node C:/Users/r_jay/.claude/games-polish/lobby-inbox.mjs` (read only; `--all`, `--peek`).
