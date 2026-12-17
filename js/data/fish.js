// Fish, fishing spots, gear and legendary fish.

// tier: common, good or rare. sell: silver a store pays. lb: lightest and heaviest, in pounds.
// bait: how well it takes a worm, minnow or lure. likes: times of day, weather and seasons it bites best in.
const F = (name, region, tier, sell, lb, [worm, minnow, lure], likes) => ({ name, region, tier, sell, lb, bait: { worm, minnow, lure }, likes });
export const FISH = {
  perch:          F('Perch', 'greenvale', 'common', 2, [0.2, 2], [3, 2, 1], ['Morning', 'cloudy']),
  chub:           F('Chub', 'greenvale', 'common', 1, [0.5, 4], [3, 1, 1], ['Afternoon', 'Autumn']),
  carp:           F('Carp', 'greenvale', 'good', 5, [3, 25], [3, 0, 0], ['Evening', 'Summer']),
  trout:          F('Trout', 'greenvale', 'good', 7, [0.5, 6], [2, 1, 3], ['Dawn', 'Dusk', 'rain']),
  pike:           F('Pike', 'greenvale', 'rare', 20, [3, 25], [0, 3, 2], ['Dawn', 'Autumn', 'cloudy']),
  brook_trout:    F('Brook trout', 'thornwood', 'common', 3, [0.3, 3], [3, 1, 2], ['Dawn', 'rain']),
  grayling:       F('Grayling', 'thornwood', 'good', 8, [0.5, 3], [2, 0, 3], ['clear', 'Autumn']),
  crayfish:       F('Crayfish', 'thornwood', 'common', 1, [0.1, 0.4], [3, 2, 0], ['Night', 'Evening']),
  bass:           F('Bass', 'mirrorlakes', 'common', 3, [1, 9], [1, 3, 3], ['Dusk', 'Summer']),
  walleye:        F('Walleye', 'mirrorlakes', 'good', 8, [1, 12], [1, 3, 2], ['Night', 'Dusk', 'cloudy']),
  catfish:        F('Catfish', 'mirrorlakes', 'good', 7, [2, 30], [3, 2, 0], ['Night', 'Summer']),
  lake_trout:     F('Lake trout', 'mirrorlakes', 'rare', 22, [4, 35], [0, 3, 2], ['Dawn', 'Spring', 'Winter']),
  sturgeon:       F('Sturgeon', 'mirrorlakes', 'rare', 45, [20, 150], [3, 1, 0], ['Night', 'Spring']),
  char:           F('Char', 'whitereach', 'good', 9, [1, 10], [1, 3, 2], ['Midday', 'Winter']),
  whitefish:      F('Whitefish', 'whitereach', 'common', 3, [0.5, 5], [3, 1, 1], ['Morning']),
  burbot:         F('Burbot', 'whitereach', 'good', 8, [1, 10], [2, 3, 0], ['Night', 'Winter']),
  golden_trout:   F('Golden trout', 'greyspine', 'rare', 30, [0.3, 4], [1, 0, 3], ['Midday', 'clear', 'Summer']),
  cutthroat:      F('Cutthroat trout', 'greyspine', 'common', 3, [0.5, 5], [3, 1, 2], ['Morning', 'Dusk']),
  mackerel:       F('Mackerel', 'stormcoast', 'common', 2, [0.5, 3], [1, 2, 3], ['Morning', 'Summer']),
  flounder:       F('Flounder', 'stormcoast', 'common', 3, [1, 7], [3, 2, 0], ['Afternoon']),
  cod:            F('Cod', 'stormcoast', 'good', 7, [3, 40], [2, 3, 1], ['fog', 'Winter']),
  sea_bass:       F('Sea bass', 'stormcoast', 'good', 9, [1, 12], [1, 3, 3], ['Dawn', 'Dusk']),
  halibut:        F('Halibut', 'stormcoast', 'rare', 40, [15, 200], [1, 3, 0], ['cloudy', 'Summer']),
  cavefish:       F('Blind cavefish', 'brokenlands', 'common', 3, [0.1, 0.6], [3, 0, 0], []),
  giant_catfish:  F('Giant catfish', 'brokenlands', 'rare', 50, [20, 120], [2, 3, 0], ['Night', 'Evening']),
};

// Where you can fish and what lives there. ice: 'always', or 'winter' for lake shores that freeze over.
const S = (fish, ice = null) => ({ fish: fish.split(' '), ice });
export const SPOTS = {
  hf_docks: S('perch chub carp trout'), plot_riverside: S('perch chub carp trout pike'), willow_ford: S('perch chub trout'),
  kingfisher_bend: S('perch carp trout pike'), heron_marsh: S('perch carp pike'), east_river_road: S('perch chub carp trout'),
  toll_bridge: S('chub trout'), mb_mill: S('perch chub trout'), plot_millbrook: S('perch chub trout'),
  tw_cedar_creek: S('brook_trout grayling crayfish'),
  ml_west_shore: S('bass walleye', 'winter'), ll_dock: S('bass walleye catfish', 'winter'), plot_loon: S('bass walleye lake_trout', 'winter'),
  ml_cattail_shallows: S('bass catfish', 'winter'), ml_beaver_dam: S('bass walleye catfish', 'winter'),
  rm_dock: S('bass walleye catfish sturgeon'), plot_reedmere: S('bass walleye catfish'),
  ml_open_lake: S('bass walleye lake_trout sturgeon'), ml_misty_narrows: S('bass walleye lake_trout sturgeon'),
  wr_frozen_lake: S('char whitefish burbot', 'always'),
  gs_waterfall: S('cutthroat golden_trout'),
  gh_harbor: S('mackerel flounder cod'), wp_docks: S('mackerel flounder cod sea_bass'), sc_wreckers_cove: S('mackerel flounder sea_bass'),
  sc_tidepools: S('mackerel flounder sea_bass'), plot_wrackport: S('mackerel flounder sea_bass'), sc_seal_rocks: S('mackerel cod sea_bass halibut'),
  bl_black_sink: S('cavefish giant_catfish'),
};
export const TIER_ODDS = { common: 70, good: 25, rare: 5 };
export const TIER_XP = { common: 12, good: 25, rare: 60, legend: 500 };
export const RELEASE_LEGEND_XP = 250;

// Legendary fish. Each can be caught once, when everything in "when" is true.
// after: the weather that has just passed. clue: what people say at inns and taverns in its region.
export const LEGENDS = {
  mossback: { name: 'Old Mossback', kind: 'pike', region: 'greenvale', lb: 41, bait: 'minnow', place: 'heron_marsh', when: { part: 'Dawn', weather: 'fog' },
    clue: 'There\'s a pike in Heron Marsh so old that moss grows down its back. My father saw it once, at first light, when the fog was so thick he could hardly see his own float. It took his minnow and his rod.' },
  ghost: { name: 'The Hollow Ghost', kind: 'trout', region: 'thornwood', lb: 14, bait: 'worm', place: 'tw_cedar_creek', when: { night: true, season: 'Autumn' },
    clue: 'Something white swims in Cedar Creek after dark, once the leaves start to turn. A trout, they say, pale as a candle. It wants nothing but a plain worm.' },
  king: { name: 'The Drowned King', kind: 'sturgeon', region: 'mirrorlakes', lb: 312, bait: 'worm', place: 'ml_open_lake', when: { night: true, season: 'Summer' },
    clue: 'The Drowned King lies at the bottom of Mirror Lake and only rises on summer nights. You\'d need a boat, a strong line, and a worm. He\'s too old to chase anything.' },
  grandmother: { name: 'Grandmother Frost', kind: 'char', region: 'whitereach', lb: 38, bait: 'minnow', place: 'wr_frozen_lake', when: { night: true, season: 'Winter', weather: 'clear' },
    clue: 'Grandmother Frost comes up under the ice of Frostmere to look at the stars. Winter nights, when there\'s not a cloud. Hang a minnow in the hole and keep quiet.' },
  queen: { name: 'The Silverfall Queen', kind: 'golden trout', region: 'greyspine', lb: 16, bait: 'lure', place: 'gs_waterfall', when: { part: 'Midday', season: 'Summer', weather: 'clear' },
    clue: 'When the summer sun stands straight over Silverfall, look in the pool and you\'ll see gold move. That\'s the Queen. She\'ll only follow something that shines back at her.' },
  bellringer: { name: 'The Bell Ringer', kind: 'halibut', region: 'stormcoast', lb: 402, bait: 'minnow', place: 'sc_seal_rocks', when: { after: 'storm' },
    clue: 'There\'s a ship\'s bell on the bottom off Seal Rocks. When a storm has just blown itself out, you can hear it ring, and it\'s no current that\'s moving it. It\'s a halibut, hunting minnows through the wreck.' },
  thing: { name: 'The Thing in the Sink', kind: 'unknown', region: 'brokenlands', lb: 230, bait: 'cavefish', place: 'bl_black_sink', when: { night: true, weather: 'storm' },
    clue: 'It isn\'t a fish, whatever lives down the Black Sink. It comes up when there\'s thunder at night. Worms are no good. It eats the blind ones that live down there with it.' },
};
export const LEGEND_CHANCE = 0.15;

// Rods, best first. Each eases the strain on the line.
export const RODS = [['masters_rod', 0.72], ['ash_rod', 0.86], ['fishing_rod', 1]];
export const BAITS = { worm: ['worm', 'worms'], minnow: ['minnow', 'minnows'], lure: ['lure', 'lures'] };

export const CAUGHT_LOWERS = 0.03;                     // how much one fish thins out a spot
export const RECOVERY_MS = 2 * 24 * 60 * 60 * 1000;   // an empty spot recovers fully in two real days
export const NET_FULL_MIN = 720;                        // game minutes for a net to fill
