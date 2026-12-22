# Publish steps (RJ approves these; everything is merged and tested on h-solo)

1. anchor-demo site: in D:/code/anchor-demo-hsolo run `git fetch origin`, merge origin/main if it moved, then
   `GIT_EXEC_PATH=/mingw64/libexec/git-core git push origin h-solo:main`
2. Doom multiplayer relay: in games/dos/relay run `npx -y wrangler@4 deploy`, set `PUBLIC_RELAY` in games/dos/netplay.js to
   `wss://classics-ipx.<account>.workers.dev`, commit, push again.
3. Space game: in D:/code/starfighter run `git push origin main` (arena worker `ember-reach-arena` is already live).
4. Wait for the GitHub Pages build, open the arcade on a phone, try Doom, Quake and the space game.
5. Discord: welcome, rules and release notes are drafted; ask the main private-project session before using Discord.
