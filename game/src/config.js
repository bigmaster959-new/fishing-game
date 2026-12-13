// Lantern Tide — shared constants and the original fish catalogue.
// Every species, name and number here was invented for this game.

export const VIEW = { width: 1280, height: 720 };
export const NIGHT_SECONDS = 120;
export const WATER_BASE_Y = 438;
export const DOCK_EDGE_X = 318;
export const FISHER = { x: 218, feetY: 438 };
export const ROD_TIP = { x: 404, y: 248 };
export const LANTERN_POST = { x: 292, topY: 300 };

export const RARITY = {
  common:    { label: 'Common',    stars: 1, color: '#9fd8c9' },
  uncommon:  { label: 'Uncommon',  stars: 2, color: '#7ec8f7' },
  rare:      { label: 'Rare',      stars: 3, color: '#c99df7' },
  legendary: { label: 'Legendary', stars: 4, color: '#ffd76a' },
};

// weightKg: [min, max]; value: coins per kg before combo; strength: reel fight;
// pull: how hard it surges; depth: preferred band 0 (surface) .. 1 (deep);
// glow: how strongly the lantern draws it; blurb: dex flavour line.
export const SPECIES = [
  { id: 'pale-darter', name: 'Pale Darter', rarity: 'common', weightKg: [0.08, 0.35], value: 14,
    strength: 0.55, pull: 0.5, depth: 0.25, glow: 0.9, size: 0.55,
    body: '#b8d8d2', belly: '#eef7f0', fin: '#7fb5a8', stripe: '#5e968a',
    blurb: 'A thumb-sized sprinter that races the lantern light.' },
  { id: 'reedfin-perch', name: 'Reedfin Perch', rarity: 'common', weightKg: [0.2, 0.8], value: 18,
    strength: 0.7, pull: 0.65, depth: 0.45, glow: 0.6, size: 0.75,
    body: '#8fb573', belly: '#e6eec9', fin: '#c96f4a', stripe: '#4e7040',
    blurb: 'Striped like the reeds it hides in by day.' },
  { id: 'copper-gudgeon', name: 'Copper Gudgeon', rarity: 'common', weightKg: [0.15, 0.6], value: 22,
    strength: 0.65, pull: 0.6, depth: 0.8, glow: 0.35, size: 0.65,
    body: '#c98a52', belly: '#f2ddba', fin: '#9a5f33', stripe: '#7c4a26',
    blurb: 'Bottom-feeder with scales like old pennies.' },
  { id: 'dusk-mullet', name: 'Dusk Mullet', rarity: 'common', weightKg: [0.4, 1.4], value: 20,
    strength: 0.85, pull: 0.8, depth: 0.35, glow: 0.55, size: 0.95,
    body: '#7d93ad', belly: '#dfe9f2', fin: '#546b84', stripe: '#3e546e',
    blurb: 'Leaps at dusk, sulks after midnight.' },
  { id: 'moonstripe-carp', name: 'Moonstripe Carp', rarity: 'uncommon', weightKg: [0.8, 3.2], value: 34,
    strength: 1.05, pull: 0.95, depth: 0.55, glow: 0.8, size: 1.15,
    body: '#a8b8d8', belly: '#f0f3fb', fin: '#7286ad', stripe: '#e8f0ff',
    blurb: 'One pale stripe, bright as a moonbeam on water.' },
  { id: 'lantern-catfish', name: 'Lantern Catfish', rarity: 'uncommon', weightKg: [0.6, 2.6], value: 40,
    strength: 1.1, pull: 1.0, depth: 0.85, glow: 1.0, size: 1.1,
    body: '#5d5a7d', belly: '#b9b4d6', fin: '#403d5c', stripe: '#ffd76a',
    blurb: 'Its whisker-tips glow faintly. It loves your lantern.' },
  { id: 'jade-eel', name: 'Jade Eel', rarity: 'uncommon', weightKg: [0.5, 1.8], value: 46,
    strength: 1.15, pull: 1.15, depth: 0.7, glow: 0.45, size: 1.25,
    body: '#4fae8b', belly: '#cdeeda', fin: '#2f7d60', stripe: '#1f5c46',
    blurb: 'A green ribbon that ties itself in knots.' },
  { id: 'ember-koi', name: 'Ember Koi', rarity: 'uncommon', weightKg: [0.7, 2.4], value: 52,
    strength: 1.0, pull: 0.9, depth: 0.3, glow: 0.85, size: 1.05,
    body: '#e8e2d4', belly: '#fffaf0', fin: '#e07840', stripe: '#d84f2a',
    blurb: 'White as ash, patched with living coals.' },
  { id: 'moonscale-bream', name: 'Moonscale Bream', rarity: 'rare', weightKg: [1.2, 4.5], value: 85,
    strength: 1.35, pull: 1.25, depth: 0.5, glow: 0.95, size: 1.3,
    body: '#cdd9f2', belly: '#ffffff', fin: '#93a8d4', stripe: '#7e96c4',
    blurb: 'Each scale holds a tiny, borrowed moon.' },
  { id: 'glassfin-trout', name: 'Glassfin Trout', rarity: 'rare', weightKg: [0.9, 3.4], value: 95,
    strength: 1.45, pull: 1.4, depth: 0.4, glow: 0.6, size: 1.2,
    body: '#9fd4e8', belly: '#f2fbff', fin: '#cfeef7', stripe: '#e88bb0',
    blurb: 'Fins so clear the stars shine through them.' },
  { id: 'starback-sturgeon', name: 'Starback Sturgeon', rarity: 'rare', weightKg: [3.0, 9.0], value: 110,
    strength: 1.7, pull: 1.5, depth: 0.9, glow: 0.4, size: 1.6,
    body: '#4a5a72', belly: '#aebdd2', fin: '#33415a', stripe: '#ffe9a8',
    blurb: 'Ancient, armoured, dusted with star-specks.' },
  { id: 'comet-koi', name: 'Comet Koi', rarity: 'legendary', weightKg: [1.5, 5.0], value: 260,
    strength: 1.85, pull: 1.7, depth: 0.35, glow: 1.0, size: 1.45,
    body: '#f4ead2', belly: '#fffdf4', fin: '#ffd76a', stripe: '#f0a83c',
    blurb: 'It trails light. Wishes are traditional, not guaranteed.' },
];

export const GRADES = [
  { min: 1400, grade: 'S', title: 'Legend of the Lantern Lake' },
  { min: 950, grade: 'A', title: 'Master of the Night Tide' },
  { min: 600, grade: 'B', title: 'Seasoned Night Angler' },
  { min: 320, grade: 'C', title: 'Lantern Fisher' },
  { min: 120, grade: 'D', title: 'Quiet Evening' },
  { min: 0, grade: 'E', title: 'The Fish Send Their Regards' },
];

export function gradeFor(score) {
  return GRADES.find((g) => score >= g.min) ?? GRADES[GRADES.length - 1];
}

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) ?? SPECIES[0];
}
