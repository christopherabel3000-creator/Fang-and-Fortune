// Items, backgrounds, recipes and prices. Prices are in silver (100 silver = 1 gold).

import { FISH } from './fish.js';

export const ITEMS = {
  canvas:         { name: 'Canvas', price: 10, desc: 'A heavy roll of waxed canvas.' },
  tent_poles:     { name: 'Tent poles', price: 6, desc: 'A bundle of straight ash poles.' },
  rope:           { name: 'Rope', price: 4, desc: 'A coil of strong hemp rope.' },
  rations:        { name: 'Trail rations', price: 1, desc: 'Dried meat, hard bread and a little cheese.' },
  lockbox:        { name: 'Lockbox', price: 0, desc: 'A small iron-bound box with a sturdy lock.', noSell: true },
  clothes:        { name: "Traveler's clothes", price: 0, desc: 'Plain, sturdy clothes for the road. You are wearing them.', noSell: true },
  skinning_knife: { name: 'Skinning knife', price: 8, desc: 'A short, curved blade for dressing game.' },
  snare_wire:     { name: 'Snare wire', price: 3, desc: 'A coil of thin brass wire for setting snares.' },
  fishing_rod:    { name: 'Cane rod', price: 10, desc: 'A simple cane fishing rod with line and hook.' },
  ash_rod:        { name: 'Ash rod', price: 60, desc: 'A springy ash fishing rod that takes the strain off the line.' },
  masters_rod:    { name: "Master's rod", price: 250, desc: 'The finest fishing rod in the Reach, light and strong.' },
  net:            { name: 'Fishing net', price: 40, desc: 'Set it in open water, and come back hours later.' },
  ice_auger:      { name: 'Ice auger', price: 25, desc: 'Drills a fishing hole through thick ice.' },
  // Bait goes in your bait pouch, not your pack.
  worms:          { name: 'Tin of 10 worms', price: 2, desc: 'Worms packed in damp moss.', bait: ['worm', 10] },
  minnows:        { name: '10 minnows', price: 5, desc: 'Small silver baitfish.', bait: ['minnow', 10] },
  lure:           { name: 'Lure', price: 15, desc: 'A bright metal lure. You keep it unless the line snaps.', bait: ['lure', 1] },
  hoe:            { name: 'Hoe', price: 6, desc: 'A well-worn garden hoe.' },
  seed_pouch:     { name: 'Pouch of seeds', price: 4, desc: 'A mix of vegetable seeds.' },
  short_sword:    { name: 'Short sword', price: 20, desc: 'A plain, reliable blade.' },
  leather_jerkin: { name: 'Leather jerkin', price: 15, desc: 'A sleeveless jacket of thick leather.' },
  walking_staff:  { name: 'Walking staff', price: 2, desc: 'A sturdy staff of hickory, worn smooth by many miles.' },
};
for (const [id, f] of Object.entries(FISH)) ITEMS[`fish_${id}`] = { name: f.name, price: f.sell * 2, desc: `A fish worth about ${f.sell} silver.`, fish: true };

// What every general store sells. Blackwater charges more.
export const STORE_STOCK = ['canvas', 'tent_poles', 'rope', 'rations', 'fishing_rod', 'ash_rod', 'masters_rod', 'worms', 'minnows', 'lure', 'net', 'ice_auger'];
export const STORE_MARKUP = { blackwater: 1.5 };
export const SELL_RATE = 0.5;

export const START_SILVER = 45;
export const START_ITEMS = { lockbox: 1, clothes: 1, rations: 3 };

export const BACKGROUNDS = [
  { id: 'trapper', name: "Trapper's child", items: { skinning_knife: 1, snare_wire: 1 }, silver: 0,
    skills: ['tracking', 'field dressing'], blurb: 'You grew up on a trapline, learning the woods from your parents.' },
  { id: 'fisher', name: 'River fisher', items: { fishing_rod: 1, worms: 1 }, silver: 0,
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
