// Weather is worked out from the clock, the region and the season, so it's the same for everyone
// and needs no server. It changes every 4 game hours (10 real minutes).
import { now, calendar, gameMinToMs, EPOCH } from './time.js';

export const PERIOD_MS = gameMinToMs(240);
export const SLOWING = ['storm', 'blizzard'];   // weather that makes travel slower
export const NO_SAILING = ['storm', 'blizzard'];

// Chances for each weather in each region and season: [spring, summer, autumn, winter].
const W = (o) => o;
const CLIMATE = {
  greenvale:   [W({ clear: 3, cloudy: 3, rain: 3, fog: 1, storm: 1 }), W({ clear: 5, cloudy: 2, rain: 2, storm: 1 }),
                W({ clear: 2, cloudy: 3, rain: 3, fog: 2, storm: 1 }), W({ clear: 2, cloudy: 3, snow: 3, fog: 2 })],
  thornwood:   [W({ clear: 2, cloudy: 3, rain: 3, fog: 2, storm: 1 }), W({ clear: 4, cloudy: 3, rain: 2, storm: 1 }),
                W({ clear: 2, cloudy: 3, rain: 3, fog: 3, storm: 1 }), W({ clear: 2, cloudy: 3, snow: 4, fog: 1 })],
  mirrorlakes: [W({ clear: 3, cloudy: 2, rain: 2, fog: 3, storm: 1 }), W({ clear: 5, cloudy: 2, rain: 2, fog: 1, storm: 1 }),
                W({ clear: 2, cloudy: 3, rain: 2, fog: 4, storm: 1 }), W({ clear: 2, cloudy: 3, snow: 4, fog: 2 })],
  whitereach:  [W({ clear: 3, cloudy: 3, snow: 3, blizzard: 1 }), W({ clear: 4, cloudy: 3, fog: 2, rain: 1 }),
                W({ clear: 2, cloudy: 3, snow: 4, blizzard: 2 }), W({ clear: 2, cloudy: 2, snow: 4, blizzard: 3 })],
  greyspine:   [W({ clear: 3, cloudy: 3, rain: 2, snow: 2, storm: 1 }), W({ clear: 5, cloudy: 2, rain: 2, storm: 1 }),
                W({ clear: 3, cloudy: 3, snow: 3, blizzard: 1 }), W({ clear: 2, cloudy: 2, snow: 4, blizzard: 3 })],
  stormcoast:  [W({ clear: 2, cloudy: 3, rain: 3, fog: 2, storm: 2 }), W({ clear: 4, cloudy: 3, rain: 2, fog: 1, storm: 1 }),
                W({ clear: 1, cloudy: 3, rain: 3, fog: 2, storm: 3 }), W({ clear: 1, cloudy: 3, rain: 2, snow: 2, storm: 3 })],
  brokenlands: [W({ clear: 6, cloudy: 2, rain: 1, storm: 1 }), W({ clear: 8, cloudy: 1, storm: 1 }),
                W({ clear: 5, cloudy: 3, rain: 1, storm: 1 }), W({ clear: 4, cloudy: 4, rain: 1, snow: 1 })],
};

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function pick(region, idx) {
  const t = EPOCH + idx * PERIOD_MS;
  const table = CLIMATE[region][calendar(t).seasonIndex];
  const total = Object.values(table).reduce((a, b) => a + b, 0);
  let r = hash(`${region}:${idx}`) * total;
  for (const [k, v] of Object.entries(table)) { if ((r -= v) < 0) return k; }
  return 'clear';
}

export const periodIndex = (t = now()) => Math.floor((t - EPOCH) / PERIOD_MS);

// Weather tends to last: about half the time a period keeps the previous period's weather.
export function weatherAt(region, idx = periodIndex()) {
  return hash(`keep:${region}:${idx}`) < 0.45 ? pick(region, idx - 1) : pick(region, idx);
}

export function msToNextPeriod(t = now()) {
  return PERIOD_MS - ((t - EPOCH) % PERIOD_MS);
}

export function upcoming(region, t = now()) {
  return weatherAt(region, periodIndex(t) + 1);
}
