// Items, backgrounds, recipes and prices. Prices are in silver (100 silver = 1 gold).

export const ITEMS = {
  canvas:         { name: 'Canvas', price: 10, desc: 'A heavy roll of waxed canvas.' },
  tent_poles:     { name: 'Tent poles', price: 6, desc: 'A bundle of straight ash poles.' },
  rope:           { name: 'Rope', price: 4, desc: 'A coil of strong hemp rope.' },
  rations:        { name: 'Trail rations', price: 1, desc: 'Dried meat, hard bread and a little cheese.' },
  lockbox:        { name: 'Lockbox', price: 0, desc: 'A small iron-bound box with a sturdy lock.', noSell: true },
  clothes:        { name: "Traveler's clothes", price: 0, desc: 'Plain, sturdy clothes for the road. You are wearing them.', noSell: true },
  skinning_knife: { name: 'Skinning knife', price: 8, desc: 'A short, curved blade for dressing game.' },
  snare_wire:     { name: 'Snare wire', price: 3, desc: 'A coil of thin brass wire for setting snares.' },
  fishing_rod:    { name: 'Fishing rod', price: 10, desc: 'A simple cane rod with line and hook.' },
  bait_tin:       { name: 'Tin of bait', price: 2, desc: 'A tin of worms packed in damp moss.' },
  hoe:            { name: 'Hoe', price: 6, desc: 'A well-worn garden hoe.' },
  seed_pouch:     { name: 'Pouch of seeds', price: 4, desc: 'A mix of vegetable seeds.' },
  short_sword:    { name: 'Short sword', price: 20, desc: 'A plain, reliable blade.' },
  leather_jerkin: { name: 'Leather jerkin', price: 15, desc: 'A sleeveless jacket of thick leather.' },
  walking_staff:  { name: 'Walking staff', price: 2, desc: 'A sturdy staff of hickory, worn smooth by many miles.' },
};

// What every general store sells. Blackwater charges more.
export const STORE_STOCK = ['canvas', 'tent_poles', 'rope', 'rations'];
export const STORE_MARKUP = { blackwater: 1.5 };
export const SELL_RATE = 0.5;

export const START_SILVER = 45;
export const START_ITEMS = { lockbox: 1, clothes: 1, rations: 3 };

export const BACKGROUNDS = [
  { id: 'trapper', name: "Trapper's child", items: { skinning_knife: 1, snare_wire: 1 }, silver: 0,
    skills: ['tracking', 'field dressing'], blurb: 'You grew up on a trapline, learning the woods from your parents.' },
  { id: 'fisher', name: 'River fisher', items: { fishing_rod: 1, bait_tin: 1 }, silver: 0,
    skills: ['angling'], blurb: 'You spent your youth on riverbanks and in leaky boats.' },
  { id: 'farmhand', name: 'Farmhand', items: { hoe: 1, seed_pouch: 1 }, silver: 0,
    skills: ['farming'], blurb: 'You worked other people\'s fields and dreamed of your own.' },
  { id: 'guard', name: 'Caravan guard', items: { short_sword: 1, leather_jerkin: 1 }, silver: 0,
    skills: ['melee', 'defense'], blurb: 'You rode with trade caravans and kept the bandits off them.' },
  { id: 'drifter', name: 'Drifter', items: { walking_staff: 1 }, silver: 40,
    skills: ['haggling', 'navigation'], blurb: 'You have wandered from town to town, living by your wits.' },
];

export const RECIPES = {
  tent: { name: 'Tent', needs: { canvas: 1, tent_poles: 1, rope: 1 }, seconds: 6, where: 'home',
    desc: 'A simple canvas shelter. It becomes your home on your plot.' },
};

// Vehicles. Prices in silver.
export const VEHICLES = {
  horse:    { name: 'Horse', price: 600, sold: 'stable' },
  carriage: { name: 'Carriage and team', price: 1500, sold: 'stable' },
  canoe:    { name: 'Canoe', price: 300, sold: 'boatwright', water: ['river', 'lake'] },
  sloop:    { name: 'Sloop', price: 2000, sold: 'boatwright', water: ['river', 'lake', 'coast'] },
};

export const STABLE_FEE_PER_DAY = 1;   // silver per game day in a town stable
export const MOVE_HOME_FEE = 50;       // silver to move your home to another town
export const HORSE_SPEED = 4;           // times walking speed
export const CARRIAGE_SPEED = 3;        // times walking speed, the same as the public coach
export const DEPARTURE_EVERY = 36;      // game minutes between coaches, and between boats (3 real minutes)
