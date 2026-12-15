"""make_duet_songs.py - writes the Duet mode's charts (songs/duet/) from the tunes below. Run it after editing a tune:

    py jukebox/tools/make_duet_songs.py

Every song here is in the public domain in the United States: words and melody were both published before 1930
(sources in each "credit").

A tune is a list of lines: (part, lyric line, "syllable:NOTE:beats ..."). A syllable ending in "-" joins the next
one; "_" holds the last syllable on another note; "-:beats" is a rest.

The charts are written in BEATS, with beat 0 at the first sung note, so fitting one to a recording only means saying
where beats fall in it. In a chart's JSON:

    "recording": {"file": "songs/duet/audio/x.mp3", "transpose": 0, "credit": "...",
                  "sync": [[0, 12.40], [24, 31.05], ...]}      // [beat, seconds into the recording]

One anchor moves the whole chart; more follow a singer who slows down. Open the game with ?tap to make them by ear.
A new run keeps each chart's "recording".
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "songs", "duet")
STEP = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    step, rest = STEP[name[0]], name[1:]
    if rest[0] in "#b":
        step += 1 if rest[0] == "#" else -1
        rest = rest[1:]
    return 12 * (int(rest) + 1) + step


def build(song):
    at, lines = 0.0, []
    for part, text, tune in song["lines"]:
        notes = []
        for token in tune.split():
            syl, name, length = token.split(":") if token.count(":") == 2 else ("-", None, token.split(":")[1])
            length = float(length)
            if name is not None:
                notes.append([round(at, 3), length, midi(name), "" if syl == "_" else syl])
            at += length
        lines.append({"part": part, "text": text, "notes": notes})
    return {"title": song["title"], "credit": song["credit"], "bpm": song["bpm"], "beats": song["beats"],
            "recording": None, "lines": lines}

# ---------- Amazing Grace: words John Newton 1779; tune "New Britain", in Southern Harmony 1835 ----------
AG1 = [
    "A-:D4:1 maz-:G4:2 ing:B4:0.5 _:G4:0.5 grace,:B4:2 how:A4:1 sweet:G4:2 the:E4:1 sound:D4:2",
    "That:D4:1 saved:G4:2 a:B4:0.5 _:G4:0.5 wretch:B4:2 like:A4:1 me!:D5:5",
    "I:B4:1 once:D5:1.5 _:B4:0.5 was:D5:0.5 _:B4:0.5 lost,:G4:2 but:D4:1 now:E4:1.5 _:G4:0.5 am:G4:0.5 _:E4:0.5 found,:D4:2",
    "Was:D4:1 blind,:G4:2 but:B4:0.5 _:G4:0.5 now:B4:2 I:A4:1 see.:G4:3",
]
AG2 = [
    "'Twas:D4:1 grace:G4:2 that:B4:0.5 _:G4:0.5 taught:B4:2 my:A4:1 heart:G4:2 to:E4:1 fear,:D4:2",
    "And:D4:1 grace:G4:2 my:B4:0.5 _:G4:0.5 fears:B4:2 re-:A4:1 lieved;:D5:5",
    "How:B4:1 pre-:D5:1.5 _:B4:0.5 cious:D5:0.5 _:B4:0.5 did:G4:2 that:D4:1 grace:E4:1.5 _:G4:0.5 ap-:G4:0.5 _:E4:0.5 pear:D4:2",
    "The:D4:1 hour:G4:2 I:B4:0.5 _:G4:0.5 first:B4:2 be-:A4:1 lieved.:G4:3",
]
amazing_grace = {
    "title": "Amazing Grace",
    "credit": "Amazing Grace: words by John Newton (1779), tune New Britain (Southern Harmony, 1835). Public domain.",
    "bpm": 88, "beats": 3,
    "lines": [
        (1, "Amazing grace, how sweet the sound", AG1[0]),
        (2, "That saved a wretch like me!", AG1[1]),
        (1, "I once was lost, but now am found,", AG1[2]),
        (2, "Was blind, but now I see.", AG1[3] + " -:2"),
        (2, "'Twas grace that taught my heart to fear,", AG2[0]),
        (1, "And grace my fears relieved;", AG2[1]),
        ("both", "How precious did that grace appear", AG2[2]),
        ("both", "The hour I first believed.", AG2[3]),
    ],
}

# ---------- Auld Lang Syne: words Robert Burns 1788; the traditional tune, printed with them from 1799 ----------
auld_lang_syne = {
    "title": "Auld Lang Syne",
    "credit": "Auld Lang Syne: words by Robert Burns (1788), traditional Scottish tune (printed 1799). Public domain.",
    "bpm": 96, "beats": 4,
    "lines": [
        (1, "Should auld acquaintance be forgot,",
         "Should:C4:1 auld:F4:1.5 ac-:F4:0.5 quain-:F4:1 tance:A4:1 be:G4:1.5 for-:F4:0.5 got,:G4:1"),
        (2, "And never brought to mind?",
         "And:A4:1 ne-:F4:1.5 ver:F4:0.5 brought:A4:1 to:C5:1 mind?:D5:3"),
        (1, "Should auld acquaintance be forgot,",
         "Should:D5:1 auld:C5:1.5 ac-:A4:0.5 quain-:A4:1 tance:F4:1 be:G4:1.5 for-:F4:0.5 got,:G4:1"),
        (2, "And days of auld lang syne?",
         "And:A4:1 days:F4:1.5 of:D4:0.5 auld:D4:1 lang:C4:1 syne?:F4:3"),
        ("both", "For auld lang syne, my dear,",
         "For:D5:1 auld:C5:1.5 lang:A4:0.5 syne,:A4:1 my:F4:1 dear,:G4:1.5 _:F4:0.5 _:G4:1"),
        ("both", "For auld lang syne,",
         "For:D5:1 auld:C5:1.5 lang:A4:0.5 syne,:A4:1"),
        ("both", "We'll take a cup of kindness yet,",
         "We'll:C5:1 take:D5:3 a:D5:1 cup:C5:1.5 of:A4:0.5 kind-:A4:1 ness:F4:1 yet,:G4:1.5 _:F4:0.5 _:G4:1"),
        ("both", "For auld lang syne.",
         "For:A4:1 auld:F4:1.5 _:D4:0.5 lang:D4:1 _:C4:1 syne.:F4:3"),
    ],
}

# ---------- Oh! Susanna: words and music Stephen Foster, 1848 ----------
# only the first verse and the chorus, in standard spelling
SUS_A = "E4:1 G4:1 G4:1.5 A4:0.5 G4:1 E4:1"  # the tune's opening, shared by verse and chorus
oh_susanna = {
    "title": "Oh! Susanna",
    "credit": "Oh! Susanna: words and music by Stephen Foster (1848). Public domain.",
    "bpm": 108, "beats": 4,
    "lines": [
        (1, "I came from Alabama with my banjo on my knee,",
         "I:C4:0.5 came:D4:0.5 from:E4:1 Al-:G4:1 a-:G4:1.5 bam-:A4:0.5 a:G4:1 with:E4:1 my:C4:1.5 _:D4:0.5 "
         "ban-:E4:1 jo:E4:1 on:D4:1 my:C4:1 knee,:D4:3"),
        (2, "I'm bound for Louisiana, my true love for to see.",
         "I'm:C4:0.5 bound:D4:0.5 for:E4:1 Lou-:G4:1 i-:G4:1.5 sian-:A4:0.5 a,:G4:1 my:E4:1 true:C4:1.5 _:D4:0.5 "
         "love:E4:1 for:E4:1 to:D4:1 _:D4:1 see.:C4:3"),
        (1, "It rained all night the day I left, the weather it was dry,",
         "It:C4:0.5 rained:D4:0.5 all:E4:1 night:G4:1 the:G4:1.5 day:A4:0.5 I:G4:1 left,:E4:1 the:C4:1.5 weath-:D4:0.5 "
         "er:E4:1 it:E4:1 was:D4:1 _:C4:1 dry,:D4:3"),
        (2, "The sun so hot I froze to death; Susanna, don't you cry.",
         "The:C4:0.5 sun:D4:0.5 so:E4:1 hot:G4:1 I:G4:1.5 froze:A4:0.5 to:G4:1 death;:E4:1 Su-:C4:1.5 san-:D4:0.5 "
         "na,:E4:1 don't:E4:1 you:D4:1 _:D4:1 cry.:C4:4"),
        ("both", "Oh! Susanna, oh don't you cry for me,",
         "Oh!:F4:2 Su-:F4:2 san-:A4:1 na,:A4:2 oh:A4:1 don't:G4:1 you:G4:1 cry:E4:1 for:C4:1 me,:D4:3"),
        ("both", "'Cause I come from Alabama with my banjo on my knee.",
         "'Cause:C4:0.5 I:D4:0.5 come:E4:1 from:G4:1 Al-:G4:1.5 a-:A4:0.5 bam-:G4:1 a:E4:1 with:C4:1.5 my:D4:0.5 "
         "ban-:E4:1 jo:E4:1 on:D4:1 my:D4:1 knee.:C4:3"),
    ],
}

# ---------- When the Saints Go Marching In: a traditional American spiritual, in print before 1930 ----------
SAINTS_TAIL = "Oh:E4:1 Lord,:E4:1 I:D4:1 want:C4:3 to:C4:1 be:E4:1 in:G4:1 that:G4:1 num-:G4:1 ber:F4:2"
saints = {
    "title": "When the Saints Go Marching In",
    "credit": "When the Saints Go Marching In: traditional American spiritual. Public domain.",
    "bpm": 144, "beats": 4,
    "lines": [
        (1, "Oh, when the saints go marching in,",
         "Oh,:C4:1 when:E4:1 the:F4:1 saints:G4:5 go:C4:1 march-:E4:1 ing:F4:1 in,:G4:5"),
        (2, "Oh, when the saints go marching in,",
         "Oh,:C4:1 when:E4:1 the:F4:1 saints:G4:2 go:E4:2 march-:C4:2 ing:E4:2 in,:D4:4 -:1"),
        ("both", "Oh Lord, I want to be in that number", SAINTS_TAIL),
        ("both", "When the saints go marching in.",
         "When:E4:1 the:F4:1 saints:G4:2 go:E4:2 march-:C4:2 ing:D4:2 in.:C4:4 -:1"),
        (2, "Oh, when the sun refuse to shine,",
         "Oh,:C4:1 when:E4:1 the:F4:1 sun:G4:5 re-:C4:1 fuse:E4:1 to:F4:1 shine,:G4:5"),
        (1, "Oh, when the sun refuse to shine,",
         "Oh,:C4:1 when:E4:1 the:F4:1 sun:G4:2 re-:E4:2 fuse:C4:2 to:E4:2 shine,:D4:4 -:1"),
        ("both", "Oh Lord, I want to be in that number", SAINTS_TAIL),
        ("both", "When the sun refuse to shine.",
         "When:E4:1 the:F4:1 sun:G4:2 re-:E4:2 fuse:C4:2 to:D4:2 shine.:C4:4"),
    ],
}

SONGS = {"amazing-grace": amazing_grace, "oh-susanna": oh_susanna, "saints": saints, "auld-lang-syne": auld_lang_syne}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, song in SONGS.items():
        out = build(song)
        path = os.path.join(OUT, name + ".json")
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                out["recording"] = json.load(f).get("recording")
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            json.dump(out, f, indent=1)
            f.write("\n")
        print(f"{name}: {sum(len(line['notes']) for line in out['lines'])} notes, {len(out['lines'])} lines")
