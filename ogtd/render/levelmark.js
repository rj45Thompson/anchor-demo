// The tower level number drawn at the foot of a tower (View.draw): a numeral, at least 16 px on any screen. Kept here so a node test can hold the size.
export const LEVEL_FONT_PX = 17;
export const levelFont = (touch) => `900 ${touch ? LEVEL_FONT_PX : LEVEL_FONT_PX}px Cinzel, Georgia, serif`;
