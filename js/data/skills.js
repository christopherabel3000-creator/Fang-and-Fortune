// Skills, trainers, levels and practices.

// "from" is the milestone in which a skill starts to work. Skills can't be trained before then.
export const BUILT = 5;
export const SKILLS = {
  haggling:       { name: 'Haggling', from: 2, desc: 'Better prices when you buy and sell.' },
  navigation:     { name: 'Navigation', from: 2, desc: 'Faster walking outside town.' },
  weather_sense:  { name: 'Weather sense', from: 2, desc: 'Earlier warning of storms.' },
  first_aid:      { name: 'First aid', from: 2, desc: 'Heal yourself away from home.' },
  campcraft:      { name: 'Campcraft', from: 2, desc: 'Make camp faster, and rest better there.' },
  angling:        { name: 'Angling', from: 3, desc: 'Hook more fish, win more fights, and draw better fish.' },
  netting:        { name: 'Netting', from: 3, desc: 'Bigger catches in your nets.' },
  ice_fishing:    { name: 'Ice fishing', from: 3, desc: 'Takes the place of angling when you fish through the ice.' },
  tracking:       { name: 'Tracking', from: 4, desc: 'Read more from tracks, keep to a trail, and find bigger game.' },
  stalking:       { name: 'Stalking', from: 4, desc: 'Get closer before an animal notices you.' },
  field_dressing: { name: 'Field dressing', from: 4, desc: 'Better hides and meat from your kills.' },
  archery:        { name: 'Archery', from: 4, desc: 'Shoot truer with bows.' },
  firearms:       { name: 'Firearms', from: 4, desc: 'Shoot truer with muskets and rifles.' },
  melee:          { name: 'Melee', from: 5, desc: 'Hit harder with hand weapons.' },
  defense:        { name: 'Defense', from: 5, desc: 'Block and dodge better.' },
  foraging:       { name: 'Foraging', from: 6 },
  persuasion:     { name: 'Persuasion', from: 8 },
};
// Trades arrive with crafting. Farming is here because the Farmhand has a head start in it.
export const TRADES = { farming: { name: 'Farming', from: 7 } };
export const ARRIVES = { 3: 'fishing', 4: 'hunting', 5: 'combat', 6: 'crafting', 7: 'farming', 8: 'reputation and storylines' };

// Who teaches what.
export const TRAINERS = {
  brannoc: ['angling', 'weather_sense'],
  garrick: ['melee', 'defense'],
  hester:  ['haggling'],
  wynn:    ['archery', 'tracking'],
  tilda:   ['haggling', 'first_aid'],
  jory:    ['tracking', 'field_dressing', 'campcraft', 'navigation'],
  mags:    ['angling', 'netting'],
  corin:   ['netting'],
  hilde:   ['defense', 'firearms', 'first_aid', 'navigation'],
  ulla:    ['stalking', 'field_dressing', 'ice_fishing', 'campcraft'],
  odessa:  ['weather_sense', 'navigation'],
  dunstan: ['melee', 'netting', 'angling'],
  silk:    ['melee', 'defense', 'firearms', 'stalking', 'haggling', 'first_aid'],
};

export const MAX_LEVEL = 100;
export const MAX_SKILL = 100;
export const START_PRACTICES = 10;
export const POINTS_PER_PRACTICE = 2;
export const HEAD_START = 20;
export const xpToNext = (level) => 100 + 20 * (level - 1);
export const PRACTICES_PER_LEVEL = 5;
export const LESSON_PRICE = 75;   // silver a trainer charges for one extra lesson
export const maxHealth = (level) => 100 + 5 * (level - 1);

// Experience.
export const XP_TOWN_PLACE = 5;
export const XP_WILD_PLACE = 20;
export const XP_SKILL_USE = 3;
export const RESTED_BONUS = 1.25;
export const RESTED_MS = 60 * 60 * 1000;

// Health lost in each game hour (2.5 real minutes) of bad weather in the wild.
export const STORM_HARM = { storm: 10, blizzard: 20 };
export const DEATH_XP_SHARE = 0.1;
export const DEATH_SAFE_BELOW = 5;
export const PACK_LASTS_MS = 24 * 60 * 60 * 1000;
export const PACK_LASTS_LAWLESS_MS = 60 * 60 * 1000;
export const PACK_ROOM = 40;
export const CARRIAGE_ROOM = 60;
export const SADDLE_ROOM = 20;
