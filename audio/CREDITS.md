# Sound licences on this site

This repository is public, so anything committed is also handed to anyone who clones it. The rule:

| Source | May a clip ship here? | Terms |
|---|---|---|
| Sonniss #GameAudioGDC 2019 bundle | Yes, as clips cut and processed for a game | Bundle licence: royalty-free, commercial games allowed, no attribution required. Not to be sold as is. Never commit the raw files or collect clips into a sound library. |
| Kenney audio packs | Yes | CC0 1.0 (each pack's License.txt). Credit optional. |
| Other CC0 / public domain | Yes, once the source page says CC0 | Note the page in the game's credits. |
| CC BY | Yes, with the author credited in the game's credits | Keep title, author, link, licence. |
| CC BY-NC, "free for personal use", unknown | No | |
| Unity Asset Store, Unreal Marketplace, anything out of another game | No | Those licences do not allow putting the files in a public repository. |
| Paid sound libraries (A Sound Effect, Boom, Artlist and similar) | Not until the licence has been read for this case | Most allow use inside a shipped game but forbid making the files downloadable, which a public repo does. |

Each game lists the source of every clip it ships in `<game>/sfx/CREDITS.md`, written by `audio/tools/make_sfx.py`.
This folder holds code only; no clips.
