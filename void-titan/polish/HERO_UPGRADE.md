# Hero upgrade recipe (UC-SBF10): heroes that match the bosses

RJ 2026-12-09: *"I don't think I like the user characters very much. They don't match how good the boss is."*
RJ 2026-12-09: *"You're welcome to use Meshy as much as you want."* Credits are pre-approved for this work. Log what each hero cost.

## Use case UC-SBF10
Actor: a player on hero select and in a fight. Goal: every hero looks as crafted as the bosses.
1. Hero select shows the new model. Observable: the portrait is the Meshy hero, not the chibi one.
2. In a fight it idles, runs, jumps, attacks, takes hits and ragdolls. Observable: each clip plays in a screenshot sequence; no T-pose frames.
3. It holds its weapon in its hand. Observable: the weapon tip trail follows the swing.
4. Its height and footprint match the others (HERO_H). Observable: same scale in the line-up shot.
- 2a. Meshy's rig fails (twisted wrists, a fused hand, pose not A/T): reject it with a screenshot in the night report and regenerate. Never ship a broken rig.
- 3a. The model has its own weapon baked in: hide ours for that hero.

## Making one hero (the pilot will refine these steps; write what you learn back into this file)
1. **Concept**: generate in Meshy (meshy.ai workspace, RJ's signed-in Chrome, Claude in Chrome tools). Text to 3D or Text to Image, then Image to 3D.
   Prompt pattern: `<role> hero, <weapon>, stylized painted fantasy armour, ornate gold and <hero colour> trim, heroic proportions, full body, A-pose, arms away from the body, neutral face, no base, single character, game asset`.
   Match the bosses: painted PBR texture, saturated accents, readable silhouette. Use the hero's colour from ROSTER (sim.js) as the trim.
2. **Rig and animate in Meshy** (its auto-rig is humanoid): rig it, then add animations for idle, run, jump, a melee attack or a cast/shoot to suit the role, and a hit reaction. Death is our ragdoll, so no death clip is needed.
3. **Download** the GLB(s). Chrome refuses a second automatic download in one tab: open a fresh tab per file, or hook `URL.createObjectURL` to capture the blob and save it through an anchor click (this is how the boss models were fetched).
   If Meshy gives one GLB per animation, merge the clips onto one skeleton with a small @gltf-transform/core script (same skeleton, copy the animation channels), and keep that script in polish/tools/.
4. **Pack**: ≤ 25k triangles, textures 1024 px, meshopt (`npx @gltf-transform/cli@4 optimize in.glb out.glb --compress meshopt --texture-size 1024`), under 3 MB (check.py payload). Recompute normals if any are zero (decimation left zero-length normals in the boss models once; that turned the whole screen black).
5. **Integrate**: the hero code in view.js assumes Quaternius bone and clip names. The pilot adds a per-model mapping (a `HeroArt` entry: file, bone names for the ragdoll and weapon hands, clip names per action, forward axis, scale) so a Meshy hero and a Quaternius hero both work. Keep the old file as `heroes/<name>.quaternius.glb` until RJ approves.
6. **Verify**: check.py all PASS; a line-up screenshot (old next to new); a 6-frame sequence of idle, run, attack, hit and ragdoll; Read every image yourself before writing the report.

## Faster route, needs RJ
The Meshy tools in this app (meshy_text_to_3d, meshy_rig, meshy_animate, meshy_download_model) would make this reliable and unattended, but they need a `MESHY_API_KEY`. Creating a key is RJ's to do; if one appears in the environment, prefer it over the browser.
