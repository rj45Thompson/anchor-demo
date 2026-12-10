// voices-mf (RJ 2026-12-10: "more sound effects unique male vs female is important to match").
// Each hero's voice: g = 'm' or 'f', READ from the hero's pronouns in story.json (voices.test.mjs re-reads them and fails on any mismatch),
// and p = a pitch of its own so the same few recordings give each hero a different voice. The pitches are authored for this game
// (deeper for the dwarf and the berserker, lighter for the cartoon stickmen), not taken from any source.
export const VOICE={
 Storm:{g:'m',p:1},Blade:{g:'m',p:.98},Frost:{g:'f',p:1.04},Ember:{g:'f',p:.98},Aegis:{g:'m',p:.92},Lumen:{g:'m',p:1.03},
 Volt:{g:'m',p:1.01},Titan:{g:'m',p:.86},Shade:{g:'m',p:.9},Hawk:{g:'f',p:1.08},Echo:{g:'m',p:1.05},Rivet:{g:'m',p:1.02},
 Zen:{g:'m',p:.97},Thorn:{g:'m',p:.94},Tempo:{g:'m',p:.96},Star:{g:'m',p:1.06},Kage:{g:'f',p:.95},Valor:{g:'m',p:.95},
 Brew:{g:'m',p:1.04},Rage:{g:'m',p:.88},Doodle:{g:'m',p:1.3},Sketch:{g:'m',p:1.22}};
// what each voice can say: the sim's fx 'vo' kinds -> a sfx.js BANK key per gender (a kind a gender has no recording for stays silent)
export const VOICE_KIND={attack:1,super:1,hurt:1,down:1,win:1,jump:1,land:1};   // jump and land are not sim events: soundtrack.js plays them from the hero's state (voice-jump)
export const voiceKey=(g,kind)=>'vo_'+g+'_'+kind;
