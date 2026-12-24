"""Write void-titan/credits.json, the data behind the title screen's CREDITS card.

    py void-titan/polish/tools/build_credits.py

Every name is READ from where the project recorded it (the source is named per entry):
  heroes   view.js HERO_ART comments, polish/hero_queue.json, NIGHT_2026-12-09.md (hero-upgrade entries)
  bosses   index.html title card ("Boss model by zdenekzak04"), commit eed8611 (five CC0 Meshy community bosses)
  shop     NIGHT_2026-12-09.md 23:20 (armory by bitstyler, keeper "Dieselpunk Workshop Robot" by MintFern)
  sound    sfx/SOURCES.md (the publisher of every pack a game sound was cut from, and Kenney's CC0 cards and chips)
  fonts    ui/fonts/LICENSE.txt
An author the project never recorded is written as null with the reason, and the card says "Meshy community"; nothing is filled in.
"""
import json, re
from pathlib import Path

GAME = Path(__file__).resolve().parents[2]
NOT_RECORDED = "author not recorded when the model was taken (CC0, Meshy community)"

HEROES = [  # hero, model title, author (None = not recorded), where the name was read
    ("Blade", "Fantasy Warrior Knight", "chris.velevski", "view.js HERO_ART"),
    ("Aegis", "white sun knight", "rashil0422", "view.js HERO_ART"),
    ("Frost", "Frost Mage", "adriano.henriquegt", "view.js HERO_ART"),
    ("Ember", "stylized fire sorceress", "xvjtbknxgzurrofefz", "view.js HERO_ART"),
    ("Zen", "Flowing Sunset Shaolin Monk", None, "view.js HERO_ART, NIGHT 20:52"),
    ("Hawk", "Elves Archer", "Nilux", "view.js HERO_ART"),
    ("Titan", "Dwarf Hammer Warrior", None, "view.js HERO_ART, NIGHT 21:22"),
    ("Storm", "Shaolin man", None, "view.js HERO_ART, NIGHT 21:40"),
    ("Volt", "Dark Hooded Assassin Figure", None, "view.js HERO_ART, NIGHT 21:55"),
    ("Kage", "Female Assassin in Dark Armor", None, "view.js HERO_ART, NIGHT 22:05"),
    ("Valor", "Paladin Male", "hollowthicket227", "view.js HERO_ART"),
    ("Rage", "Full-body Viking warrior", "frandproductions", "hero_queue.json"),
    ("Echo", "Medieval Bard Playing Lute", "Drift Studio 63", "hero_queue.json"),
    ("Thorn", "Forest Druid", "DNAres", "hero_queue.json"),
    ("Rivet", "Veteran Steambound Engineer", "gilded.cobble601", "hero_queue.json"),
    ("Brew", "The Emerald Alchemist", "Reid Ines", "hero_queue.json"),
    ("Star", "Astral Starbound Sorcerer", "Nolan Lennox", "hero_queue.json"),
    ("Tempo", "Bog vremeni Khronos", "tambriataydem914", "hero_queue.json"),
    ("Lumen", "Emberstaff Luminarch", "Furio", "hero_queue.json"),
]
BOSSES = [
    ("Cosmic Champion", None, "commit eed8611"), ("Celestial Knight", None, "commit eed8611"), ("Gilded Seraph", None, "commit eed8611"),
    ("Void Sovereign", None, "commit eed8611"), ("Vharaxis the World Eater", None, "commit eed8611"), ("Void Colossus", "zdenekzak04", "index.html title card"),
]


def sound_publishers():
    s = (GAME / "sfx/SOURCES.md").read_text(encoding="utf8")
    packs = sorted(set(m.group(1).strip() for m in re.finditer(r"Part \dof8/([^/|]+)/", s)))
    pubs = {}
    for p in packs:   # "<publisher> - <pack>" (one folder spells it "BlueZone -Ultimate ...", Sound Spark uses an en dash)
        name, pack = (re.split(r"\s+[-–]\s*", p, maxsplit=1) + [""])[:2]
        if not pack:
            raise SystemExit("cannot split publisher from pack: " + p)
        pubs.setdefault(name.strip(), []).append(pack.strip())
    if not pubs:
        raise SystemExit("no Sonniss packs read from sfx/SOURCES.md")
    return [{"publisher": k, "packs": sorted(v)} for k, v in sorted(pubs.items(), key=lambda kv: kv[0].lower())]


def main():
    lic = (GAME / "ui/fonts/LICENSE.txt").read_text(encoding="utf8")
    for f in ("Cinzel (Natanael Gama)", "Chakra Petch (Cadson Demak)"):
        if f not in lic:
            raise SystemExit("font credit not in ui/fonts/LICENSE.txt: " + f)
    doc = {
        "_about": "Built by polish/tools/build_credits.py from the project's own records; null author = " + NOT_RECORDED,
        "heroes": [{"hero": h, "model": m, "author": a, "licence": "CC0", "via": "Meshy community", "read": r, **({} if a else {"why": NOT_RECORDED})} for h, m, a, r in HEROES]
                  + [{"hero": "Shade", "model": "generated for this game with Tripo and rigged there", "author": None, "licence": None, "via": None, "read": "view.js HERO_ART, rj-tripo-5-heroes", "why": "no third-party model"}]   # rj-tripo-5-heroes
                  + [{"hero": h, "model": "drawn by the game (stickman)", "author": None, "licence": None, "via": None, "read": "view.js stickmen", "why": "no model"} for h in ("Doodle", "Sketch")],
        "bosses": [{"boss": b, "author": a, "licence": "CC0", "via": "Meshy community", "read": r, **({} if a else {"why": NOT_RECORDED})} for b, a, r in BOSSES],
        "shop": [{"what": "Weapon shop (cutaway bullet armory)", "author": "bitstyler", "licence": "CC0", "via": "Meshy community", "read": "NIGHT 23:20"},
                 {"what": "Shopkeeper: Dieselpunk Workshop Robot", "author": "MintFern", "licence": "CC0", "via": "Meshy community", "read": "NIGHT 23:20"}],
        # Boss Ripper's town (2026-12-13): CC0 community buildings, as read on each model's page
        "town": [{"what": w, "author": a, "licence": "CC0", "via": "Meshy community", "read": "2026-12-13", **({} if a else {"why": NOT_RECORDED})} for w, a in
                 [("Stylized Red Brick Schoolhouse", "rusty_magpie53"), ("Stylized Fantasy Potion Shop", "Esme Ferris"), ("Simple Fantasy Tavern with Two Stories", "wired_lynx327"),
                  ("Modern Medieval City", "UmberFern"), ("Stylized Fantasy Medieval Inn", "Marble & Co"), ("Crystal banner gateway", None)]],
        # UC-SBF31: the minions are the game's own geometry (Meshy was planned, 0 credits spent: the session had no Meshy key)
        "minions": [{"what": k, "model": "drawn by the game (armoured parts on the ragdoll skeleton)", "author": None, "licence": None, "via": None, "read": "minions.js KINDS", "why": "no model file"} for k in ("Brood grunt", "Brood shield-bearer")],
        "animation": "Rigging and animation clips: Meshy (Meshy's own Animate clips and its public animation clip library), retargeted in the game.",
        "uiArt": "Menu frames: generated for this game with Meshy text-to-image.",
        # UC-SBF32 4/6: read from the h-shops3d headers (diorama3d.js: "this account's own generations, text -> concept image -> image-to-3D -> remesh 30k;
        # the character rigged Humanoid"; bets3d.js, hall3d.js, trainer3d.js name the files)
        "dioramas": "The Pit's betting booth, the game hall and its bookie, the training yard and its coach: generated for this game with Meshy (concept image, image-to-3D, remeshed; the bookie and the coach rigged).",
        "sound": {"bundle": "Sonniss #GameAudioGDC 2019 Game Audio Bundle", "licence": "royalty-free, no attribution required (credited anyway)", "publishers": sound_publishers(),
                  "also": [{"author": "Kenney", "what": "Casino Audio (cards and chips)", "licence": "CC0"}, {"author": "Wikimedia Commons", "what": "Clapping hurray (the crowd in the Pit)", "licence": "public domain"}, {"author": "Ragnar Random", "what": "Boss music: Rock City Ransom, Hammer of the Berserker, Poison the Sultan with Saltpeter, Artificial Devil", "licence": "CC0"}, {"author": "vitalezzz", "what": "Boss music: Steel Commander", "licence": "CC0"}, {"author": "Emma_MA", "what": "Boss music: Megasong", "licence": "CC0"}]},
        "vfx": [{"publisher": "Hovl Studio", "packs": ["AAA Projectiles Vol 1", "3D Lasers Pack", "AOE Magic spells Vol.1", "Magic circles", "RPG VFX Bundle"]},
                {"publisher": "Piloto Studio", "packs": ["Elemental VFX Mega Bundle"]},
                {"publisher": "Vefects", "packs": ["Pixel Craft VFX URP"]}],
        "fonts": [{"font": "Cinzel", "author": "Natanael Gama", "licence": "SIL Open Font License 1.1"},
                  {"font": "Chakra Petch", "author": "Cadson Demak", "licence": "SIL Open Font License 1.1"}],
        "code": [{"what": "three.js", "licence": "MIT"}],
    }
    out = GAME / "credits.json"
    out.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf8")
    miss = [h["hero"] for h in doc["heroes"] if not h["author"] and h["via"]] + [b["boss"] for b in doc["bosses"] if not b["author"]]
    print(out, "heroes", len(doc["heroes"]), "bosses", len(doc["bosses"]), "sound publishers", len(doc["sound"]["publishers"]))
    print("authors NOT recorded:", ", ".join(miss) or "none")


if __name__ == "__main__":
    main()
