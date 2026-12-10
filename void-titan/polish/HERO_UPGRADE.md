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

## PROVEN RECIPE (2026-12-09, Blade) - do exactly this
1. meshy.ai/discover -> community search (magnifier) e.g. "fantasy knight hero"; open a post; it must say **CC0** next to the model name. Prefer a character standing roughly in A/T pose, whole body visible.
2. In the post's bottom toolbar click **Rig**. Meshy copies it into the workspace. If it says the polycount is over 300K, the Remesh panel opens: Fixed, **30K**, Triangle -> Confirm (0 credits). Select the new 30,000-face result in the right column.
3. Left sidebar **Animate** -> **Rig** button -> Humanoid -> Confirm (the page freezes ~20 s while it rigs; screenshots time out, just wait).
4. Search motions and add them. In the page, a helper adds by exact name (hover-only "+ Add" button):
   `window.__addMotion=async(name)=>{const el=[...document.querySelectorAll('div,span,p')].find(e=>e.childElementCount===0&&e.textContent.trim()===name);let card=el;for(let i=0;i<6&&card;i++){if(card.querySelector&&card.querySelector('img,canvas,video'))break;card=card.parentElement}card.scrollIntoView({block:'center'});for(const t of ['pointerover','pointerenter','mouseover','mouseenter','mousemove'])card.dispatchEvent(new MouseEvent(t,{bubbles:true}));await new Promise(r=>setTimeout(r,400));const b=[...card.querySelectorAll('button,div,span')].find(x=>/^\+?\s*Add$/.test(x.textContent.trim()));b.click();return 'added '+name}`
   Type the search in the box at the top of the motion panel and press Enter first. Useful names: Combat Idle, Idle, Right-hand Sword Slash, Sword Judgment, Sword Shout, Hit Reaction, Regular Jump, Jump Attack; for casters search "spell"/"cast", for archers "bow"/"archery", for brawlers "punch"/"kick". Running and Walking come with the rig.
5. Download button (green, bottom centre): Format glb, Skeleton template **Mixamo**, Animation **All Added**, Single file on -> Download. File lands in C:/Users/r_jay/Downloads as Meshy_AI_<name>_<date>_animate.glb.
6. `npx -y @gltf-transform/cli@4 optimize raw.glb heroes/<name>.meshy.glb --compress meshopt --texture-compress webp --texture-size 1024` (~1.2 MB).
7. Add a HERO_ART entry in view.js (bones: MIXAMO_BONES, ownWeapon: true if the model holds one, stripRoot: true, clips: map idle/run/jump/slash/punch/shoot/cast/hit/roll/super to the clip names `npx @gltf-transform/cli inspect` prints).
8. `py void-titan/polish/tools/shot_hero.py <Name> polish/out/<name>/new` and Read portrait, f1-f5 and down; then check.py run.

## ROUTE WHEN MESHY ANIMATE REFUSES THE RIG (2026-12-09 22:15, the last 8 heroes)
Since ~21:30 Meshy's Animate step retargets clips client-side and refuses any rig its auto-rigger made with a bone missing ("the skeletons do not both carry spine_01 / toe.L"). Do not use Animate for such a rig:
1. Remesh to 30k and Animate -> Rig -> Humanoid -> Confirm as above. Nothing else in Meshy.
2. The rigged character is the rig task's Character_output.glb. The Download button stays disabled when the preview fails, so take the URL from the page's own task list (hook window.fetch, re-select a model so the app refetches /web/v2/tasks, read armatureGlbUrl), pass it through localStorage, and fetch + save it from a FRESH tab. `pack_hero.sh <name> <exact file>`.
3. Clips come from Meshy's public library: index https://cdn.meshy.ai/meshy-ani-retarget-clips/clips-index-20261119.json, files at .../<cdn_object>. Keep only used ones in void-titan/clips/.
4. HERO_ART entry with clipFiles:{action:'<clip file without .glb>'} instead of clips; view.js retargets each onto the rig (retargetClip) and names it by the action. keepRest:[bone names without the mixamorig prefix] keeps bones at the model's rest pose (use it when a prop is skinned to both arms: lute, big gun). If the rig lacks Spine, set bones Abdomen to mixamorig:Spine1 for the ragdoll.
5. Check every clip alone before the fight shots: `py void-titan/polish/tools/pose_sheet.py <Name> polish/out/<name>/poses.png` (every action at 3 phases), look for torn props, bent staves and feet off the floor.
