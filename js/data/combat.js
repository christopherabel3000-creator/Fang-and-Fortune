// Weapons, armor, enemies, outlaws and legendary beasts.

// quick and heavy: harm done. reach: strikes first as an enemy closes in. pierce: ignores armor. hands: 2 means no shield.
export const HAND = {
  fists:          { name: 'fists', quick: [3, 6], heavy: [5, 10], hands: 2 },
  walking_staff:  { name: 'walking staff', quick: [4, 7], heavy: [7, 12], hands: 2 },
  skinning_knife: { name: 'skinning knife', quick: [5, 8], heavy: [7, 11], hands: 1 },
  short_sword:    { name: 'short sword', quick: [7, 11], heavy: [12, 18], hands: 1 },
  hatchet:        { name: 'hatchet', quick: [6, 10], heavy: [16, 24], hands: 1 },
  spear:          { name: 'spear', quick: [9, 13], heavy: [15, 22], hands: 2, reach: true },
  long_sword:     { name: 'long sword', quick: [11, 16], heavy: [19, 28], hands: 1 },
  war_hammer:     { name: 'war hammer', quick: [9, 13], heavy: [26, 37], hands: 2, pierce: true },
};
export const ARMOR = {
  leather_jerkin:    { soak: 0.12, noise: 1, dodge: 0 },
  padded_coat:       { soak: 0.2, noise: 1, dodge: 0 },
  chain_shirt:       { soak: 0.32, noise: 1.25, dodge: -0.07 },
  steel_breastplate: { soak: 0.45, noise: 1.5, dodge: -0.14 },
};
export const SHIELDS = { wooden_shield: 0.1, iron_shield: 0.18 };
// Harm done by a shot in a fight. Guns fire once per fight.
export const SHOTS = { pistol: [28, 40], musket: [36, 50], rifle: [45, 62], hunting_bow: [10, 16], longbow: [14, 21], brannocs_bow: [20, 29] };
export const CURES = { bandage: 20, tonic: 60 };

// Bandits and outlaws, from weakest to strongest.
export const FOES = {
  footpad: { name: 'footpad', hp: 45, quick: [6, 10], heavy: [12, 18], soak: 0, gun: 0, silver: [4, 12], xp: 40 },
  bandit:  { name: 'bandit', hp: 65, quick: [9, 14], heavy: [18, 27], soak: 0.05, gun: 0.15, silver: [8, 22], xp: 65 },
  raider:  { name: 'raider', hp: 95, quick: [14, 21], heavy: [28, 42], soak: 0.15, gun: 0.2, silver: [16, 40], xp: 110 },
  captain: { name: 'bandit captain', hp: 140, quick: [20, 29], heavy: [40, 58], soak: 0.25, gun: 0.3, silver: [35, 80], xp: 180 },
};
// Who you meet in each region: ambushes, then camps.
export const GANGS = {
  thornwood:   [[['footpad'], 4], [['footpad', 'footpad'], 2], [['bandit'], 3]],
  mirrorlakes: [[['footpad'], 4], [['footpad', 'footpad'], 2], [['bandit'], 2]],
  greyspine:   [[['bandit'], 4], [['footpad', 'bandit'], 3]],
  stormcoast:  [[['bandit'], 4], [['footpad', 'bandit'], 3]],
  whitereach:  [[['bandit'], 3], [['bandit', 'bandit'], 2], [['raider'], 2]],
  brokenlands: [[['raider'], 4], [['bandit', 'bandit'], 3], [['bandit', 'raider'], 2], [['captain'], 1]],
};
export const CAMPS = {
  thornwood: ['footpad', 'bandit'], mirrorlakes: ['footpad', 'bandit'], greyspine: ['bandit', 'bandit'], stormcoast: ['bandit', 'bandit'],
  whitereach: ['bandit', 'raider'], brokenlands: ['bandit', 'raider', 'raider'],
};
export const CAMP_LOOT = { thornwood: [40, 80], mirrorlakes: [40, 80], greyspine: [80, 140], stormcoast: [80, 140], whitereach: [120, 200], brokenlands: [200, 350] };
// Each slot is one camp somewhere in these regions.
export const CAMP_SLOTS = [['thornwood', 'mirrorlakes'], ['greyspine', 'stormcoast'], ['whitereach', 'thornwood'], ['brokenlands'], ['mirrorlakes', 'stormcoast']];
export const CAMP_RETURN_MS = 36 * 60 * 60 * 1000;   // a day and a half of real time
export const BOUNTY_MS = 12 * 60 * 60 * 1000;        // new bounties twice each real day

export const AMBUSH = { greenvale: 0, brokenlands: 1 / 6 };
export const AMBUSH_ELSEWHERE = 1 / 20;
export const AMBUSH_FROM_LEVEL = 3;
export const AMBUSH_REST_MS = 10 * 60 * 1000;

// Bounties: [enemy, lowest pay, highest pay]. Alive pays half as much again.
export const BOUNTY_TIERS = [['footpad', 40, 60], ['bandit', 80, 120], ['raider', 150, 190], ['captain', 220, 266]];
// Two for each town, so nobody is wanted in two places at once.
export const OUTLAWS = ['Tam Harker', 'Moll Redding', 'Jed Crowe', 'Nan Sparrow', 'Silas Vane', 'Greta Voss', 'Rook Dunmore', 'Ivy Locke', 'Abel Thorne', 'Cass Wilder',
  'Corwin Pike', 'Edda Flint', 'Dell Marrow', 'Ruth Calloway', 'Hob Larkin', 'Bess Harrow', 'Wes Cutter', 'Lena Stroud', 'Osric Bane', 'Mara Quick'];
export const CRIMES = ['stealing horses', 'robbing the coach', 'burning a barn', 'smuggling black powder', 'robbing a trading post', 'poaching and selling bad meat', 'forging land claims', 'raiding river boats'];

// How each kind of fighter moves. Each reads after its name: "The wolf gathers itself to leap."
export const MOVES = {
  person: { heavy: ['raises a weapon for a heavy swing', 'winds up for a hard blow'], quick: ['darts in with a quick cut', 'jabs at you'], guard: ['pulls back behind a guard', 'covers up and waits'], open: ['is off balance'], aim: ['levels a pistol at you'], closing: ['comes at you'], wait: ['hangs back'] },
  boar:   { heavy: ['lowers its tusks and rushes'], quick: ['slashes sideways with its tusks'], guard: ['paws the ground, watching you'], open: ['overshoots and has to turn'], closing: ['charges at you'] },
  wolf:   { heavy: ['gathers itself to leap'], quick: ['snaps at your legs'], guard: ['circles just out of reach'], open: ['lands badly'], closing: ['runs at you'] },
  cat:    { heavy: ['crouches to spring'], quick: ['swipes at you'], guard: ['slinks around you, tail twitching'], open: ['lands badly'], closing: ['bounds toward you'] },
  bear:   { heavy: ['rears up for a heavy blow'], quick: ['swipes at you'], guard: ['drops back and huffs'], open: ['is off balance'], closing: ['charges at you'] },
  horned: { heavy: ['drops its head and charges'], quick: ['hooks at you with its head'], guard: ['stamps and tosses its head'], open: ['thunders past and has to turn'], closing: ['charges at you'] },
};
// Dangerous animals in a fight. A heavy blow does the harm listed in data/game.js.
export const BEAST_FIGHT = {
  boar: { hp: 50, moves: 'boar' }, wolf: { hp: 42, moves: 'wolf' }, mountain_lion: { hp: 55, moves: 'cat' }, black_bear: { hp: 105, moves: 'bear' },
  moose: { hp: 115, moves: 'horned' }, musk_ox: { hp: 120, moves: 'horned' }, bison: { hp: 140, moves: 'horned' }, brown_bear: { hp: 160, moves: 'bear' }, polar_bear: { hp: 175, moves: 'bear' },
};

// Legendary beasts. hidden: how often you can't tell what it's about to do. rage: fights harder once badly hurt.
export const BEASTS = {
  splitlip: { name: 'Old Splitlip', region: 'greenvale', place: 'crooked_orchard', hp: 150, quick: [15, 22], heavy: [32, 46], soak: 0.05, hidden: 0.1, rage: true, moves: 'boar', relic: ["Splitlip's tusk", 'A yellow tusk as long as your forearm.'],
    clue: 'Nobody picks fruit in the Crooked Orchard after the windfalls drop. Old Splitlip gets there first. Biggest boar you ever saw, with a lip torn clean through. He\'s run off every dog we sent.' },
  debt: { name: 'Old Debt', region: 'thornwood', place: 'tw_bear_hollow', hp: 250, quick: [27, 39], heavy: [58, 84], soak: 0.12, hidden: 0.12, rage: true, moves: 'bear', relic: ["Old Debt's hide", 'A huge, scarred black hide. An old arrowhead is still buried in the shoulder.'],
    clue: 'The bear in Bear Hollow? Old Debt, the trappers call him. He took an arm off the best hunter in the Reach and never paid for it. You\'ll find the man running the docks at Hearthford. Don\'t ask him about it.' },
  mudthunder: { name: 'Mudthunder', region: 'mirrorlakes', place: 'ml_cattail_shallows', hp: 205, quick: [22, 32], heavy: [48, 70], soak: 0.08, hidden: 0.1, moves: 'horned', relic: ["Mudthunder's antler", 'A broad antler, stained black by the marsh.'],
    clue: 'If the water shakes in the Cattail Shallows, get out of the reeds. That\'s Mudthunder. A bull moose the size of a barn, and he thinks the whole shore is his.' },
  whisperer: { name: 'The Whisperer', region: 'whitereach', place: 'wr_whispering_ice', hp: 270, quick: [32, 45], heavy: [66, 94], soak: 0.12, hidden: 0.28, moves: 'bear', relic: ["The Whisperer's pelt", 'A white pelt so thick that no wind gets through it.'],
    clue: 'It isn\'t all wind out on the Whispering Ice. There\'s a white bear that breathes along with it. You hear her everywhere, and you don\'t see her until she stands up.' },
  echo: { name: 'Echo', region: 'greyspine', place: 'gs_old_mine', hp: 185, quick: [30, 43], heavy: [54, 78], soak: 0, hidden: 0.38, moves: 'cat', relic: ["Echo's claws", 'A set of hooked claws, black as coal.'],
    clue: 'The voices in the Old Mine? I\'ve heard them. It\'s one cat. A mountain lion, denned up in the dark, and the tunnels throw her scream around until it sounds like twenty people. We call her Echo.' },
  wrecker: { name: 'The Wrecker', region: 'stormcoast', place: 'sc_wreckers_cove', hp: 265, quick: [31, 44], heavy: [66, 94], soak: 0.12, hidden: 0.12, rage: true, moves: 'bear', relic: ["The Wrecker's jaw", 'A great jawbone, strong enough to crack a ship\'s timber.'],
    clue: 'There\'s a brown bear in Wrecker\'s Cove that breaks open whatever the sea brings in. Barrels, crates, boats. The Wrecker. He got a taste for salt pork, and now he thinks every sail is dinner.' },
  dustmaker: { name: 'Dustmaker', region: 'brokenlands', place: 'bl_dry_riverbed', hp: 310, quick: [33, 47], heavy: [70, 100], soak: 0.18, hidden: 0.12, moves: 'horned', relic: ["Dustmaker's horn", 'A heavy curved horn, polished smooth by sand.'],
    clue: 'See a dust cloud in the Dry Riverbed with no wind behind it? Ride the other way. That\'s Dustmaker. They say the river didn\'t dry up at all. He drank it.' },
};
export const BEAST_XP = 800;
export const PALE = { name: 'The Pale Crown', region: 'thornwood', place: 'tw_edge', xpShot: 800, xpSpared: 1200, relic: ["The Pale Crown's hide", 'A hide as white as snow, without a mark on it.'],
  clue: 'The white elk is real. The Pale Crown. He comes down to Forest\'s Edge, and he\'ll hear your heart beating at fifty paces. Nobody\'s ever got close enough to do anything but look.' };
