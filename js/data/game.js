// Animals, weapons and where the game lives.

// size: small, medium or large. hide: [silver, pack spaces] or null. meat: [pieces, silver each] or null.
// danger: how much health a charge takes. wary: how easily it's alarmed. trophy: the most a trophy sells for.
// hoof: what its tracks look like if you can't tell the animal. likes: times of day it moves most.
const A = (name, regions, size, hide, meat, odds, o = {}) => ({ name, regions: regions.split(' '), size, hide, meat, odds, wary: 1, print: 'hoof', likes: [], ...o });
const DUSK = ['Dawn', 'Dusk'], NIGHT = ['Night', 'Evening'];
export const ANIMALS = {
  rabbit:        A('Rabbit', 'greenvale', 'small', [1, 1], [1, 2], 35, { print: 'small', likes: ['Dawn', 'Dusk', 'Evening'], snare: true }),
  pheasant:      A('Pheasant', 'greenvale', 'small', null, [2, 2], 20, { print: 'bird', likes: ['Morning'], wary: 1.2 }),
  fox:           A('Fox', 'greenvale', 'small', [10, 1], null, 8, { print: 'paw', likes: NIGHT, wary: 1.3, predator: true }),
  deer:          A('Deer', 'greenvale thornwood', 'medium', [7, 1], [5, 2.6], 25, { likes: DUSK, trophy: 60 }),
  boar:          A('Wild boar', 'greenvale', 'medium', [6, 1], [6, 3], 7, { likes: NIGHT, danger: [15, 30], wary: 0.8, trophy: 60 }),
  grouse:        A('Grouse', 'thornwood', 'small', null, [2, 2], 30, { print: 'bird', likes: ['Morning'] }),
  elk:           A('Elk', 'thornwood', 'large', [14, 2], [10, 3.1], 14, { likes: DUSK, trophy: 120 }),
  wolf:          A('Wolf', 'thornwood', 'medium', [18, 1], null, 8, { print: 'paw', likes: NIGHT, danger: [15, 30], wary: 1.1, predator: true, trophy: 70 }),
  black_bear:    A('Black bear', 'thornwood', 'large', [30, 2], [8, 2.5], 6, { print: 'claw', danger: [25, 45], wary: 0.8, sleeps: true, trophy: 120 }),
  duck:          A('Duck', 'mirrorlakes', 'small', null, [2, 2], 30, { print: 'bird', likes: ['Dawn', 'Morning'], migrates: true }),
  goose:         A('Goose', 'mirrorlakes stormcoast', 'small', null, [2, 3], 25, { print: 'bird', likes: ['Dawn', 'Morning'], wary: 1.2, migrates: true }),
  beaver:        A('Beaver', 'mirrorlakes', 'small', [12, 1], [2, 2], 18, { print: 'paw', likes: ['Dusk', 'Evening'] }),
  moose:         A('Moose', 'mirrorlakes', 'large', [20, 2], [12, 4.33], 10, { likes: DUSK, danger: [25, 45], wary: 0.8, trophy: 140 }),
  arctic_hare:   A('Arctic hare', 'whitereach', 'small', [2, 1], [1, 2], 35, { print: 'small', likes: DUSK, snare: true }),
  arctic_fox:    A('Arctic fox', 'whitereach', 'small', [16, 1], null, 10, { print: 'paw', likes: NIGHT, wary: 1.3, predator: true }),
  caribou:       A('Caribou', 'whitereach', 'large', [12, 2], [8, 3.5], 20, { trophy: 90, autumn: true }),
  musk_ox:       A('Musk ox', 'whitereach', 'large', [28, 2], [11, 3.8], 7, { danger: [25, 45], wary: 0.6, trophy: 130 }),
  polar_bear:    A('Polar bear', 'whitereach', 'large', [90, 3], [8, 2.5], 3, { print: 'claw', danger: [40, 70], wary: 0.7, trophy: 200 }),
  marmot:        A('Marmot', 'greyspine', 'small', [1, 1], [1, 2], 30, { print: 'small', likes: ['Morning', 'Midday', 'Afternoon'] }),
  mountain_goat: A('Mountain goat', 'greyspine', 'medium', [12, 1], [5, 3], 20, { wary: 1.1, trophy: 70 }),
  bighorn:       A('Bighorn sheep', 'greyspine', 'medium', [12, 1], [6, 3.2], 14, { wary: 1.3, trophy: 110 }),
  mountain_lion: A('Mountain lion', 'greyspine', 'medium', [40, 1], null, 5, { print: 'paw', likes: NIGHT, danger: [15, 30], wary: 1.2, predator: true, trophy: 130 }),
  coastal_deer:  A('Coastal deer', 'stormcoast', 'medium', [6, 1], [4, 2.6], 25, { likes: DUSK, trophy: 50 }),
  wild_goat:     A('Wild goat', 'stormcoast', 'medium', [6, 1], [5, 2.4], 20, { trophy: 50 }),
  brown_bear:    A('Brown bear', 'stormcoast', 'large', [55, 3], [9, 2.6], 5, { print: 'claw', danger: [40, 70], wary: 0.7, sleeps: true, trophy: 170 }),
  jackrabbit:    A('Jackrabbit', 'brokenlands', 'small', [1, 1], [1, 2], 35, { print: 'small', likes: DUSK, wary: 1.1, snare: true }),
  pronghorn:     A('Pronghorn', 'brokenlands', 'medium', [8, 1], [4, 3], 22, { wary: 1.4, trophy: 60 }),
  coyote:        A('Coyote', 'brokenlands', 'small', [9, 1], null, 14, { print: 'paw', likes: NIGHT, wary: 1.2, predator: true }),
  bison:         A('Bison', 'brokenlands', 'large', [34, 3], [14, 4], 8, { danger: [25, 45], wary: 0.6, trophy: 150 }),
};

// Places where one animal is much more common, and where you're well hidden.
export const FAVORED = { tw_bear_hollow: ['black_bear', 8], wr_caribou_flats: ['caribou', 4] };
export const HIDDEN = ['tw_hunters_blind'];

// range: yards it shoots well to. aim: how true it shoots. power: how often a chest shot kills cleanly.
export const WEAPONS = {
  brannocs_bow: { name: 'Brannoc\'s bow', ammo: 'arrow', range: 75, aim: 1, power: 0.85 },
  rifle:       { name: 'rifle', ammo: 'shot', range: 150, aim: 1, power: 0.85 },
  longbow:     { name: 'longbow', ammo: 'arrow', range: 60, aim: 0.97, power: 0.72 },
  musket:      { name: 'musket', ammo: 'shot', range: 80, aim: 0.85, power: 0.78 },
  hunting_bow: { name: 'hunting bow', ammo: 'arrow', range: 42, aim: 0.92, power: 0.6 },
};
export const AMMO = { arrow: ['arrow', 'arrows'], shot: ['shot', 'shots'] };

export const QUALITY = [['Poor', 0.8], ['Fair', 1], ['Good', 1.1], ['Perfect', 1.25]];
export const GAME_XP = { small: 30, medium: 70, large: 110 };
export const DANGER_XP = 60;
export const KILL_LOWERS = { small: 0.05, medium: 0.08, large: 0.12 };
export const WILD_RECOVERY_MS = 36 * 60 * 60 * 1000;   // a day and a half of real time
export const CARCASS_MIN = 120;                             // game minutes a kill stays where it fell
export const SNARE_MIN = 720;                               // game minutes before a snare catches
export const MAX_SNARES = 5;
export const TROPHY_SPACE = 2;
